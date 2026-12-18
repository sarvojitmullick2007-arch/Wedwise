import { Router } from 'express';
import {
  getVenueLayout,
  upsertVenueLayout,
  getSeatingZones,
  createSeatingZone,
  updateSeatingZone,
  deleteSeatingZone,
  getVenueObjects,
  createVenueObject,
  updateVenueObject,
  deleteVenueObject,
  getAccessibleRoutes,
  createAccessibleRoute,
  updateAccessibleRoute,
  deleteAccessibleRoute,
  placeTableLayout,
  removeTableLayout,
  getLayoutValidation,
} from '../controllers/venueLayoutController.js';
import { validate } from '../middleware/validate.js';
import {
  weddingIdParamSchema,
  venueLayoutSchema,
  tablePlacementSchema,
  seatingZoneSchema,
  seatingZoneParamsSchema,
  zoneIdParamsSchema,
  venueObjectSchema,
  venueObjectParamsSchema,
  objectIdParamsSchema,
  accessibleRouteSchema,
  accessibleRouteParamsSchema,
  routeIdParamsSchema,
} from '../validators/venueLayoutValidator.js';
import { tableParamsSchema } from '../validators/tableValidator.js';

const router = Router({ mergeParams: true });

router.get('/', validate(weddingIdParamSchema), getVenueLayout);
router.put('/', validate(venueLayoutSchema), upsertVenueLayout);

router.get('/zones', validate(weddingIdParamSchema), getSeatingZones);
router.post('/zones', validate(seatingZoneSchema), createSeatingZone);
router.patch('/zones/:zoneId', validate(seatingZoneParamsSchema), updateSeatingZone);
router.delete('/zones/:zoneId', validate(zoneIdParamsSchema), deleteSeatingZone);

router.get('/objects', validate(weddingIdParamSchema), getVenueObjects);
router.post('/objects', validate(venueObjectSchema), createVenueObject);
router.patch('/objects/:objectId', validate(venueObjectParamsSchema), updateVenueObject);
router.delete('/objects/:objectId', validate(objectIdParamsSchema), deleteVenueObject);

router.get('/accessible-routes', validate(weddingIdParamSchema), getAccessibleRoutes);
router.post('/accessible-routes', validate(accessibleRouteSchema), createAccessibleRoute);
router.patch('/accessible-routes/:routeId', validate(accessibleRouteParamsSchema), updateAccessibleRoute);
router.delete('/accessible-routes/:routeId', validate(routeIdParamsSchema), deleteAccessibleRoute);

router.get('/validation', validate(weddingIdParamSchema), getLayoutValidation);

router.patch('/tables/:tableId/layout', validate(tablePlacementSchema), placeTableLayout);
router.delete('/tables/:tableId/layout', validate(tableParamsSchema), removeTableLayout);

export default router;
