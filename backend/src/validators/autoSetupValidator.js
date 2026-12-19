import { z } from 'zod';

export const autoSetupAnalyzeSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    includePending: z.boolean().default(false),
    defaultTableCapacity: z.number().int().positive().default(8),
    layoutWidth: z.number().positive().optional(),
    layoutHeight: z.number().positive().optional(),
  }),
});

export const autoSetupGenerateSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    includePending: z.boolean().default(false),
    defaultTableCapacity: z.number().int().positive().default(8),
    layoutWidth: z.number().positive().optional(),
    layoutHeight: z.number().positive().optional(),
  }),
});

export const autoSetupApplySchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    draft: z.object({
      layout: z.object({
        name: z.string().min(1).max(100),
        width: z.number().positive(),
        height: z.number().positive(),
        unit: z.enum(['ft', 'm']),
        gridSize: z.number().positive().default(1),
      }),
      tables: z.array(z.object({
        name: z.string().min(1).max(100),
        capacity: z.number().int().positive(),
        zone: z.string().nullable().optional(),
        positionX: z.number().nullable().optional(),
        positionY: z.number().nullable().optional(),
        rotation: z.number().default(0),
        shape: z.enum(['round', 'rectangle']).default('round'),
        footprintWidth: z.number().positive().optional().nullable(),
        footprintHeight: z.number().positive().optional().nullable(),
      })),
      zones: z.array(z.object({
        name: z.string().min(1).max(100),
        type: z.enum(['WARM', 'STANDARD', 'ACCESSIBLE', 'INDOOR', 'OUTDOOR', 'CUSTOM']),
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        height: z.number().positive(),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
      })),
      objects: z.array(z.object({
        type: z.enum(['STAGE', 'DANCE_FLOOR', 'ENTRANCE', 'BUFFET', 'BAR', 'RESTROOM', 'PILLAR', 'DECORATIVE_PLANT', 'CUSTOM']),
        label: z.string().min(1).max(100),
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        height: z.number().positive(),
        rotation: z.number().default(0),
        shape: z.enum(['rectangle', 'ellipse']).default('rectangle'),
        blocksSeating: z.boolean().default(false),
        blocksRoute: z.boolean().default(false),
      })),
      routes: z.array(z.object({
        name: z.string().min(1).max(100),
        pointsJson: z.string().min(1),
        width: z.number().positive(),
      })),
    }),
  }),
});