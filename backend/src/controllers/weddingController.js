import { asyncHandler } from '../middleware/asyncHandler.js';
import { weddingService } from '../services/weddingService.js';

export const getAllWeddings = asyncHandler(async (req, res) => {
  const weddings = await weddingService.getAll();
  res.json({ success: true, data: weddings });
});

export const getWeddingById = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const wedding = await weddingService.getById(weddingId);
  res.json({ success: true, data: wedding });
});

export const createWedding = asyncHandler(async (req, res) => {
  const wedding = await weddingService.create(req.body);
  res.status(201).json({ success: true, data: wedding });
});

export const updateWedding = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const wedding = await weddingService.update(weddingId, req.body);
  res.json({ success: true, data: wedding });
});

export const deleteWedding = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  await weddingService.delete(weddingId);
  res.json({ success: true, data: { message: 'Wedding deleted successfully' } });
});