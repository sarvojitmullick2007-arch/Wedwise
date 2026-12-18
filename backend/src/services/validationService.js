import prisma from '../lib/prisma.js';

const VALID_ZONE_TYPES = ['WARM', 'STANDARD', 'ACCESSIBLE', 'INDOOR', 'OUTDOOR', 'CUSTOM'];
const VALID_OBJECT_TYPES = ['STAGE', 'DANCE_FLOOR', 'ENTRANCE', 'BUFFET', 'BAR', 'RESTROOM', 'PILLAR', 'CUSTOM'];

function rectIntersectsRect(r1, r2) {
  return !(
    r1.x + r1.width <= r2.x ||
    r2.x + r2.width <= r1.x ||
    r1.y + r1.height <= r2.y ||
    r2.y + r2.height <= r1.y
  );
}

function circleIntersectsRect(cx, cy, radius, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

function circleIntersectsCircle(cx1, cy1, r1, cx2, cy2, r2) {
  const dx = cx1 - cx2;
  const dy = cy1 - cy2;
  return dx * dx + dy * dy <= (r1 + r2) * (r1 + r2);
}

function pointInRect(px, py, rx, ry, rw, rh) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

function rectContainsRect(outer, inner) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function getTableBoundingBox(table) {
  const shape = table.shape || 'round';
  const cx = table.positionX || 0;
  const cy = table.positionY || 0;

  if (shape === 'round') {
    const radius = (table.footprintWidth || 0) / 2;
    return { type: 'circle', cx, cy, radius };
  }

  const rotation = table.rotation || 0;
  const w = table.footprintWidth || 0;
  const h = table.footprintHeight || 0;

  if (rotation === 0) {
    return { type: 'rect', x: cx - w / 2, y: cy - h / 2, width: w, height: h };
  }

  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const corners = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ];

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const corner of corners) {
    const rx = cx + corner.x * cos - corner.y * sin;
    const ry = cy + corner.x * sin + corner.y * cos;
    minX = Math.min(minX, rx);
    minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx);
    maxY = Math.max(maxY, ry);
  }

  return { type: 'rect', x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function getTableCircle(table) {
  if (table.shape !== 'round') return null;
  return {
    cx: table.positionX || 0,
    cy: table.positionY || 0,
    radius: (table.footprintWidth || 0) / 2,
  };
}

function shapesIntersect(t1, t2) {
  const b1 = getTableBoundingBox(t1);
  const b2 = getTableBoundingBox(t2);

  if (b1.type === 'circle' && b2.type === 'circle') {
    return circleIntersectsCircle(b1.cx, b1.cy, b1.radius, b2.cx, b2.cy, b2.radius);
  }

  if (b1.type === 'circle' && b2.type === 'rect') {
    return circleIntersectsRect(b1.cx, b1.cy, b1.radius, b2.x, b2.y, b2.width, b2.height);
  }

  if (b1.type === 'rect' && b2.type === 'circle') {
    return circleIntersectsRect(b2.cx, b2.cy, b2.radius, b1.x, b1.y, b1.width, b1.height);
  }

  return rectIntersectsRect(b1, b2);
}

function tableIntersectsObject(table, object) {
  const tBox = getTableBoundingBox(table);
  const oBox = { x: object.x, y: object.y, width: object.width, height: object.height };

  if (tBox.type === 'circle') {
    return circleIntersectsRect(tBox.cx, tBox.cy, tBox.radius, oBox.x, oBox.y, oBox.width, oBox.height);
  }

  return rectIntersectsRect(tBox, oBox);
}

function routeSegmentIntersectsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  if (
    pointInRect(x1, y1, rx, ry, rw, rh) ||
    pointInRect(x2, y2, rx, ry, rw, rh)
  ) {
    return true;
  }

  const left = { x1: rx, y1: ry, x2: rx, y2: ry + rh };
  const right = { x1: rx + rw, y1: ry, x2: rx + rw, y2: ry + rh };
  const top = { x1: rx, y1: ry, x2: rx + rw, y2: ry };
  const bottom = { x1: rx, y1: ry + rh, x2: rx + rw, y2: ry + rh };

  return (
    segmentsIntersect(x1, y1, x2, y2, left.x1, left.y1, left.x2, left.y2) ||
    segmentsIntersect(x1, y1, x2, y2, right.x1, right.y1, right.x2, right.y2) ||
    segmentsIntersect(x1, y1, x2, y2, top.x1, top.y1, top.x2, top.y2) ||
    segmentsIntersect(x1, y1, x2, y2, bottom.x1, bottom.y1, bottom.x2, bottom.y2)
  );
}

function segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
  const den = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (den === 0) return false;

  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / den;
  const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / den;

  return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
}

