import { z } from 'zod';

export const RELATIONSHIP_GROUP_TYPES = ['FAMILY', 'FRIENDS', 'RELATIVES', 'COLLEAGUES', 'CUSTOM'];
export const SEATING_CONSTRAINT_TYPES = [
  'MUST_SIT_TOGETHER',
  'MUST_NOT_SIT_TOGETHER',
  'PREFER_SIT_TOGETHER',
  'PREFER_SEPARATE',
];

const cuidSchema = z.string().cuid({ message: 'Invalid ID format' });

export const weddingIdParamSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
  }),
});

export const createRelationshipGroupSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
  }),
  body: z.object({
    name: z.string().min(1, 'Group name is required').max(100),
    type: z.enum(RELATIONSHIP_GROUP_TYPES, { message: 'Invalid relationship group type' }),
    notes: z.string().max(500).optional().nullable(),
    guestIds: z.array(cuidSchema).min(1, 'Select at least one guest'),
  }),
});

export const updateRelationshipGroupSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
    groupId: cuidSchema,
  }),
  body: z.object({
    name: z.string().min(1, 'Group name is required').max(100).optional(),
    type: z.enum(RELATIONSHIP_GROUP_TYPES, { message: 'Invalid relationship group type' }).optional(),
    notes: z.string().max(500).optional().nullable(),
    guestIds: z.array(cuidSchema).min(1, 'Select at least one guest').optional(),
  }),
});

export const relationshipGroupIdParamSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
    groupId: cuidSchema,
  }),
});

export const createSeatingConstraintSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
  }),
  body: z.object({
    name: z.string().min(1, 'Rule name is required').max(100),
    type: z.enum(SEATING_CONSTRAINT_TYPES, { message: 'Invalid seating constraint type' }),
    notes: z.string().max(500).optional().nullable(),
    guestIds: z.array(cuidSchema).min(2, 'A seating rule requires at least 2 guests'),
  }),
});

export const updateSeatingConstraintSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
    constraintId: cuidSchema,
  }),
  body: z.object({
    name: z.string().min(1, 'Rule name is required').max(100).optional(),
    type: z.enum(SEATING_CONSTRAINT_TYPES, { message: 'Invalid seating constraint type' }).optional(),
    notes: z.string().max(500).optional().nullable(),
    guestIds: z.array(cuidSchema).min(2, 'A seating rule requires at least 2 guests').optional(),
  }),
});

export const seatingConstraintIdParamSchema = z.object({
  params: z.object({
    weddingId: cuidSchema,
    constraintId: cuidSchema,
  }),
});
