import { z } from 'zod';

export const testSchema = z.object({
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, { message: 'Color must be a valid hex color' }),
});