function pointInCircle(px, py, cx, cy, radius) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function routeSegmentIntersectsCircle(x1, y1, x2, y2, cx, cy, radius) {
  if (pointInCircle(x1, y1, cx, cy, radius) || pointInCircle(x2, y2, cx, cy, radius)) {
    return true;
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = ((cx - x1) * dx + (cy - y1) * dy) / (dx * dx + dy * dy);

  if (t < 0 || t > 1) return false;

  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  const distSq = (cx - closestX) ** 2 + (cy - closestY) ** 2;

  return distSq <= radius * radius;
}

export const validationService = {
  async validateLayout(weddingId) {
    const layout = await prisma.venueLayout.findUnique({
      where: { weddingId },
      include: {
        zones: true,
        objects: true,
        routes: true,
      },
    });

    if (!layout) {
      return { errors: [], warnings: [], info: [] };
    }

    const tables = await prisma.table.findMany({
      where: { weddingId },
      select: {
        id: true,
        name: true,
        positionX: true,
        positionY: true,
        rotation: true,
        shape: true,
        footprintWidth: true,
        footprintHeight: true,
        zone: true,
        capacity: true,
      },
    });

    const placedTables = tables.filter((t) => t.positionX !== null && t.positionY !== null);
    const unplacedTables = tables.filter((t) => t.positionX === null || t.positionY === null);

    const errors = [];
    const warnings = [];
    const info = [];

    const zoneMap = new Map();
    for (const zone of layout.zones) {
      zoneMap.set(zone.name, zone);
    }

    if (layout.zones.length > 0) {
      const zoneNames = layout.zones.map((z) => z.name);
      const uniqueNames = new Set(zoneNames);
      if (zoneNames.length !== uniqueNames.size) {
        errors.push({
          severity: 'error',
          type: 'duplicate_zone_name',
          description: 'Duplicate zone names found. Zone names must be unique within a layout.',
          affectedIds: [],
          suggestion: 'Rename duplicate zones to ensure unique names.',
        });
      }
    }

    for (const table of placedTables) {
      const w = table.shape === 'round' ? (table.footprintWidth || 0) * 2 : (table.footprintWidth || 0);
      const h = table.shape === 'round' ? (table.footprintWidth || 0) * 2 : (table.footprintHeight || 0);
      const cx = table.positionX || 0;
      const cy = table.positionY || 0;

      if (cx < 0 || cy < 0 || cx + w > layout.width || cy + h > layout.height) {
        errors.push({
          severity: 'error',
          type: 'table_outside_venue',
          description: `Table "${table.name}" extends outside venue boundaries.`,
          affectedIds: [table.id],
          suggestion: 'Move the table within the venue or reduce its footprint dimensions.',
        });
      }

      if (!w || !h || w <= 0 || h <= 0) {
        errors.push({
          severity: 'error',
          type: 'invalid_table_dimensions',
          description: `Table "${table.name}" has invalid footprint dimensions.`,
          affectedIds: [table.id],
          suggestion: 'Set positive footprint width and height values.',
        });
      }
    }

    for (let i = 0; i < placedTables.length; i++) {
      for (let j = i + 1; j < placedTables.length; j++) {
        const t1 = placedTables[i];
        const t2 = placedTables[j];
        if (shapesIntersect(t1, t2)) {
          errors.push({
            severity: 'error',
            type: 'table_overlap',
            description: `Tables "${t1.name}" and "${t2.name}" overlap.`,
            affectedIds: [t1.id, t2.id],
            suggestion: 'Move one or both tables to eliminate the overlap.',
          });
        }
      }
    }

    for (const obj of layout.objects) {
      if (obj.x < 0 || obj.y < 0 || obj.x + obj.width > layout.width || obj.y + obj.height > layout.height) {
        errors.push({
          severity: 'error',
          type: 'object_outside_venue',
          description: `Object "${obj.label}" extends outside venue boundaries.`,
          affectedIds: [obj.id],
          suggestion: 'Move the object within the venue boundaries.',
        });
      }
    }

    for (const table of placedTables) {
      for (const obj of layout.objects) {
        if (obj.blocksSeating && tableIntersectsObject(table, obj)) {
          errors.push({
            severity: 'error',
            type: 'table_object_collision',
            description: `Table "${table.name}" overlaps object "${obj.label}" which blocks seating.`,
            affectedIds: [table.id, obj.id],
            suggestion: 'Move the table or the object to eliminate the collision.',
          });
        }
      }
    }

    for (const route of layout.routes) {
      let points;
      try {
        points = JSON.parse(route.pointsJson);
      } catch {
        errors.push({
          severity: 'error',
          type: 'invalid_route_points',
          description: `Route "${route.name}" has invalid points data.`,
          affectedIds: [route.id],
          suggestion: 'Recreate the route with valid points.',
        });
        continue;
      }

      if (!Array.isArray(points) || points.length < 2) {
        errors.push({
          severity: 'error',
          type: 'invalid_route_points',
          description: `Route "${route.name}" must have at least 2 points.`,
          affectedIds: [route.id],
          suggestion: 'Add at least 2 points to the route.',
        });
        continue;
      }

      if (!route.width || route.width <= 0) {
        errors.push({
          severity: 'error',
          type: 'invalid_route_width',
          description: `Route "${route.name}" has invalid width.`,
          affectedIds: [route.id],
          suggestion: 'Set a positive route width value.',
        });
        continue;
      }

      for (const point of points) {
        if (point.x < 0 || point.y < 0 || point.x > layout.width || point.y > layout.height) {
          errors.push({
            severity: 'error',
            type: 'route_outside_venue',
            description: `Route "${route.name}" extends outside venue boundaries.`,
            affectedIds: [route.id],
            suggestion: 'Adjust route points to stay within the venue.',
          });
          break;
        }
      }

      for (const obj of layout.objects) {
        if (obj.blocksRoute) {
          for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];
            if (
              routeSegmentIntersectsRect(p1.x, p1.y, p2.x, p2.y, obj.x, obj.y, obj.width, obj.height)
            ) {
              errors.push({
                severity: 'error',
                type: 'route_blocked_by_object',
                description: `Route "${route.name}" passes through object "${obj.label}" which blocks routes.`,
                affectedIds: [route.id, obj.id],
                suggestion: 'Redraw the route to avoid the blocking object.',
              });
              break;
            }
          }
        }
      }

      for (const table of placedTables) {
        for (let i = 0; i < points.length - 1; i++) {
          const p1 = points[i];
          const p2 = points[i + 1];
          const tBox = getTableBoundingBox(table);
          let intersects = false;

          if (tBox.type === 'circle') {
            intersects = routeSegmentIntersectsCircle(
              p1.x, p1.y, p2.x, p2.y,
              tBox.cx, tBox.cy, tBox.radius
            );
          } else {
            intersects = routeSegmentIntersectsRect(
              p1.x, p1.y, p2.x, p2.y,
              tBox.x, tBox.y, tBox.width, tBox.height
            );
          }

          if (intersects) {
            warnings.push({
              severity: 'warning',
              type: 'route_intersects_table',
              description: `Route "${route.name}" intersects table "${table.name}".`,
              affectedIds: [route.id, table.id],
              suggestion: 'Redraw the route to avoid the table, or move the table.',
            });
            break;
          }
        }
      }
    }

    for (const table of tables) {
      if (table.zone && !zoneMap.has(table.zone)) {
        warnings.push({
          severity: 'warning',
          type: 'unmapped_zone',
          description: `Table "${table.name}" is assigned to zone "${table.zone}" which is not defined in the floor plan.`,
          affectedIds: [table.id],
          suggestion: 'Create the zone or change the table zone assignment.',
        });
      }

      if (table.positionX !== null && table.positionY !== null && table.zone && zoneMap.has(table.zone)) {
        const zone = zoneMap.get(table.zone);
        const tBox = getTableBoundingBox(table);
        if (!rectContainsRect(zone, tBox)) {
          warnings.push({
            severity: 'warning',
            type: 'table_outside_zone',
            description: `Table "${table.name}" is assigned to zone "${table.zone}" but extends outside the zone boundaries.`,
            affectedIds: [table.id, zone.id],
            suggestion: 'Move the table inside the zone or change its zone assignment.',
          });
        }
      }
    }

    for (let i = 0; i < layout.zones.length; i++) {
      for (let j = i + 1; j < layout.zones.length; j++) {
        const z1 = layout.zones[i];
        const z2 = layout.zones[j];
        if (rectIntersectsRect(z1, z2)) {
          warnings.push({
            severity: 'warning',
            type: 'zone_overlap',
            description: `Zones "${z1.name}" and "${z2.name}" overlap.`,
            affectedIds: [z1.id, z2.id],
            suggestion: 'Resize or move zones to eliminate overlap.',
          });
        }
      }
    }

    if (unplacedTables.length > 0) {
      info.push({
        severity: 'info',
        type: 'unplaced_tables',
        description: `${unplacedTables.length} table(s) have not been placed on the floor plan.`,
        affectedIds: unplacedTables.map((t) => t.id),
        suggestion: 'Drag unplaced tables onto the canvas to position them.',
      });
    }

    if (placedTables.length === 0 && tables.length > 0) {
      info.push({
        severity: 'info',
        type: 'no_tables_placed',
        description: 'No tables have been placed on the floor plan yet.',
        affectedIds: [],
        suggestion: 'Add tables to begin designing your venue layout.',
      });
    }

    return { errors, warnings, info };
  },
};
