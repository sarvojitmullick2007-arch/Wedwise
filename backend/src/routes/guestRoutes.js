import { Router } from 'express';
import {
  getGuests,
  getGuestById,
  createGuest,
  updateGuest,
  deleteGuest,
} from '../controllers/guestController.js';
import { validate } from '../middleware/validate.js';
import {
  createGuestSchema,
  updateGuestSchema,
  guestParamsSchema,
  guestQuerySchema,
} from '../validators/guestValidator.js';

const router = Router({ mergeParams: true });

router.get('/', validate(guestQuerySchema), getGuests);

router.post('/', validate(createGuestSchema), createGuest);

router.get('/:guestId', validate(guestParamsSchema), getGuestById);

router.patch('/:guestId', validate(updateGuestSchema), updateGuest);

router.delete('/:guestId', validate(guestParamsSchema), deleteGuest);

export default router;