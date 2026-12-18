import { z } from 'zod';

export const testSchema = z.object({
  positionX: z.number().optional().nullable(),
  positionY: z.number().optional().nullable(),
}).refine((data) => {
  const hasX = data.positionX !== undefined && data.positionX !== null;
  const hasY = data.positionY !== undefined && data.positionY !== null;
  if (hasX !== hasY) {
    return false;
  }
  return true;
}, { message: 'positionX and positionY must both be provided or both be null' });
