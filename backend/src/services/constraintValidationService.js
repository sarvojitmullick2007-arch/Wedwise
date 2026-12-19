import prisma from '../lib/prisma.js';
import { NotFoundError } from '../middleware/errorHandler.js';

export const constraintValidationService = {
  async validateConstraints(weddingId) {
    const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const constraints = await prisma.seatingConstraint.findMany({
      where: { weddingId },
      include: {
        members: {
          include: {
            guest: {
              select: {
                id: true,
                fullName: true,
                rsvpStatus: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const tables = await prisma.table.findMany({
      where: { weddingId },
      select: { id: true, name: true, capacity: true },
    });

    const errors = [];
    const warnings = [];
    const info = [];

    const hardTogether = constraints.filter((c) => c.type === 'MUST_SIT_TOGETHER');
    const hardSeparate = constraints.filter((c) => c.type === 'MUST_NOT_SIT_TOGETHER');
    const softTogether = constraints.filter((c) => c.type === 'PREFER_SIT_TOGETHER');
    const softSeparate = constraints.filter((c) => c.type === 'PREFER_SEPARATE');

    // 1. Check rule member counts & declined RSVP warnings
    for (const rule of constraints) {
      const guests = rule.members.map((m) => m.guest);
      if (guests.length < 2) {
        errors.push({
          severity: 'ERROR',
          type: 'insufficient_guests',
          description: `Rule "${rule.name}" has fewer than 2 guests.`,
          affectedGuests: guests.map((g) => ({ id: g.id, fullName: g.fullName })),
          ruleIds: [rule.id],
          suggestion: 'Add at least 2 guests to this rule or delete it.',
        });
      }

      const declined = guests.filter((g) => g.rsvpStatus === 'DECLINED');
      if (declined.length > 0) {
        warnings.push({
          severity: 'WARNING',
          type: 'declined_guest_in_rule',
          description: `Rule "${rule.name}" includes declined guest(s): ${declined.map((g) => g.fullName).join(', ')}.`,
          affectedGuests: declined.map((g) => ({ id: g.id, fullName: g.fullName })),
          ruleIds: [rule.id],
          suggestion: 'Remove declined guests from active seating rules if they are not attending.',
        });
      }
    }

    // 2. Build Union-Find / connected components for MUST_SIT_TOGETHER
    const parent = new Map();
    const guestMap = new Map();
    const edgeRules = new Map(); // guestId -> Set<ruleId>

    const find = (x) => {
      if (!parent.has(x)) parent.set(x, x);
      if (parent.get(x) !== x) {
        parent.set(x, find(parent.get(x)));
      }
      return parent.get(x);
    };

    const union = (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    };

    for (const rule of hardTogether) {
      const guests = rule.members.map((m) => m.guest);
      for (const g of guests) {
        guestMap.set(g.id, g);
        if (!edgeRules.has(g.id)) edgeRules.set(g.id, new Set());
        edgeRules.get(g.id).add(rule.id);
      }
      for (let i = 1; i < guests.length; i++) {
        union(guests[0].id, guests[i].id);
      }
    }

    // Group guests by connected component
    const components = new Map(); // rootId -> Set<guestId>
    for (const gId of guestMap.keys()) {
      const root = find(gId);
      if (!components.has(root)) components.set(root, new Set());
      components.get(root).add(gId);
    }

    // 3. Check direct & transitive conflicts against MUST_NOT_SIT_TOGETHER
    for (const sepRule of hardSeparate) {
      const sepGuests = sepRule.members.map((m) => m.guest);
      for (let i = 0; i < sepGuests.length; i++) {
        for (let j = i + 1; j < sepGuests.length; j++) {
          const gA = sepGuests[i];
          const gB = sepGuests[j];
          if (guestMap.has(gA.id) && guestMap.has(gB.id) && find(gA.id) === find(gB.id)) {
            const involvedRules = new Set([sepRule.id]);
            edgeRules.get(gA.id)?.forEach((r) => involvedRules.add(r));
            edgeRules.get(gB.id)?.forEach((r) => involvedRules.add(r));

            const isDirect = hardTogether.some(
              (r) =>
                r.members.some((m) => m.guestId === gA.id) &&
                r.members.some((m) => m.guestId === gB.id)
            );

            errors.push({
              severity: 'ERROR',
              type: isDirect ? 'direct_hard_conflict' : 'transitive_hard_conflict',
              description: isDirect
                ? `Guests ${gA.fullName} and ${gB.fullName} are required to sit together and also required to sit separately ("${sepRule.name}").`
                : `Guests ${gA.fullName} and ${gB.fullName} must sit together through connected group rules, but "${sepRule.name}" requires them to sit separately.`,
              affectedGuests: [
                { id: gA.id, fullName: gA.fullName },
                { id: gB.id, fullName: gB.fullName },
              ],
              ruleIds: [...involvedRules],
              suggestion: 'Edit or remove one of the conflicting hard rules so the requirements are consistent.',
            });
          }
        }
      }
    }

    // 4. Seating capacity feasibility warnings for MUST_SIT_TOGETHER groups
    const maxTableCapacity = tables.reduce((max, t) => Math.max(max, t.capacity || 0), 0);
    if (hardTogether.length > 0 && tables.length === 0) {
      info.push({
        severity: 'INFO',
        type: 'no_tables_for_capacity_check',
        description: 'No tables have been created yet to verify Must Sit Together group sizes.',
        affectedGuests: [],
        ruleIds: hardTogether.map((r) => r.id),
        suggestion: 'Create tables on the Venue & Floor Plan page to check seating capacity feasibility.',
      });
    } else if (maxTableCapacity > 0) {
      for (const [, compGuestIds] of components.entries()) {
        if (compGuestIds.size > maxTableCapacity) {
          const compRuleIds = new Set();
          const compGuests = [];
          for (const gId of compGuestIds) {
            compGuests.push(guestMap.get(gId));
            edgeRules.get(gId)?.forEach((r) => compRuleIds.add(r));
          }
          warnings.push({
            severity: 'WARNING',
            type: 'exceeds_max_table_capacity',
            description: `A Must Sit Together group has ${compGuestIds.size} guests, which exceeds the largest available table capacity (${maxTableCapacity}).`,
            affectedGuests: compGuests.map((g) => ({ id: g.id, fullName: g.fullName })),
            ruleIds: [...compRuleIds],
            suggestion: `Increase a table's capacity to at least ${compGuestIds.size} or split the Must Sit Together group.`,
          });
        }
      }
    }

    return {
      summary: {
        totalHardConstraints: hardTogether.length + hardSeparate.length,
        totalSoftPreferences: softTogether.length + softSeparate.length,
        errorCount: errors.length,
        warningCount: warnings.length,
        infoCount: info.length,
      },
      errors,
      warnings,
      info,
    };
  },
};
