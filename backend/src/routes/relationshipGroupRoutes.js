import { Router } from 'express';
import {
  getRelationshipGroups,
  createRelationshipGroup,
  updateRelationshipGroup,
  deleteRelationshipGroup,
} from '../controllers/relationshipGroupController.js';
import { validate } from '../middleware/validate.js';
import {
  weddingIdParamSchema,
  createRelationshipGroupSchema,
  updateRelationshipGroupSchema,
  relationshipGroupIdParamSchema,
} from '../validators/phase4Validator.js';

const router = Router({ mergeParams: true });

router.get('/', validate(weddingIdParamSchema), getRelationshipGroups);
router.post('/', validate(createRelationshipGroupSchema), createRelationshipGroup);
router.patch('/:groupId', validate(updateRelationshipGroupSchema), updateRelationshipGroup);
router.delete('/:groupId', validate(relationshipGroupIdParamSchema), deleteRelationshipGroup);

export default router;
