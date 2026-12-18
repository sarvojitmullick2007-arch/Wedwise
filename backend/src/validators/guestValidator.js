import { z } from 'zod';

const VALID_RSVP_STATUSES = ['PENDING', 'CONFIRMED', 'DECLINED'];

export const createGuestSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  body: z.object({
    fullName: z.string().min(1, 'Full name is required').max(255),
    email: z.string().email('Invalid email format').max(255).optional().nullable(),
    phone: z.string().max(50).optional().nullable(),
    groupName: z.string().max(100).optional().nullable(),
    rsvpStatus: z.enum(VALID_RSVP_STATUSES).optional(),
    requiresWheelchairAccess: z.boolean().optional(),
    requiresAccessibleRoute: z.boolean().optional(),
    prefersWarmZone: z.boolean().optional(),
    notes: z.string().max(1000).optional().nullable(),
  }),
});

export const updateGuestSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    guestId: z.string().cuid({ message: 'Invalid guest ID format' }),
  }),
  body: z.object({
    fullName: z.string().min(1, 'Full name is required').max(255).optional(),
    email: z.string().email('Invalid email format').max(255).optional().nullable(),
    phone: z.string().max(50).optional().nullable(),
    groupName: z.string().max(100).optional().nullable(),
    rsvpStatus: z.enum(VALID_RSVP_STATUSES).optional(),
    requiresWheelchairAccess: z.boolean().optional(),
    requiresAccessibleRoute: z.boolean().optional(),
    prefersWarmZone: z.boolean().optional(),
    notes: z.string().max(1000).optional().nullable(),
  }),
});

export const guestParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
    guestId: z.string().cuid({ message: 'Invalid guest ID format' }),
  }),
});

export const guestQuerySchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
  query: z.object({
    search: z.string().optional(),
    rsvpStatus: z.enum(VALID_RSVP_STATUSES).optional(),
    groupName: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional(),
    pageSize: z.string().regex(/^\d+$/).optional(),
  }),
});