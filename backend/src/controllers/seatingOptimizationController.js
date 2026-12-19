import { asyncHandler } from '../middleware/asyncHandler.js';
import { seatingOptimizationService } from '../services/seatingOptimizationService.js';

export const optimizeSeating = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const { includePending = false } = req.body || {};
  const result = await seatingOptimizationService.optimize(weddingId, { includePending });
  res.status(201).json({ success: true, data: result });
});

export const getOptimizationRun = asyncHandler(async (req, res) => {
  const { weddingId, runId } = req.params;
  const run = await seatingOptimizationService.getRun(weddingId, runId);
  res.json({ success: true, data: run });
});

export const applyOptimizationRun = asyncHandler(async (req, res) => {
  const { weddingId, runId } = req.params;
  const result = await seatingOptimizationService.applyRun(weddingId, runId);
  res.json({ success: true, data: result });
});
