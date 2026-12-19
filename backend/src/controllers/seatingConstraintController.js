import { asyncHandler } from '../middleware/asyncHandler.js';
import { seatingConstraintService } from '../services/seatingConstraintService.js';
import { constraintValidationService } from '../services/constraintValidationService.js';

export const getSeatingConstraints = asyncHandler(async (req, res) => {
  const constraints = await seatingConstraintService.getAll(req.params.weddingId);
  res.json({ success: true, data: constraints });
});

export const createSeatingConstraint = asyncHandler(async (req, res) => {
  const constraint = await seatingConstraintService.create(req.params.weddingId, req.body);
  res.status(201).json({ success: true, data: constraint });
});

export const updateSeatingConstraint = asyncHandler(async (req, res) => {
  const constraint = await seatingConstraintService.update(
    req.params.weddingId,
    req.params.constraintId,
    req.body
  );
  res.json({ success: true, data: constraint });
});

export const deleteSeatingConstraint = asyncHandler(async (req, res) => {
  const result = await seatingConstraintService.delete(
    req.params.weddingId,
    req.params.constraintId
  );
  res.json({ success: true, data: result });
});

export const validateSeatingConstraints = asyncHandler(async (req, res) => {
  const result = await constraintValidationService.validateConstraints(req.params.weddingId);
  res.json({ success: true, data: result });
});
