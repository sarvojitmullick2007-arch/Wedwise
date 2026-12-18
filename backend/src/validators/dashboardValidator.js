import { z } from 'zod';

export const dashboardParamsSchema = z.object({
  params: z.object({
    weddingId: z.string().cuid({ message: 'Invalid wedding ID format' }),
  }),
});