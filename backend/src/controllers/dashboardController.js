import { asyncHandler } from '../middleware/asyncHandler.js';
import { dashboardService } from '../services/dashboardService.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const stats = await dashboardService.getStats(weddingId);
  res.json({ success: true, data: stats });
});