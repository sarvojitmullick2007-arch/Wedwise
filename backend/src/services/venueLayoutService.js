import prisma from '../lib/prisma.js';
import { NotFoundError, ValidationError, ConflictError } from '../middleware/errorHandler.js';

async function validateWeddingExists(weddingId) {
  const wedding = await prisma.wedding.findUnique({ where: { id: weddingId } });
  if (!wedding) {
    throw new NotFoundError('Wedding');
  }
  return wedding;
}

function isTableWithinBounds(table, layoutWidth, layoutHeight) {
  const cx = table.positionX;
  const cy = table.positionY;
  const shape = table.shape || 'round';

  if (shape === 'round') {
    const r = (table.footprintWidth || 0) / 2;
    return cx - r >= 0 && cy - r >= 0 && cx + r <= layoutWidth && cy + r <= layoutHeight;
  }

  const w = table.footprintWidth || 0;
  const h = table.footprintHeight || 0;
  const rotation = table.rotation || 0;

  if (rotation === 0) {
    return cx - w / 2 >= 0 && cy - h / 2 >= 0 && cx + w / 2 <= layoutWidth && cy + h / 2 <= layoutHeight;
  }

  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfW = (Math.abs(w * cos) + Math.abs(h * sin)) / 2;
  const halfH = (Math.abs(w * sin) + Math.abs(h * cos)) / 2;

  return cx - halfW >= 0 && cy - halfH >= 0 && cx + halfW <= layoutWidth && cy + halfH <= layoutHeight;
}

export const venueLayoutService = {
  async getLayout(weddingId) {
    await validateWeddingExists(weddingId);

    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
      include: {
        zones: { orderBy: { createdAt: 'asc' } },
        objects: { orderBy: { createdAt: 'asc' } },
        routes: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!layout) {
      return null;
    }

    const tables = await prisma.table.findMany({
      where: { weddingId },
      select: {
        id: true,
        name: true,
        capacity: true,
        zone: true,
        positionX: true,
        positionY: true,
        rotation: true,
        shape: true,
        footprintWidth: true,
        footprintHeight: true,
      },
    });

    return {
      ...layout,
      tables,
    };
  },

  async createOrUpdateLayout(weddingId, data) {
    const { name, width, height, unit, gridSize } = data;

    await validateWeddingExists(weddingId);

    const existingLayout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (existingLayout) {
      if (existingLayout.width > width || existingLayout.height > height) {
        const elementsOutside = await this.checkElementsFitInBounds(weddingId, width, height);
        if (elementsOutside.length > 0) {
          throw new ValidationError(
            `Cannot reduce venue dimensions. The following elements would be outside the new boundaries: ${elementsOutside.join(', ')}`
          );
        }
      }

      const layout = await prisma.venueLayout.update({
        where: { weddingId },
        data: {
          name,
          width,
          height,
          unit,
          gridSize: gridSize || 1,
        },
        include: {
          zones: { orderBy: { createdAt: 'asc' } },
          objects: { orderBy: { createdAt: 'asc' } },
          routes: { orderBy: { createdAt: 'asc' } },
        },
      });

      const tables = await prisma.table.findMany({
        where: { weddingId },
        select: {
          id: true,
          name: true,
          capacity: true,
          zone: true,
          positionX: true,
          positionY: true,
          rotation: true,
          shape: true,
          footprintWidth: true,
          footprintHeight: true,
        },
      });

      return { ...layout, tables };
    }

    const layout = await prisma.venueLayout.create({
      data: {
        weddingId,
        name,
        width,
        height,
        unit,
        gridSize: gridSize || 1,
      },
      include: {
        zones: { orderBy: { createdAt: 'asc' } },
        objects: { orderBy: { createdAt: 'asc' } },
        routes: { orderBy: { createdAt: 'asc' } },
      },
    });

    const tables = await prisma.table.findMany({
      where: { weddingId },
      select: {
        id: true,
        name: true,
        capacity: true,
        zone: true,
        positionX: true,
        positionY: true,
        rotation: true,
        shape: true,
        footprintWidth: true,
        footprintHeight: true,
      },
    });

    return { ...layout, tables };
  },

  async checkElementsFitInBounds(weddingId, width, height) {
    const tables = await prisma.table.findMany({
      where: { weddingId, positionX: { not: null }, positionY: { not: null } },
      select: {
        id: true,
        name: true,
        positionX: true,
        positionY: true,
        footprintWidth: true,
        footprintHeight: true,
        shape: true,
        rotation: true,
      },
    });

    const zones = await prisma.seatingZone.findMany({
      where: { layout: { weddingId } },
      select: { id: true, name: true, x: true, y: true, width: true, height: true },
    });

    const objects = await prisma.venueObject.findMany({
      where: { layout: { weddingId } },
      select: { id: true, label: true, x: true, y: true, width: true, height: true },
    });

    const outsideElements = [];

    for (const table of tables) {
      if (!isTableWithinBounds(table, width, height)) {
        outsideElements.push(table.name || `Table ${table.id}`);
      }
    }

    for (const zone of zones) {
      if (zone.x < 0 || zone.y < 0 || zone.x + zone.width > width || zone.y + zone.height > height) {
        outsideElements.push(`Zone "${zone.name}"`);
      }
    }

    for (const obj of objects) {
      if (obj.x < 0 || obj.y < 0 || obj.x + obj.width > width || obj.y + obj.height > height) {
        outsideElements.push(`Object "${obj.label}"`);
      }
    }

    return outsideElements;
  },
};

