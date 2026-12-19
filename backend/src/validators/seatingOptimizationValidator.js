import { z } from 'zod';

const cuidSchema = z.string().cuid({ message: 'Invalid ID format' });

export const weddingIdParamSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
  }),
});

export const optimizeSeatingSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
  }),
  body: z.object({
    includePending: z.boolean().optional().default(false),
  }).optional().default({ includePending: false }),
});

export const optimizationRunParamsSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
    runId: cuidSchema,
  }),
});
