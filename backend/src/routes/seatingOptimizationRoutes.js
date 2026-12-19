import { Router } from 'express';
import {
  optimizeSeating,
  getOptimizationRun,
  applyOptimizationRun,
} from '../controllers/seatingOptimizationController.js';
import { validate } from '../middleware/validate.js';
import {
  optimizeSeatingSchema,
  optimizationRunParamsSchema,
} from '../validators/seatingOptimizationValidator.js';

const router = Router({ mergeParams: true });

router.post('/optimize', validate(optimizeSeatingSchema), optimizeSeating);
router.get('/optimization-runs/:runId', validate(optimizationRunParamsSchema), getOptimizationRun);
router.post('/optimization-runs/:runId/apply', validate(optimizationRunParamsSchema), applyOptimizationRun);

export default router;
