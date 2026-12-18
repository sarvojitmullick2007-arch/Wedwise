import { z } from 'zod';

export const weddingIdParamSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
});

export const createTableSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    name: z.string().min(1, 'Table name is required').max(100),
    capacity: z.number().int().positive('Capacity must be a positive integer').optional(),
    zone: z.string().max(100).optional().nullable(),
  }),
});

export const updateTableSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    tableId: z.string().cuid({ message: 'Invalid table ID format' }),
  }),
  body: z.object({
    name: z.string().min(1, 'Table name is required').max(100).optional(),
    capacity: z.number().int().positive('Capacity must be a positive integer').optional(),
    zone: z.string().max(100).optional().nullable(),
  }),
});

export const tableParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    tableId: z.string().cuid({ message: 'Invalid table ID format' }),
  }),
});