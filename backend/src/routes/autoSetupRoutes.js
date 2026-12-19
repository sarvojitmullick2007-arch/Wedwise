import { Router } from 'express';
import {
  analyzeAutoSetup,
  generateAutoSetupDraft,
  applyAutoSetupDraft,
} from '../controllers/autoSetupController.js';
import { validate } from '../middleware/validate.js';
import {
  autoSetupAnalyzeSchema,
  autoSetupGenerateSchema,
  autoSetupApplySchema,
} from '../validators/autoSetupValidator.js';

const router = Router({ mergeParams: true });

router.post('/analyze', validate(autoSetupAnalyzeSchema), analyzeAutoSetup);
router.post('/generate', validate(autoSetupGenerateSchema), generateAutoSetupDraft);
router.post('/apply', validate(autoSetupApplySchema), applyAutoSetupDraft);

export default router;