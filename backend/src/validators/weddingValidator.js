import { z } from 'zod';

export const createWeddingSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Wedding name is required').max(255),
    eventDate: z.string().datetime({ message: 'Invalid event date format' }),
    venueName: z.string().max(255).optional().nullable(),
    venueLocation: z.string().max(500).optional().nullable(),
  }),
});

export const updateWeddingSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Wedding name is required').max(255).optional(),
    eventDate: z.string().datetime({ message: 'Invalid event date format' }).optional(),
    venueName: z.string().max(255).optional().nullable(),
    venueLocation: z.string().max(500).optional().nullable(),
  }),
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
});

export const weddingIdParamSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
});