export const seatingZoneService = {
  async createZone(weddingId, data) {
    const { name, type, x, y, width, height, color } = data;

    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const existingZone = await prisma.seatingZone.findFirst({
      where: { layoutId: layout.id, name },
    });

    if (existingZone) {
      throw new ConflictError(`A zone with the name "${name}" already exists`);
    }

    if (x < 0 || y < 0 || x + width > layout.width || y + height > layout.height) {
      throw new ValidationError('Zone must be within venue boundaries');
    }

    const zone = await prisma.seatingZone.create({
      data: {
        layoutId: layout.id,
        name,
        type,
        x,
        y,
        width,
        height,
        color,
      },
    });

    return zone;
  },

  async getZones(weddingId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      return [];
    }

    const tablesInZone = await prisma.table.findMany({
      where: { weddingId },
      select: { id: true, name: true, zone: true, positionX: true, positionY: true },
    });

    const zones = await prisma.seatingZone.findMany({
      where: { layoutId: layout.id },
      orderBy: { createdAt: 'asc' },
    });

    return zones.map((zone) => {
      const tablesAssigned = tablesInZone.filter((t) => t.zone === zone.name);
      return {
        ...zone,
        tableCount: tablesAssigned.length,
        tables: tablesAssigned.map((t) => ({ id: t.id, name: t.name, x: t.positionX, y: t.positionY })),
      };
    });
  },

  async updateZone(weddingId, zoneId, data) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const zone = await prisma.seatingZone.findFirst({
      where: { id: zoneId, layoutId: layout.id },
    });

    if (!zone) {
      throw new NotFoundError('Zone');
    }

    if (data.name && data.name !== zone.name) {
      const existingZone = await prisma.seatingZone.findFirst({
        where: { layoutId: layout.id, name: data.name },
      });
      if (existingZone) {
        throw new ConflictError(`A zone with the name "${data.name}" already exists`);
      }
    }

    const x = data.x !== undefined ? data.x : zone.x;
    const y = data.y !== undefined ? data.y : zone.y;
    const width = data.width !== undefined ? data.width : zone.width;
    const height = data.height !== undefined ? data.height : zone.height;

    if (x < 0 || y < 0 || x + width > layout.width || y + height > layout.height) {
      throw new ValidationError('Zone must be within venue boundaries');
    }

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.x !== undefined) updateData.x = data.x;
    if (data.y !== undefined) updateData.y = data.y;
    if (data.width !== undefined) updateData.width = data.width;
    if (data.height !== undefined) updateData.height = data.height;
    if (data.color !== undefined) updateData.color = data.color;

    const updatedZone = await prisma.seatingZone.update({
      where: { id: zoneId },
      data: updateData,
    });

    if (data.name && data.name !== zone.name) {
      await prisma.table.updateMany({
        where: { weddingId, zone: zone.name },
        data: { zone: data.name },
      });
    }

    return updatedZone;
  },

  async deleteZone(weddingId, zoneId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const zone = await prisma.seatingZone.findFirst({
      where: { id: zoneId, layoutId: layout.id },
    });

    if (!zone) {
      throw new NotFoundError('Zone');
    }

    const tablesAssigned = await prisma.table.count({
      where: { weddingId, zone: zone.name },
    });

    if (tablesAssigned > 0) {
      throw new ConflictError(
        `Cannot delete zone "${zone.name}". ${tablesAssigned} table(s) are assigned to this zone. Reassign those tables first.`
      );
    }

    await prisma.seatingZone.delete({ where: { id: zoneId } });

    return { success: true };
  },
};

