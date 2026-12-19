import { asyncHandler } from '../middleware/asyncHandler.js';
import { relationshipGroupService } from '../services/relationshipGroupService.js';

export const getRelationshipGroups = asyncHandler(async (req, res) => {
  const groups = await relationshipGroupService.getAll(req.params.weddingId);
  res.json({ success: true, data: groups });
});

export const createRelationshipGroup = asyncHandler(async (req, res) => {
  const group = await relationshipGroupService.create(req.params.weddingId, req.body);
  res.status(201).json({ success: true, data: group });
});

export const updateRelationshipGroup = asyncHandler(async (req, res) => {
  const group = await relationshipGroupService.update(
    req.params.weddingId,
    req.params.groupId,
    req.body
  );
  res.json({ success: true, data: group });
});

export const deleteRelationshipGroup = asyncHandler(async (req, res) => {
  const result = await relationshipGroupService.delete(req.params.weddingId, req.params.groupId);
  res.json({ success: true, data: result });
});
