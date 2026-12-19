import { Router } from 'express';
import {
  getAllWeddings,
  getWeddingById,
  createWedding,
  updateWedding,
  deleteWedding,
} from '../controllers/weddingController.js';
import { validate } from '../middleware/validate.js';
import {
  createWeddingSchema,
  updateWeddingSchema,
  weddingIdParamSchema,
} from '../validators/weddingValidator.js';
import guestRoutes from './guestRoutes.js';
import tableRoutes from './tableRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import venueLayoutRoutes from './venueLayoutRoutes.js';
import relationshipGroupRoutes from './relationshipGroupRoutes.js';
import seatingConstraintRoutes from './seatingConstraintRoutes.js';
import seatingOptimizationRoutes from './seatingOptimizationRoutes.js';
import autoSetupRoutes from './autoSetupRoutes.js';

const router = Router();

router.get('/', getAllWeddings);

router.post('/', validate(createWeddingSchema), createWedding);

router.get('/:weddingId', validate(weddingIdParamSchema), getWeddingById);

router.patch('/:weddingId', validate(updateWeddingSchema), updateWedding);

router.delete('/:weddingId', validate(weddingIdParamSchema), deleteWedding);

router.use('/:weddingId/guests', guestRoutes);
router.use('/:weddingId/tables', tableRoutes);
router.use('/:weddingId/venue-layout', venueLayoutRoutes);
router.use('/:weddingId/auto-setup', autoSetupRoutes);
router.use('/:weddingId/relationship-groups', relationshipGroupRoutes);
router.use('/:weddingId/seating-constraints', seatingConstraintRoutes);
router.use('/:weddingId/seating', seatingOptimizationRoutes);
router.use('/:weddingId', dashboardRoutes);

export default router;