export const venueObjectService = {
  async createObject(weddingId, data) {
    const { type, label, x, y, width, height, rotation, shape, blocksSeating, blocksRoute } = data;

    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    if (x < 0 || y < 0 || x + width > layout.width || y + height > layout.height) {
      throw new ValidationError('Object must be within venue boundaries');
    }

    const object = await prisma.venueObject.create({
      data: {
        layoutId: layout.id,
        type,
        label,
        x,
        y,
        width,
        height,
        rotation,
        shape,
        blocksSeating,
        blocksRoute,
      },
    });

    return object;
  },

  async getObjects(weddingId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      return [];
    }

    return prisma.venueObject.findMany({
      where: { layoutId: layout.id },
      orderBy: { createdAt: 'asc' },
    });
  },

  async updateObject(weddingId, objectId, data) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const object = await prisma.venueObject.findFirst({
      where: { id: objectId, layoutId: layout.id },
    });

    if (!object) {
      throw new NotFoundError('Object');
    }

    const x = data.x !== undefined ? data.x : object.x;
    const y = data.y !== undefined ? data.y : object.y;
    const width = data.width !== undefined ? data.width : object.width;
    const height = data.height !== undefined ? data.height : object.height;

    if (x < 0 || y < 0 || x + width > layout.width || y + height > layout.height) {
      throw new ValidationError('Object must be within venue boundaries');
    }

    const updateData = {};
    if (data.type !== undefined) updateData.type = data.type;
    if (data.label !== undefined) updateData.label = data.label;
    if (data.x !== undefined) updateData.x = data.x;
    if (data.y !== undefined) updateData.y = data.y;
    if (data.width !== undefined) updateData.width = data.width;
    if (data.height !== undefined) updateData.height = data.height;
    if (data.rotation !== undefined) updateData.rotation = data.rotation;
    if (data.shape !== undefined) updateData.shape = data.shape;
    if (data.blocksSeating !== undefined) updateData.blocksSeating = data.blocksSeating;
    if (data.blocksRoute !== undefined) updateData.blocksRoute = data.blocksRoute;

    return prisma.venueObject.update({
      where: { id: objectId },
      data: updateData,
    });
  },

  async deleteObject(weddingId, objectId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const object = await prisma.venueObject.findFirst({
      where: { id: objectId, layoutId: layout.id },
    });

    if (!object) {
      throw new NotFoundError('Object');
    }

    await prisma.venueObject.delete({ where: { id: objectId } });

    return { success: true };
  },
};

export const accessibleRouteService = {
  async createRoute(weddingId, data) {
    const { name, pointsJson, width } = data;

    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    let points;
    try {
      points = JSON.parse(pointsJson);
    } catch {
      throw new ValidationError('Invalid route points format');
    }

    if (!Array.isArray(points) || points.length < 2) {
      throw new ValidationError('Route must have at least 2 points');
    }

    for (const point of points) {
      if (
        point.x < 0 ||
        point.y < 0 ||
        point.x > layout.width ||
        point.y > layout.height
      ) {
        throw new ValidationError('Route points must be within venue boundaries');
      }
    }

    const route = await prisma.accessibleRoute.create({
      data: {
        layoutId: layout.id,
        name,
        pointsJson,
        width,
      },
    });

    return route;
  },

  async getRoutes(weddingId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      return [];
    }

    return prisma.accessibleRoute.findMany({
      where: { layoutId: layout.id },
      orderBy: { createdAt: 'asc' },
    });
  },

  async updateRoute(weddingId, routeId, data) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const route = await prisma.accessibleRoute.findFirst({
      where: { id: routeId, layoutId: layout.id },
    });

    if (!route) {
      throw new NotFoundError('Route');
    }

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.width !== undefined) updateData.width = data.width;

    if (data.pointsJson !== undefined) {
      let points;
      try {
        points = JSON.parse(data.pointsJson);
      } catch {
        throw new ValidationError('Invalid route points format');
      }
      if (!Array.isArray(points) || points.length < 2) {
        throw new ValidationError('Route must have at least 2 points');
      }
      for (const point of points) {
        if (
          point.x < 0 ||
          point.y < 0 ||
          point.x > layout.width ||
          point.y > layout.height
        ) {
          throw new ValidationError('Route points must be within venue boundaries');
        }
      }
      updateData.pointsJson = data.pointsJson;
    }

    return prisma.accessibleRoute.update({
      where: { id: routeId },
      data: updateData,
    });
  },

  async deleteRoute(weddingId, routeId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const route = await prisma.accessibleRoute.findFirst({
      where: { id: routeId, layoutId: layout.id },
    });

    if (!route) {
      throw new NotFoundError('Route');
    }

    await prisma.accessibleRoute.delete({ where: { id: routeId } });

    return { success: true };
  },
};

export const tablePlacementService = {
  async placeTable(weddingId, tableId, data) {
    const { positionX, positionY, rotation, shape, footprintWidth, footprintHeight } = data;

    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
    });

    if (!layout) {
      throw new NotFoundError('Venue layout');
    }

    const table = await prisma.table.findFirst({
      where: { id: tableId, weddingId },
    });

    if (!table) {
      throw new NotFoundError('Table');
    }

    if (positionX !== null && positionY !== null) {
      if (!isTableWithinBounds({ positionX, positionY, rotation, shape, footprintWidth, footprintHeight }, layout.width, layout.height)) {
        throw new ValidationError('Table placement must be within venue boundaries');
      }
    }

    const updatedTable = await prisma.table.update({
      where: { id: tableId },
      data: {
        positionX,
        positionY,
        rotation,
        shape,
        footprintWidth,
        footprintHeight,
      },
    });

    return updatedTable;
  },

  async removeTableFromLayout(weddingId, tableId) {
    const table = await prisma.table.findFirst({
      where: { id: tableId, weddingId },
    });

    if (!table) {
      throw new NotFoundError('Table');
    }

    const updatedTable = await prisma.table.update({
      where: { id: tableId },
      data: {
        positionX: null,
        positionY: null,
        rotation: 0,
        shape: 'round',
        footprintWidth: null,
        footprintHeight: null,
      },
    });

    return updatedTable;
  },
};
