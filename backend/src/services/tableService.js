import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError, ConflictError } from '../middleware/errorHandler.js';

async function validateWeddingExists(weddingId) {
  const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
  if (!wedding) {
    throw new NotFoundError('Wedding');
  }
  return wedding;
}

export const tableService = {
  async getAll(weddingId) {
    await validateWeddingExists(weddingId);
    const tables = await prisma.table.findMany({
      where: { weddingId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    return tables.map((table) => ({
      ...table,
      assignmentCount: table._count.assignments,
      _count: undefined,
    }));
  },

  async getById(weddingId, tableId) {
    await validateWeddingExists(weddingId);
    const table = await prisma.table.findFirst({
      where: { id: tableId, weddingId },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    if (!table) {
      throw new NotFoundError('Table');
    }

    return {
      ...table,
      assignmentCount: table._count.assignments,
      _count: undefined,
    };
  },

  async create(weddingId, data) {
    await validateWeddingExists(weddingId);
    const { name, capacity, zone } = data;

    if (capacity !== undefined && (typeof capacity !== 'number' || capacity < 1)) {
      throw new ValidationError('Capacity must be a positive integer');
    }

    const existingTable = await prisma.table.findFirst({
      where: { weddingId, name },
    });

    if (existingTable) {
      throw new ValidationError('A table with this name already exists in this wedding');
    }

    const table = await prisma.table.create({
      data: {
        weddingId,
        name,
        capacity: capacity || 10,
        zone,
      },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    return {
      ...table,
      assignmentCount: table._count.assignments,
      _count: undefined,
    };
  },

  async update(weddingId, tableId, data) {
    await validateWeddingExists(weddingId);
    const existingTable = await prisma.table.findFirst({
      where: { id: tableId, weddingId },
    });

    if (!existingTable) {
      throw new NotFoundError('Table');
    }

    if (data.name && data.name !== existingTable.name) {
      const duplicateTable = await prisma.table.findFirst({
        where: { weddingId, name: data.name },
      });

      if (duplicateTable) {
        throw new ValidationError('A table with this name already exists in this wedding');
      }
    }

    if (data.capacity !== undefined && (typeof data.capacity !== 'number' || data.capacity < 1)) {
      throw new ValidationError('Capacity must be a positive integer');
    }

    const table = await prisma.table.update({
      where: { id: tableId },
      data: {
        name: data.name,
        capacity: data.capacity,
        zone: data.zone,
      },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    return {
      ...table,
      assignmentCount: table._count.assignments,
      _count: undefined,
    };
  },

  async delete(weddingId, tableId) {
    await validateWeddingExists(weddingId);
    const existingTable = await prisma.table.findFirst({
      where: { id: tableId, weddingId },
      include: {
        _count: {
          select: { assignments: true },
        },
      },
    });

    if (!existingTable) {
      throw new NotFoundError('Table');
    }

    if (existingTable._count.assignments > 0) {
      throw new ConflictError(
        'Cannot delete table with existing seat assignments. Remove or reassign guests first.'
      );
    }

    await prisma.table.delete({ where: { id: tableId } });

    return { success: true };
  },

  async getStats(weddingId) {
    await validateWeddingExists(weddingId);
    const tables = await prisma.table.findMany({
      where: { weddingId },
      select: { capacity: true, zone: true },
    });

    const totalTables = tables.length;
    const totalCapacity = tables.reduce((sum, t) => sum + t.capacity, 0);
    const zones = [...new Set(tables.map((t) => t.zone).filter(Boolean))];

    return {
      totalTables,
      totalCapacity,
      zoneCount: zones.length,
      zones,
    };
  },
};