import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  venueLayoutService,
  seatingZoneService,
  venueObjectService,
  accessibleRouteService,
  tablePlacementService,
} from '../services/venueLayoutService.js';
import { validationService } from '../services/validationService.js';

export const getVenueLayout = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const layout = await venueLayoutService.getLayout(weddingId);
  res.json({ success: true, data: layout });
});

export const upsertVenueLayout = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const layout = await venueLayoutService.createOrUpdateLayout(weddingId, req.body);
  res.json({ success: true, data: layout });
});

export const getSeatingZones = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const zones = await seatingZoneService.getZones(weddingId);
  res.json({ success: true, data: zones });
});

export const createSeatingZone = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const zone = await seatingZoneService.createZone(weddingId, req.body);
  res.status(201).json({ success: true, data: zone });
});

export const updateSeatingZone = asyncHandler(async (req, res) => {
  const { weddingId, zoneId } = req.params;
  const zone = await seatingZoneService.updateZone(weddingId, zoneId, req.body);
  res.json({ success: true, data: zone });
});

export const deleteSeatingZone = asyncHandler(async (req, res) => {
  const { weddingId, zoneId } = req.params;
  const result = await seatingZoneService.deleteZone(weddingId, zoneId);
  res.json({ success: true, data: result });
});

export const getVenueObjects = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const objects = await venueObjectService.getObjects(weddingId);
  res.json({ success: true, data: objects });
});

export const createVenueObject = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const object = await venueObjectService.createObject(weddingId, req.body);
  res.status(201).json({ success: true, data: object });
});

export const updateVenueObject = asyncHandler(async (req, res) => {
  const { weddingId, objectId } = req.params;
  const object = await venueObjectService.updateObject(weddingId, objectId, req.body);
  res.json({ success: true, data: object });
});

export const deleteVenueObject = asyncHandler(async (req, res) => {
  const { weddingId, objectId } = req.params;
  const result = await venueObjectService.deleteObject(weddingId, objectId);
  res.json({ success: true, data: result });
});

export const getAccessibleRoutes = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const routes = await accessibleRouteService.getRoutes(weddingId);
  res.json({ success: true, data: routes });
});

export const createAccessibleRoute = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const route = await accessibleRouteService.createRoute(weddingId, req.body);
  res.status(201).json({ success: true, data: route });
});

export const updateAccessibleRoute = asyncHandler(async (req, res) => {
  const { weddingId, routeId } = req.params;
  const route = await accessibleRouteService.updateRoute(weddingId, routeId, req.body);
  res.json({ success: true, data: route });
});

export const deleteAccessibleRoute = asyncHandler(async (req, res) => {
  const { weddingId, routeId } = req.params;
  const result = await accessibleRouteService.deleteRoute(weddingId, routeId);
  res.json({ success: true, data: result });
});

export const placeTableLayout = asyncHandler(async (req, res) => {
  const { weddingId, tableId } = req.params;
  const table = await tablePlacementService.placeTable(weddingId, tableId, req.body);
  res.json({ success: true, data: table });
});

export const removeTableLayout = asyncHandler(async (req, res) => {
  const { weddingId, tableId } = req.params;
  const table = await tablePlacementService.removeTableFromLayout(weddingId, tableId);
  res.json({ success: true, data: table });
});

export const getLayoutValidation = asyncHandler(async (req, res) => {
  const { weddingId } = req.params;
  const result = await validationService.validateLayout(weddingId);
  res.json({ success: true, data: result });
});
