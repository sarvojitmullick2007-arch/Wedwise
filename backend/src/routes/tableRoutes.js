import { Router } from 'express';
import {
  getTables,
  getTableById,
  createTable,
  updateTable,
  deleteTable,
} from '../controllers/tableController.js';
import { validate } from '../middleware/validate.js';
import {
  createTableSchema,
  updateTableSchema,
  tableParamsSchema,
  weddingIdParamSchema,
} from '../validators/tableValidator.js';

const router = Router({ mergeParams: true });

router.get('/', validate(weddingIdParamSchema), getTables);

router.post('/', validate(createTableSchema), createTable);

router.get('/:tableId', validate(tableParamsSchema), getTableById);

router.patch('/:tableId', validate(updateTableSchema), updateTable);

router.delete('/:tableId', validate(tableParamsSchema), deleteTable);

export default router;