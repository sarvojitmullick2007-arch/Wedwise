import { asyncHandler } from '../middleware/asyncHandler.js';
import { tableService } from '../services/tableService.js';

export const getTables = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const tables = await tableService.getAll(weddingId);
  res.json({ success: true, data: tables });
});

export const getTableById = asyncHandler(async (req, res) => {
  const { weddingId, tableId } = req.params;
  const table = await tableService.getById(weddingId, tableId);
  res.json({ success: true, data: table });
});

export const createTable = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const table = await tableService.create(weddingId, req.body);
  res.status(201).json({ success: true, data: table });
});

export const updateTable = asyncHandler(async (req, res) => {
  const { weddingId, tableId } = req.params;
  const table = await tableService.update(weddingId, tableId, req.body);
  res.json({ success: true, data: table });
});

export const deleteTable = asyncHandler(async (req, res) => {
  const { weddingId, tableId } = req.params;
  await tableService.delete(weddingId, tableId);
  res.json({ success: true, message: 'Table deleted successfully' });
});