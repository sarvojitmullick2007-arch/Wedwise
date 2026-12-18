import prisma from '../lib/prisma.js';
import { NotFoundError } from '../middleware/errorHandler.js';

export const dashboardService = {
  async getStats(weddingId) {
    const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const [
      totalGuests,
      confirmedGuests,
      pendingGuests,
      declinedGuests,
      totalTables,
      totalCapacity,
      seatedGuests,
    ] = await Promise.all([
      prisma.guest.count({ where: { weddingId } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'CONFIRMED' } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'PENDING' } }),
      prisma.guest.count({ where: { weddingId, rsvpStatus: 'DECLINED' } }),
      prisma.table.count({ where: { weddingId } }),
      prisma.table.aggregate({
        where: { weddingId },
        _sum: { capacity: true },
      }),
      prisma.seatingAssignment.count({
        where: {
          guest: { weddingId },
        },
      }),
    ]);

    const rsvpResponseRate = totalGuests > 0
      ? Math.round(((confirmedGuests + declinedGuests) / totalGuests) * 100)
      : 0;

    const tableCapacity = totalCapacity._sum.capacity || 0;

    return {
      totalGuests,
      confirmedGuests,
      pendingGuests,
      declinedGuests,
      totalTables,
      totalCapacity: tableCapacity,
      seatedGuests,
      rsvpResponseRate,
      remainingCapacity: tableCapacity - seatedGuests,
    };
  },
};