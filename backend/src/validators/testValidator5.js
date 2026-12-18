import { z } from 'zod';

export const weddingIdParamSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
});

export const venueLayoutSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    name: z.string().min(1, 'Venue name is required').max(100),
    width: z.number().positive('Width must be a positive number'),
    height: z.number().positive('Height must be a positive number'),
    unit: z.enum(['ft', 'm'], { message: 'Unit must be either ft or m' }),
    gridSize: z.number().positive('Grid size must be a positive number').optional(),
  }),
});

export const tablePlacementSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    tableId: z.string().cuid({ message: 'Invalid table ID format' }),
  }),
  body: z.object({
    positionX: z.number().optional().nullable(),
    positionY: z.number().optional().nullable(),
    rotation: z.number().default(0),
    shape: z.enum(['round', 'rectangle']).default('round'),
    footprintWidth: z.number().positive('Footprint width must be positive').optional().nullable(),
    footprintHeight: z.number().positive('Footprint height must be positive').optional().nullable(),
  }).refine((data) => {
    const hasX = data.positionX !== undefined && data.positionX !== null;
    const hasY = data.positionY !== undefined && data.positionY !== null;
    if (hasX !== hasY) {
      return false;
    }
    return true;
  }, { message: 'positionX and positionY must both be provided or both be null' }).refine((data) => {
    const hasPosition = data.positionX !== undefined && data.positionX !== null;
    const hasFootprint = data.footprintWidth !== undefined || data.footprintHeight !== undefined;
    if (hasPosition && !hasFootprint) {
      return false;
    }
    return true;
  }, { message: 'Footprint dimensions are required when positioning a table' });
});

export const seatingZoneSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    name: z.string().min(1, 'Zone name is required').max(100),
    type: z.enum(['WARM', 'STANDARD', 'ACCESSIBLE', 'INDOOR', 'OUTDOOR', 'CUSTOM'], {
      message: 'Invalid zone type',
    }),
    x: z.number(),
    y: z.number(),
    width: z.number().positive('Width must be positive'),
    height: z.number().positive('Height must be positive'),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, { message: 'Color must be a valid hex color' }).default('#4F46E5'),
  }),
});

export const seatingZoneParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    zoneId: z.string().cuid({ message: 'Invalid zone ID format' }),
  }),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    type: z.enum(['WARM', 'STANDARD', 'ACCESSIBLE', 'INDOOR', 'OUTDOOR', 'CUSTOM']).optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  }),
});

export const venueObjectSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    type: z.enum(['STAGE', 'DANCE_FLOOR', 'ENTRANCE', 'BUFFET', 'BAR', 'RESTROOM', 'PILLAR', 'CUSTOM'], {
      message: 'Invalid venue object type',
    }),
    label: z.string().min(1, 'Label is required').max(100),
    x: z.number(),
    y: z.number(),
    width: z.number().positive('Width must be positive'),
    height: z.number().positive('Height must be positive'),
    rotation: z.number().default(0),
    shape: z.enum(['rectangle', 'ellipse']).default('rectangle'),
    blocksSeating: z.boolean().default(false),
    blocksRoute: z.boolean().default(false),
  }),
});

export const venueObjectParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    objectId: z.string().cuid({ message: 'Invalid object ID format' }),
  }),
  body: z.object({
    type: z.enum(['STAGE', 'DANCE_FLOOR', 'ENTRANCE', 'BUFFET', 'BAR', 'RESTROOM', 'PILLAR', 'CUSTOM']).optional(),
    label: z.string().min(1).max(100).optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
    rotation: z.number().optional(),
    shape: z.enum(['rectangle', 'ellipse']).optional(),
    blocksSeating: z.boolean().optional(),
    blocksRoute: z.boolean().optional(),
  }),
});

export const accessibleRouteSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    name: z.string().min(1, 'Route name is required').max(100),
    pointsJson: z.string().min(1, 'Route points are required'),
    width: z.number().positive('Route width must be positive'),
  }),
});

export const accessibleRouteParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    routeId: z.string().cuid({ message: 'Invalid route ID format' }),
  }),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    pointsJson: z.string().optional(),
    width: z.number().positive().optional(),
  }),
});

export const zoneIdParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    zoneId: z.string().cuid({ message: 'Invalid zone ID format' }),
  }),
});

export const objectIdParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    objectId: z.string().cuid({ message: 'Invalid object ID format' }),
  }),
});

export const routeIdParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    routeId: z.string().cuid({ message: 'Invalid route ID format' }),
  }),
});
