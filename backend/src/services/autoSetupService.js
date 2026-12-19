import prisma from '../lib/prisma.js';
import crypto from 'node:crypto';
import { NotFoundError, ValidationError } from '../middleware/errorHandler.js';
import { validationService } from './validationService.js';

const DEFAULT_TABLE_CAPACITY = 8;
const DEFAULT_TABLE_DIAMETER = 6;
const DEFAULT_TABLE_WIDTH = 6;
const DEFAULT_TABLE_HEIGHT = 6;
const DEFAULT_AISLE_CLEARANCE = 3;
const DEFAULT_ENTRANCE_WIDTH = 4;
const DEFAULT_ENTRANCE_HEIGHT = 4;
const DEFAULT_ROUTE_WIDTH = 3;
const ACCESSIBLE_ZONE_COLOR = '#10B981';

function computeTableFootprint(capacity, shape) {
  if (shape === 'round') {
    const diameter = Math.max(DEFAULT_TABLE_DIAMETER, capacity * 0.6);
    return { footprintWidth: diameter, footprintHeight: diameter };
  }
  const width = Math.max(DEFAULT_TABLE_WIDTH, capacity * 0.7);
  const height = Math.max(DEFAULT_TABLE_HEIGHT, capacity * 0.4);
  return { footprintWidth: width, footprintHeight: height };
}

function getEligibleGuests(guests, includePending) {
  return guests.filter((g) => {
    if (g.rsvpStatus === 'CONFIRMED') return true;
    if (g.rsvpStatus === 'PENDING' && includePending) return true;
    return false;
  });
}

function getTableBoundingBox(table) {
  const cx = table.positionX || 0;
  const cy = table.positionY || 0;
  const shape = table.shape || 'round';
  const w = table.footprintWidth || 0;
  const h = shape === 'round' ? w : (table.footprintHeight || 0);
  const rotation = table.rotation || 0;

  if (shape === 'round') {
    const r = w / 2;
    return { x: cx - r, y: cy - r, width: w, height: h };
  }

  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfW = (Math.abs(w * cos) + Math.abs(h * sin)) / 2;
  const halfH = (Math.abs(w * sin) + Math.abs(h * cos)) / 2;
  return { x: cx - halfW, y: cy - halfH, width: halfW * 2, height: halfH * 2 };
}

function boxesOverlap(box1, box2, clearance = 0) {
  return !(
    box1.x + box1.width + clearance <= box2.x ||
    box2.x + box2.width + clearance <= box1.x ||
    box1.y + box1.height + clearance <= box2.y ||
    box2.y + box2.height + clearance <= box1.y
  );
}

function isBoxWithinContainer(box, container, clearance = 0) {
  return (
    box.x - clearance >= container.x &&
    box.y - clearance >= container.y &&
    box.x + box.width + clearance <= container.x + container.width &&
    box.y + box.height + clearance <= container.y + container.height
  );
}

function findValidBoxPosition(boxWidth, boxHeight, container, obstacles, step, clearance) {
  const startX = Math.max(container.x, Math.ceil(container.x));
  const startY = Math.max(container.y, Math.ceil(container.y));
  const maxX = container.x + container.width - boxWidth;
  const maxY = container.y + container.height - boxHeight;

  for (let y = startY; y <= maxY; y += step) {
    for (let x = startX; x <= maxX; x += step) {
      const candidate = { x, y, width: boxWidth, height: boxHeight };
      if (!isBoxWithinContainer(candidate, container, 0)) continue;
      let collision = false;
      for (const obs of obstacles) {
        if (boxesOverlap(candidate, obs, clearance)) {
          collision = true;
          break;
        }
      }
      if (!collision) {
        return { x, y };
      }
    }
  }
  return null;
}

function uniqueZoneName(baseName, zones) {
  let suffix = 2;
  let name = baseName;
  while (zones.some((zone) => zone.name === name)) {
    name = `${baseName} ${suffix}`;
    suffix++;
  }
  return name;
}

