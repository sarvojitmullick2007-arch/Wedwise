import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { validate } from '../middleware/validate.js';
import { dashboardParamsSchema } from '../validators/dashboardValidator.js';

const router = Router({ mergeParams: true });

router.get('/dashboard/stats', validate(dashboardParamsSchema), getDashboardStats);

export default router;