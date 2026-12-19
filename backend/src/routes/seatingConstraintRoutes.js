import { Router } from 'express';
import {
  getSeatingConstraints,
  createSeatingConstraint,
  updateSeatingConstraint,
  deleteSeatingConstraint,
  validateSeatingConstraints,
} from '../controllers/seatingConstraintController.js';
import { validate } from '../middleware/validate.js';
import {
  weddingIdParamSchema,
  createSeatingConstraintSchema,
  updateSeatingConstraintSchema,
  seatingConstraintIdParamSchema,
} from '../validators/phase4Validator.js';

const router = Router({ mergeParams: true });

router.get('/validation', validate(weddingIdParamSchema), validateSeatingConstraints);
router.get('/', validate(weddingIdParamSchema), getSeatingConstraints);
router.post('/', validate(createSeatingConstraintSchema), createSeatingConstraint);
router.patch('/:constraintId', validate(updateSeatingConstraintSchema), updateSeatingConstraint);
router.delete('/:constraintId', validate(seatingConstraintIdParamSchema), deleteSeatingConstraint);

export default router;
