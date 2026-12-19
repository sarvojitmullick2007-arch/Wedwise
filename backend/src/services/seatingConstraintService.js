import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError, ConflictError } from '../middleware/errorHandler.js';

async function validateWeddingAndGuests(weddingId, guestIds) {
  const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
  if (!wedding) {
    throw new NotFoundError('Wedding');
  }

  if (guestIds !== undefined) {
    if (guestIds.length < 2) {
      throw new ValidationError('A seating rule requires at least 2 guests');
    }

    const uniqueIds = new Set(guestIds);
    if (uniqueIds.size !== guestIds.length) {
      throw new ValidationError('Duplicate guests cannot be included in the same seating rule');
    }

    const guests = await prisma.guest.findMany({
      where: { id: { in: guestIds }, weddingId },
      select: { id: true },
    });

    if (guests.length !== guestIds.length) {
      throw new ValidationError('One or more selected guests do not belong to this wedding');
    }
  }
}

function formatConstraint(constraint) {
  const isHard =
    constraint.type === 'MUST_SIT_TOGETHER' || constraint.type === 'MUST_NOT_SIT_TOGETHER';
  return {
    id: constraint.id,
    weddingId: constraint.weddingId,
    name: constraint.name,
    type: constraint.type,
    category: isHard ? 'HARD' : 'SOFT',
    notes: constraint.notes,
    createdAt: constraint.createdAt,
    updatedAt: constraint.updatedAt,
    guestCount: constraint.members.length,
    guests: constraint.members.map((m) => m.guest),
  };
}

const memberInclude = {
  members: {
    include: {
      guest: {
        select: {
          id: true,
          fullName: true,
          rsvpStatus: true,
          groupName: true,
          requiresWheelchairAccess: true,
          requiresAccessibleRoute: true,
          prefersWarmZone: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  },
};

export const seatingConstraintService = {
  async getAll(weddingId) {
    await validateWeddingAndGuests(weddingId);
    const constraints = await prisma.seatingConstraint.findMany({
      where: { weddingId },
      include: memberInclude,
      orderBy: { createdAt: 'asc' },
    });
    return constraints.map(formatConstraint);
  },

  async create(weddingId, data) {
    const { name, type, notes, guestIds } = data;
    await validateWeddingAndGuests(weddingId, guestIds);

    const existing = await prisma.seatingConstraint.findFirst({
      where: { weddingId, name },
    });
    if (existing) {
      throw new ConflictError(`A seating rule named "${name}" already exists`);
    }

    const constraint = await prisma.$transaction(async (tx) => {
      return tx.seatingConstraint.create({
        data: {
          weddingId,
          name,
          type,
          notes: notes ?? null,
          members: {
            create: guestIds.map((guestId) => ({ guestId })),
          },
        },
        include: memberInclude,
      });
    });

    return formatConstraint(constraint);
  },

  async update(weddingId, constraintId, data) {
    await validateWeddingAndGuests(weddingId, data.guestIds);

    const existing = await prisma.seatingConstraint.findFirst({
      where: { id: constraintId, weddingId },
    });
    if (!existing) {
      throw new NotFoundError('Seating constraint');
    }

    if (data.name && data.name !== existing.name) {
      const dup = await prisma.seatingConstraint.findFirst({
        where: { weddingId, name: data.name },
      });
      if (dup) {
        throw new ConflictError(`A seating rule named "${data.name}" already exists`);
      }
    }

    const constraint = await prisma.$transaction(async (tx) => {
      if (data.guestIds !== undefined) {
        await tx.seatingConstraintMember.deleteMany({ where: { constraintId } });
      }

      return tx.seatingConstraint.update({
        where: { id: constraintId },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(data.guestIds !== undefined
            ? { members: { create: data.guestIds.map((guestId) => ({ guestId })) } }
            : {}),
        },
        include: memberInclude,
      });
    });

    return formatConstraint(constraint);
  },

  async delete(weddingId, constraintId) {
    const existing = await prisma.seatingConstraint.findFirst({
      where: { id: constraintId, weddingId },
    });
    if (!existing) {
      throw new NotFoundError('Seating constraint');
    }

    await prisma.seatingConstraint.delete({ where: { id: constraintId } });
    return { success: true };
  },
};
