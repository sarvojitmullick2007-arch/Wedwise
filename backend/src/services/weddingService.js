import prisma from '../lib/prisma.js';
import { NotFoundError } from '../middleware/errorHandler.js';

export const weddingService = {
  async getAll() {
    const weddings = await prisma.wedding.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { guests: true, tables: true },
        },
      },
    });

    return weddings.map((wedding) => ({
      ...wedding,
      guestCount: wedding._count.guests,
      tableCount: wedding._count.tables,
      _count: undefined,
    }));
  },

  async getById(id) {
    const wedding = await prisma.wedding.findUnique({
      where: { id },
      include: {
        _count: {
          select: { guests: true, tables: true },
        },
      },
    });

    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    return {
      ...wedding,
      guestCount: wedding._count.guests,
      tableCount: wedding._count.tables,
      _count: undefined,
    };
  },

  async create(data) {
    const { name, eventDate, venueName, venueLocation } = data;

    const wedding = await prisma.wedding.create({
      data: {
        name,
        eventDate: new Date(eventDate),
        venueName,
        venueLocation,
      },
      include: {
        _count: {
          select: { guests: true, tables: true },
        },
      },
    });

    return {
      ...wedding,
      guestCount: wedding._count.guests,
      tableCount: wedding._count.tables,
      _count: undefined,
    };
  },

  async update(id, data) {
    const existingWedding = await prisma.wedding.findUnique({ where: { id } });
    if (!existingWedding) {
      throw new NotFoundError('Wedding');
    }

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.eventDate !== undefined) updateData.eventDate = new Date(data.eventDate);
    if (data.venueName !== undefined) updateData.venueName = data.venueName;
    if (data.venueLocation !== undefined) updateData.venueLocation = data.venueLocation;

    const wedding = await prisma.wedding.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: { guests: true, tables: true },
        },
      },
    });

    return {
      ...wedding,
      guestCount: wedding._count.guests,
      tableCount: wedding._count.tables,
      _count: undefined,
    };
  },

  async delete(id) {
    const existingWedding = await prisma.wedding.findUnique({ where: { id } });
    if (!existingWedding) {
      throw new NotFoundError('Wedding');
    }

    await prisma.wedding.delete({ where: { id } });

    return { success: true };
  },
};