function findZoneForTables(name, type, color, tables, layout, occupiedZones, obstacles, step, clearance) {
  const tableBoxes = tables.map((table) => {
    const shape = table.shape || 'round';
    const needsFootprint = !table.footprintWidth
      || table.footprintWidth <= 0
      || (shape !== 'round' && (!table.footprintHeight || table.footprintHeight <= 0));
    const footprint = needsFootprint
      ? { ...table, ...computeTableFootprint(table.capacity || DEFAULT_TABLE_CAPACITY, shape) }
      : table;
    const box = getTableBoundingBox({ ...footprint, positionX: 0, positionY: 0 });
    return { width: box.width, height: box.height };
  });
  const candidates = [];

  for (let columns = 1; columns <= tableBoxes.length; columns++) {
    const rows = Math.ceil(tableBoxes.length / columns);
    const width = columns * Math.max(...tableBoxes.map((box) => box.width)) + (columns - 1) * clearance;
    const height = rows * Math.max(...tableBoxes.map((box) => box.height)) + (rows - 1) * clearance;
    candidates.push({ width, height, area: width * height });
  }

  candidates.sort((a, b) => a.area - b.area);
  const container = { x: 0, y: 0, width: layout.width, height: layout.height };
  const obstacleClearance = 1;
  const zoneObstacles = [
    ...occupiedZones.map((zone) => ({ x: zone.x, y: zone.y, width: zone.width, height: zone.height })),
    ...obstacles.map((obstacle) => ({
      x: obstacle.x - obstacleClearance,
      y: obstacle.y - obstacleClearance,
      width: obstacle.width + 2 * obstacleClearance,
      height: obstacle.height + 2 * obstacleClearance,
    })),
  ];

  for (const candidate of candidates) {
    const pos = findValidBoxPosition(candidate.width, candidate.height, container, zoneObstacles, step, 0);
    if (pos) {
      return {
        name,
        type,
        x: pos.x,
        y: pos.y,
        width: candidate.width,
        height: candidate.height,
        color,
      };
    }
  }

  return null;
}

async function estimateLayoutDimensions(tableCount, layoutWidth, layoutHeight) {
  if (layoutWidth && layoutHeight) return { width: layoutWidth, height: layoutHeight };

  const totalArea = Math.max(tableCount, 4) * (DEFAULT_TABLE_DIAMETER + DEFAULT_AISLE_CLEARANCE) ** 2 * 1.6;
  const aspectRatio = 1.4;
  const estimatedWidth = Math.ceil(Math.sqrt(totalArea * aspectRatio));
  const estimatedHeight = Math.ceil(Math.sqrt(totalArea / aspectRatio));

  return {
    width: Math.max(estimatedWidth, 40),
    height: Math.max(estimatedHeight, 30),
  };
}

