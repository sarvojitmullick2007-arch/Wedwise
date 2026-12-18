import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError } from '../middleware/errorHandler.js';

const VALID_RSVP_STATUSES = ['PENDING', 'CONFIRMED', 'DECLINED'];

function validateWeddingExists(weddingId) {
  return prisma.wedding.findUnique({ where: { id: weddingId } });
}

export const guestService = {
  async getAll(weddingId, { search, rsvpStatus, groupName, page = 1, pageSize = 20 }) {
    const wedding = await validateWeddingExists(weddingId);
    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const where = { weddingId };

    if (search) {
      const searchLower = search.toLowerCase();
      where.OR = [
        { fullName: { contains: searchLower } },
        { email: { contains: searchLower } },
        { phone: { contains: searchLower } },
      ];
    }

    if (rsvpStatus && VALID_RSVP_STATUSES.includes(rsvpStatus.toUpperCase())) {
      where.rsvpStatus = rsvpStatus.toUpperCase();
    }

    if (groupName) {
      where.groupName = { contains: groupName.toLowerCase() };
    }

    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const [guests, total] = await Promise.all([
      prisma.guest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          assignment: true,
        },
      }),
      prisma.guest.count({ where }),
    ]);

    return {
      data: guests,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  },

  async getById(weddingId, guestId) {
    const guest = await prisma.guest.findFirst({
      where: { id: guestId, weddingId },
      include: { assignment: true },
    });

    if (!guest) {
      throw new NotFoundError('Guest');
    }

    return guest;
  },

  async create(weddingId, data) {
    const wedding = await validateWeddingExists(weddingId);
    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const { rsvpStatus, ...rest } = data;

    if (rsvpStatus && !VALID_RSVP_STATUSES.includes(rsvpStatus.toUpperCase())) {
      throw new ValidationError(`Invalid RSVP status. Must be one of: ${VALID_RSVP_STATUSES.join(', ')}`);
    }

    const guest = await prisma.guest.create({
      data: {
        weddingId,
        ...rest,
        rsvpStatus: rsvpStatus ? rsvpStatus.toUpperCase() : 'PENDING',
      },
    });

    return guest;
  },

  async update(weddingId, guestId, data) {
    const existingGuest = await prisma.guest.findFirst({
      where: { id: guestId, weddingId },
    });

    if (!existingGuest) {
      throw new NotFoundError('Guest');
    }

    const { rsvpStatus, ...rest } = data;

    if (rsvpStatus && !VALID_RSVP_STATUSES.includes(rsvpStatus.toUpperCase())) {
      throw new ValidationError(`Invalid RSVP status. Must be one of: ${VALID_RSVP_STATUSES.join(', ')}`);
    }

    const guest = await prisma.guest.update({
      where: { id: guestId },
      data: {
        ...rest,
        ...(rsvpStatus && { rsvpStatus: rsvpStatus.toUpperCase() }),
      },
    });

    return guest;
  },

  async delete(weddingId, guestId) {
    const existingGuest = await prisma.guest.findFirst({
      where: { id: guestId, weddingId },
    });

    if (!existingGuest) {
      throw new NotFoundError('Guest');
    }

    await prisma.guest.delete({ where: { id: guestId } });

    return { success: true };
  },

  async getStats(weddingId) {
    const [total, confirmed, pending, declined] = await Promise.all([
      prisma.guest.count({ where: { weddingId } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'CONFIRMED' } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'PENDING' } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'DECLINED' } }),
    ]);

    return { total, confirmed, pending, declined };
  },
};