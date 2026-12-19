import { asyncHandler } from '../middleware/asyncHandler.js';
import { autoSetupService } from '../services/autoSetupService.js';

export const analyzeAutoSetup = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const { includePending, defaultTableCapacity, layoutWidth, layoutHeight } = req.body || {};

  const analysis = await autoSetupService.analyzeWedding(weddingId, {
    includePending,
    defaultTableCapacity,
    layoutWidth,
    layoutHeight,
  });

  res.json({ success: true, data: analysis });
});

export const generateAutoSetupDraft = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const { includePending, defaultTableCapacity, layoutWidth, layoutHeight } = req.body || {};

  const result = await autoSetupService.generateDraftLayout(weddingId, {
    includePending,
    defaultTableCapacity,
    layoutWidth,
    layoutHeight,
  });

  res.json({ success: true, data: result });
});

export const applyAutoSetupDraft = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const { draft } = req.body;

  const result = await autoSetupService.applyDraftLayout(weddingId, draft);
  res.json({ success: true, data: result });
});