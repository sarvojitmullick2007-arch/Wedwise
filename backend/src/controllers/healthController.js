import { asyncHandler } from '../middleware/asyncHandler.js';
import prisma from '../lib/prisma.js';

export const healthCheck = asyncHandler(async (req, res) => {
  let dbStatus = 'disconnected';
  let dbError = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch (error) {
    dbError = error.message;
  }

  const response = {
    success: true,
    service: 'WedWise API',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    database: {
      status: dbStatus,
      ...(dbError && { error: dbError }),
    },
  };

  const statusCode = dbStatus === 'connected' ? 200 : 503;
  res.status(statusCode).json(response);
});