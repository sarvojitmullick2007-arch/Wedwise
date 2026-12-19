import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError, ConflictError } from '../middleware/errorHandler.js';

async function validateWeddingAndGuests(weddingId, guestIds) {
  const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
  if (!wedding) {
    throw new NotFoundError('Wedding');
  }

  if (guestIds !== undefined) {
    const uniqueIds = new Set(guestIds);
    if (uniqueIds.size !== guestIds.length) {
      throw new ValidationError('Duplicate guests cannot be added to the same group');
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

function formatGroup(group) {
  return {
    id: group.id,
    weddingId: group.weddingId,
    name: group.name,
    type: group.type,
    notes: group.notes,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
    guestCount: group.members.length,
    guests: group.members.map((m) => m.guest),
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
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  },
};

export const relationshipGroupService = {
  async getAll(weddingId) {
    await validateWeddingAndGuests(weddingId);
    const groups = await prisma.guestRelationshipGroup.findMany({
      where: { weddingId },
      include: memberInclude,
      orderBy: { createdAt: 'asc' },
    });
    return groups.map(formatGroup);
  },

  async create(weddingId, data) {
    const { name, type, notes, guestIds } = data;
    await validateWeddingAndGuests(weddingId, guestIds);

    const existing = await prisma.guestRelationshipGroup.findFirst({
      where: { weddingId, name },
    });
    if (existing) {
      throw new ConflictError(`A relationship group named "${name}" already exists`);
    }

    const group = await prisma.$transaction(async (tx) => {
      return tx.guestRelationshipGroup.create({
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

    return formatGroup(group);
  },

  async update(weddingId, groupId, data) {
    await validateWeddingAndGuests(weddingId, data.guestIds);

    const existing = await prisma.guestRelationshipGroup.findFirst({
      where: { id: groupId, weddingId },
    });
    if (!existing) {
      throw new NotFoundError('Relationship group');
    }

    if (data.name && data.name !== existing.name) {
      const dup = await prisma.guestRelationshipGroup.findFirst({
        where: { weddingId, name: data.name },
      });
      if (dup) {
        throw new ConflictError(`A relationship group named "${data.name}" already exists`);
      }
    }

    const group = await prisma.$transaction(async (tx) => {
      if (data.guestIds !== undefined) {
        await tx.guestRelationshipMember.deleteMany({ where: { groupId } });
      }

      return tx.guestRelationshipGroup.update({
        where: { id: groupId },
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

    return formatGroup(group);
  },

  async delete(weddingId, groupId) {
    const existing = await prisma.guestRelationshipGroup.findFirst({
      where: { id: groupId, weddingId },
    });
    if (!existing) {
      throw new NotFoundError('Relationship group');
    }

    await prisma.guestRelationshipGroup.delete({ where: { id: groupId } });
    return { success: true };
  },
};