export const autoSetupService = {
  async analyzeWedding(weddingId, options = {}) {
    const { includePending = false, defaultTableCapacity = DEFAULT_TABLE_CAPACITY, layoutWidth, layoutHeight } = options;

    const [wedding, guests, tables, layout] = await Promise.all([
      prisma.wedding.findUnique({ where: { id: weddingId } }),
      prisma.guest.findMany({ where: { weddingId }, orderBy: { fullName: 'asc' } }),
      prisma.table.findMany({ where: { weddingId }, orderBy: { name: 'asc' } }),
      prisma.venueLayout.findUnique({ where: { weddingId }, include: { zones: true, objects: true, routes: true } }),
    ]);

    if (!wedding) {
      throw new NotFoundError('Wedding');
    }

    const eligibleGuests = getEligibleGuests(guests, includePending);
    const wheelchairGuests = eligibleGuests.filter((g) => g.requiresWheelchairAccess);
    const routeGuests = eligibleGuests.filter((g) => g.requiresAccessibleRoute);

    const totalEligible = eligibleGuests.length;
    const totalWheelchair = wheelchairGuests.length;
    const totalRouteOnly = routeGuests.filter((g) => !g.requiresWheelchairAccess).length;

    const existingPlacedTables = tables.filter((t) => t.positionX !== null && t.positionY !== null);
    const existingUnplacedTables = tables.filter((t) => t.positionX === null || t.positionY === null);

    const existingCapacity = existingPlacedTables.reduce((sum, t) => sum + t.capacity, 0);
    const requiredTables = Math.ceil(totalEligible / defaultTableCapacity);
    const additionalTablesNeeded = Math.max(0, requiredTables - tables.length);
    const accessibleTablesNeeded = totalWheelchair > 0 ? Math.ceil(totalWheelchair / defaultTableCapacity) : 0;

    const dimensions = await estimateLayoutDimensions(
      tables.length + additionalTablesNeeded,
      layoutWidth || layout?.width,
      layoutHeight || layout?.height
    );

    return {
      wedding,
      eligibleGuests,
      wheelchairGuests,
      routeGuests,
      totalEligible,
      totalWheelchair,
      totalRouteOnly,
      existingTables: tables,
      existingPlacedTables,
      existingUnplacedTables,
      existingCapacity,
      requiredTables,
      additionalTablesNeeded,
      accessibleTablesNeeded,
      hasLayout: !!layout,
      layout,
      dimensions,
      defaultTableCapacity,
    };
  },

  async generateDraftLayout(weddingId, options = {}) {
    const analysis = await this.analyzeWedding(weddingId, options);
    const {
      layout,
      dimensions,
      wheelchairGuests,
      existingTables,
      additionalTablesNeeded,
      accessibleTablesNeeded,
      defaultTableCapacity,
    } = analysis;

    const layoutWidth = dimensions.width;
    const layoutHeight = dimensions.height;
    const gridSize = layout?.gridSize || 1;
    const step = Math.max(gridSize, 1);
    const clearance = options.clearance ?? DEFAULT_AISLE_CLEARANCE;
    const venueContainer = { x: 0, y: 0, width: layoutWidth, height: layoutHeight };

    // B. Identify structural / fixed objects (Pillars, Entrance, existing objects)
    const existingObjects = (layout?.objects || []).map((o) => ({ ...o }));
    const objectsToCreate = [];
    const estimatedElements = [];

    // Support estimated pillars if requested and none exist
    if (options.estimatedPillarCount > 0 && !existingObjects.some((o) => o.type === 'PILLAR')) {
      const count = options.estimatedPillarCount;
      for (let i = 0; i < count; i++) {
        const px = Math.round(((i + 1) * layoutWidth) / (count + 1));
        const py = Math.round(layoutHeight / 2);
        const pillar = {
          type: 'PILLAR',
          label: `Estimated Pillar ${i + 1} (Verify)`,
          x: Math.max(2, Math.min(px - 1, layoutWidth - 4)),
          y: Math.max(2, Math.min(py - 1, layoutHeight - 4)),
          width: 2,
          height: 2,
          rotation: 0,
          shape: 'ellipse',
          blocksSeating: true,
          blocksRoute: true,
        };
        objectsToCreate.push(pillar);
        estimatedElements.push(pillar.label);
      }
    }

    let entrance = existingObjects.find((o) => o.type === 'ENTRANCE');
    if (!entrance) {
      const ew = DEFAULT_ENTRANCE_WIDTH;
      const eh = DEFAULT_ENTRANCE_HEIGHT;
      entrance = {
        type: 'ENTRANCE',
        label: 'Main Entrance',
        x: Math.max(0, Math.round((layoutWidth - ew) / 2)),
        y: Math.max(0, layoutHeight - eh),
        width: ew,
        height: eh,
        rotation: 0,
        shape: 'rectangle',
        blocksSeating: true,
        blocksRoute: false,
      };
      objectsToCreate.push(entrance);
    }

    const allObjects = [...existingObjects, ...objectsToCreate];
    const objectObstacles = allObjects.map((o) => ({
      x: o.x,
      y: o.y,
      width: o.width,
      height: o.height,
    }));

    // C. Position movable objects (Stage) if requested and none exists
    if (options.includeStage && !allObjects.some((o) => o.type === 'STAGE')) {
      const stageW = Math.min(16, Math.max(8, Math.floor(layoutWidth * 0.25)));
      const stageH = Math.min(8, Math.max(4, Math.floor(layoutHeight * 0.15)));
      const pos = findValidBoxPosition(stageW, stageH, venueContainer, objectObstacles, step, 2);
      if (pos) {
        const stage = {
          type: 'STAGE',
          label: 'Main Stage',
          x: pos.x,
          y: pos.y,
          width: stageW,
          height: stageH,
          rotation: 0,
          shape: 'rectangle',
          blocksSeating: true,
          blocksRoute: true,
        };
        objectsToCreate.push(stage);
        allObjects.push(stage);
        objectObstacles.push({ x: stage.x, y: stage.y, width: stage.width, height: stage.height });
      }
    }

    const blockingObjectBoxes = allObjects
      .filter((o) => o.blocksSeating || o.type === 'PILLAR' || o.type === 'STAGE')
      .map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height }));

    // D. Establish seating zones
    const existingZones = (layout?.zones || []).map((z) => ({ ...z }));
    const zonesToCreate = [];

    const needsAccessibleZone = wheelchairGuests.length > 0;
    let accessibleZone = existingZones.find((z) => z.type === 'ACCESSIBLE');
    if (needsAccessibleZone && !accessibleZone) {
      const zW = Math.min(layoutWidth - 2 * step, Math.max(16, accessibleTablesNeeded * (DEFAULT_TABLE_DIAMETER + clearance) + clearance));
      const zH = Math.min(layoutHeight - 2 * step, 14);
      const position = findValidBoxPosition(
        zW,
        zH,
        venueContainer,
        [
          ...existingZones.map((z) => ({ x: z.x, y: z.y, width: z.width, height: z.height })),
          ...blockingObjectBoxes,
        ],
        step,
        0
      );
      if (!position) {
        throw new ValidationError('Insufficient unoccupied space to create an accessible seating zone.');
      }

      accessibleZone = {
        name: uniqueZoneName('Accessible Seating', [...existingZones, ...zonesToCreate]),
        type: 'ACCESSIBLE',
        x: position.x,
        y: position.y,
        width: zW,
        height: zH,
        color: ACCESSIBLE_ZONE_COLOR,
      };
      zonesToCreate.push(accessibleZone);
    }

    let mainZone = existingZones.find((z) => z.type === 'STANDARD')
      || existingZones.find((z) => z.type !== 'ACCESSIBLE')
      || null;
    if (!mainZone && existingZones.length === 0 && !accessibleZone) {
      mainZone = {
        name: 'Main Seating Area',
        type: 'STANDARD',
        x: 0,
        y: 0,
        width: layoutWidth,
        height: layoutHeight,
        color: '#4F46E5',
      };
      zonesToCreate.push(mainZone);
    }

    let allZones = [...existingZones, ...zonesToCreate];
    const zoneByName = new Map(allZones.map((z) => [z.name, z]));

    // E. Prepare & place all tables (existing + new)
    const tablesToCreate = [];
    for (let i = 0; i < additionalTablesNeeded; i++) {
      tablesToCreate.push({
        name: `Auto Table ${existingTables.length + i + 1}`,
        capacity: defaultTableCapacity,
        zone: null,
        positionX: null,
        positionY: null,
        rotation: 0,
        shape: 'round',
        ...computeTableFootprint(defaultTableCapacity, 'round'),
      });
    }

    const tablesToUpdate = [];
    const placedTableBoxes = [];

    const allTables = [
      ...existingTables.map((t) => ({ ...t, isExisting: true })),
      ...tablesToCreate.map((t) => ({ ...t, isExisting: false })),
    ].map((table, index) => ({
      ...table,
      isAccessible: needsAccessibleZone && index < accessibleTablesNeeded,
    }));

    for (let tableIndex = 0; tableIndex < allTables.length; tableIndex++) {
      const table = allTables[tableIndex];
      // Ensure valid footprint
      if (!table.footprintWidth || table.footprintWidth <= 0
        || (table.shape !== 'round' && (!table.footprintHeight || table.footprintHeight <= 0))) {
        const fp = computeTableFootprint(table.capacity || defaultTableCapacity, table.shape || 'round');
        table.footprintWidth = fp.footprintWidth;
        table.footprintHeight = fp.footprintHeight;
      }

      // Fix invalid/undefined zone references (e.g. "warm" when no "warm" zone exists)
      if (table.isAccessible && accessibleZone) {
        table.zone = accessibleZone.name;
      } else if (!table.zone || !zoneByName.has(table.zone)) {
        table.zone = mainZone?.name || null;
      }

      const primaryZone = zoneByName.get(table.zone) || mainZone;
      const candidateZones = [
        ...(primaryZone ? [primaryZone] : []),
        ...allZones.filter((z) => z.type !== 'ACCESSIBLE'
          && (!primaryZone || (z.id !== primaryZone.id && z.name !== primaryZone.name))),
      ];

      const box = getTableBoundingBox(table);
      const boxW = box.width;
      const boxH = box.height;
      const obstacles = [...blockingObjectBoxes, ...placedTableBoxes];

      const findPlacement = (zones) => {
        for (const zone of zones) {
          const positionClearances = [...new Set([Math.max(clearance, 1), 1])];
          let pos = null;
          for (const positionClearance of positionClearances) {
            pos = findValidBoxPosition(boxW, boxH, zone, obstacles, step, positionClearance);
            if (pos) break;
          }
          if (pos) return { pos, zone };
        }
        return null;
      };

      let placement = findPlacement(candidateZones);

      if (!placement) {
        const remainingTables = allTables
          .slice(tableIndex)
          .filter((candidate) => candidate.isAccessible === table.isAccessible);
        const type = table.isAccessible ? 'ACCESSIBLE' : 'STANDARD';
        const baseName = table.isAccessible ? 'Accessible Seating' : 'Main Seating Area';
        let zone = null;
        for (let tableCount = remainingTables.length; tableCount > 0 && !zone; tableCount--) {
          zone = findZoneForTables(
            baseName,
            type,
            table.isAccessible ? ACCESSIBLE_ZONE_COLOR : '#4F46E5',
            remainingTables.slice(0, tableCount),
            { width: layoutWidth, height: layoutHeight },
            allZones,
            blockingObjectBoxes,
            step,
            clearance
          );
        }

        if (zone) {
          zone.name = uniqueZoneName(baseName, allZones);
          zonesToCreate.push(zone);
          allZones = [...allZones, zone];
          zoneByName.set(zone.name, zone);
          placement = findPlacement([zone]);
        }
      }

      if (!placement) {
        throw new ValidationError(
          `Insufficient space in "${primaryZone?.name || 'the venue'}" or other seating zones to place "${table.name}" without overlapping pillars, stage, or other tables.`
        );
      }

      const { pos, zone: chosenZone } = placement;
      table.zone = chosenZone.name;

      table.positionX = pos.x + boxW / 2;
      table.positionY = pos.y + boxH / 2;
      placedTableBoxes.push({ x: pos.x, y: pos.y, width: boxW, height: boxH });

      if (table.isExisting) {
        tablesToUpdate.push({
          id: table.id,
          positionX: table.positionX,
          positionY: table.positionY,
          rotation: table.rotation || 0,
          shape: table.shape || 'round',
          footprintWidth: table.footprintWidth,
          footprintHeight: table.footprintHeight,
          zone: table.zone,
        });
      } else {
        const newTable = tablesToCreate.find((candidate) => candidate.name === table.name);
        Object.assign(newTable, {
          positionX: table.positionX,
          positionY: table.positionY,
          rotation: table.rotation || 0,
          shape: table.shape || 'round',
          footprintWidth: table.footprintWidth,
          footprintHeight: table.footprintHeight,
          zone: table.zone,
        });
      }
    }

    // F. Accessible routes
    const routesToCreate = [];
    if (needsAccessibleZone && entrance && accessibleZone && !(layout?.routes?.length > 0)) {
      const entranceCx = entrance.x + entrance.width / 2;
      const entranceCy = entrance.y + entrance.height / 2;
      const zoneCx = accessibleZone.x + accessibleZone.width / 2;
      const zoneCy = accessibleZone.y + accessibleZone.height / 2;

      routesToCreate.push({
        name: 'Accessible Route to Seating',
        pointsJson: JSON.stringify([
          { x: entranceCx, y: entranceCy },
          { x: entranceCx, y: zoneCy },
          { x: zoneCx, y: zoneCy },
        ]),
        width: DEFAULT_ROUTE_WIDTH,
      });
    }

    const snapshotHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({
        tablesToCreate: tablesToCreate.map((t) => t.name),
        tablesToUpdate: tablesToUpdate.map((t) => t.id),
        zonesToCreate: zonesToCreate.map((z) => z.name),
        objectsToCreate: objectsToCreate.map((o) => o.label),
        routesToCreate: routesToCreate.map((r) => r.name),
      }))
      .digest('hex');

    return {
      analysis,
      estimatedElements,
      draft: {
        layout: {
          name: layout?.name || 'Auto Generated Layout',
          width: layoutWidth,
          height: layoutHeight,
          unit: layout?.unit || 'ft',
          gridSize,
        },
        tables: tablesToCreate,
        tablesToUpdate,
        zones: zonesToCreate,
        objects: objectsToCreate,
        routes: routesToCreate,
      },
      snapshotHash,
    };
  },

  async applyDraftLayout(weddingId, draft) {
    const { layout, tables = [], tablesToUpdate = [], zones = [], objects = [], routes = [] } = draft;

    const result = await prisma.$transaction(async (tx) => {
      let venueLayout = await tx.venueLayout.findUnique({ where: { weddingId } });

      if (venueLayout) {
        venueLayout = await tx.venueLayout.update({
          where: { weddingId },
          data: {
            name: layout.name,
            width: layout.width,
            height: layout.height,
            unit: layout.unit,
            gridSize: layout.gridSize,
          },
        });
      } else {
        venueLayout = await tx.venueLayout.create({
          data: {
            weddingId,
            name: layout.name,
            width: layout.width,
            height: layout.height,
            unit: layout.unit,
            gridSize: layout.gridSize,
          },
        });
      }

      const existingZones = await tx.seatingZone.findMany({ where: { layoutId: venueLayout.id } });
      const existingZoneNames = new Set(existingZones.map((z) => z.name));
      for (const zone of zones) {
        if (!existingZoneNames.has(zone.name)) {
          await tx.seatingZone.create({
            data: { layoutId: venueLayout.id, ...zone },
          });
        }
      }

      const existingObjects = await tx.venueObject.findMany({ where: { layoutId: venueLayout.id } });
      const existingObjectLabels = new Set(existingObjects.map((o) => o.label));
      for (const object of objects) {
        if (!existingObjectLabels.has(object.label)) {
          await tx.venueObject.create({
            data: { layoutId: venueLayout.id, ...object },
          });
        }
      }

      const existingRoutes = await tx.accessibleRoute.findMany({ where: { layoutId: venueLayout.id } });
      const existingRouteNames = new Set(existingRoutes.map((r) => r.name));
      for (const route of routes) {
        if (!existingRouteNames.has(route.name)) {
          await tx.accessibleRoute.create({
            data: { layoutId: venueLayout.id, ...route },
          });
        }
      }

      for (const upd of tablesToUpdate) {
        await tx.table.update({
          where: { id: upd.id },
          data: {
            positionX: upd.positionX,
            positionY: upd.positionY,
            rotation: upd.rotation,
            shape: upd.shape,
            footprintWidth: upd.footprintWidth,
            footprintHeight: upd.footprintHeight,
            zone: upd.zone,
          },
        });
      }

      const existingTables = await tx.table.findMany({ where: { weddingId } });
      const existingTableNames = new Set(existingTables.map((t) => t.name));
      for (const tableData of tables) {
        if (!existingTableNames.has(tableData.name)) {
          await tx.table.create({
            data: { weddingId, ...tableData },
          });
        }
      }

      const validation = await validationService.validateLayout(weddingId, tx);
      if (validation.errors.length > 0) {
        throw new ValidationError(
          `Generated layout failed validation: ${validation.errors.map((e) => e.description).join('; ')}`
        );
      }

      return { success: true, validation };
    });

    return result;
  },
};
