import { asyncHandler } from '../middleware/asyncHandler.js';
import { guestService } from '../services/guestService.js';

export const getGuests = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const { search, rsvpStatus, groupName, page, pageSize } = req.query;

  const result = await guestService.getAll(weddingId, {
    search,
    rsvpStatus,
    groupName,
    page: page ? parseInt(page, 10) : 1,
    pageSize: pageSize ? parseInt(pageSize, 10) : 20,
  });

  res.json({ success: true, ...result });
});

export const getGuestById = asyncHandler(async (req, res) => {
  const { weddingId, guestId } = req.params;
  const guest = await guestService.getById(weddingId, guestId);
  res.json({ success: true, data: guest });
});

export const createGuest = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const guest = await guestService.create(weddingId, req.body);
  res.status(201).json({ success: true, data: guest });
});

export const updateGuest = asyncHandler(async (req, res) => {
  const { weddingId, guestId } = req.params;
  const guest = await guestService.update(weddingId, guestId, req.body);
  res.json({ success: true, data: guest });
});

export const deleteGuest = asyncHandler(async (req, res) => {
  const { weddingId, guestId } = req.params;
  await guestService.delete(weddingId, guestId);
  res.json({ success: true, message: 'Guest deleted successfully' });
});