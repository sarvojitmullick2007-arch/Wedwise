import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/lib/prisma.js';

const BASE = '/api/v1/weddings';

let createdWeddingIds = [];
let createdTableIds = [];

async function createWedding(overrides = {}) {
  const res = await request(app)
    .post(BASE)
    .send({
      name: 'Smith Wedding',
      eventDate: '2026-08-15T15:00:00Z',
      venueName: 'Grand Ballroom',
      venueLocation: 'New York, NY',
      ...overrides,
    })
    .expect(201);
  createdWeddingIds.push(res.body.data.id);
  return res.body.data;
}

async function createTable(weddingId, overrides = {}) {
  const res = await request(app)
    .post(`${BASE}/${weddingId}/tables`)
    .send({
      name: 'Table 1',
      capacity: 10,
      ...overrides,
    })
    .expect(201);
  createdTableIds.push(res.body.data.id);
  return res.body.data;
}

async function cleanup() {
  for (const tableId of createdTableIds) {
    try {
      await prisma.table.delete({ where: { id: tableId } });
    } catch { void 0; }
  }
  createdTableIds = [];
  for (const weddingId of createdWeddingIds) {
    try {
      await prisma.wedding.delete({ where: { id: weddingId } });
    } catch { void 0; }
  }
  createdWeddingIds = [];
}

describe('Venue Layout API', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await cleanup();
  });

  afterEach(async () => {
    await cleanup();
  });

  describe('POST /:weddingId/venue-layout (create)', () => {
    it('should create a venue layout', async () => {
      const wedding = await createWedding();
      const res = await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({
          name: 'Main Floor',
          width: 40,
          height: 30,
          unit: 'ft',
          gridSize: 1,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Main Floor');
      expect(res.body.data.width).toBe(40);
      expect(res.body.data.height).toBe(30);
      expect(res.body.data.unit).toBe('ft');
      expect(res.body.data.gridSize).toBe(1);
      expect(res.body.data.weddingId).toBe(wedding.id);
      expect(res.body.data.tables).toEqual([]);
    });

    it('should return 404 when wedding does not exist', async () => {
      const res = await request(app)
        .put(`${BASE}/clx000000000000000000000000/venue-layout`)
        .send({
          name: 'Main Floor',
          width: 40,
          height: 30,
          unit: 'ft',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 for invalid width/height', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({
          name: 'Main Floor',
          width: -5,
          height: 30,
          unit: 'ft',
        })
        .expect(400);

      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({
          name: 'Main Floor',
          width: 40,
          height: 0,
          unit: 'ft',
        })
        .expect(400);
    });

    it('should return 400 for invalid unit', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({
          name: 'Main Floor',
          width: 40,
          height: 30,
          unit: 'yards',
        })
        .expect(400);
    });
  });

  describe('GET /:weddingId/venue-layout (retrieve)', () => {
    it('should return tables when no layout exists', async () => {
      const wedding = await createWedding();
      await createTable(wedding.id, { name: 'Head Table' });

      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeNull();
    });

    it('should return layout with zones, objects, routes, and tables', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Main Floor');
      expect(res.body.data.zones).toEqual([]);
      expect(res.body.data.objects).toEqual([]);
      expect(res.body.data.routes).toEqual([]);
      expect(res.body.data.tables).toEqual([]);
    });
  });

  describe('PUT /:weddingId/venue-layout (update)', () => {
    it('should update an existing venue layout', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const res = await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Reception Floor', width: 50, height: 40, unit: 'm', gridSize: 2 })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Reception Floor');
      expect(res.body.data.width).toBe(50);
      expect(res.body.data.height).toBe(40);
      expect(res.body.data.unit).toBe('m');
      expect(res.body.data.gridSize).toBe(2);
    });
  });

  describe('GET /:weddingId/venue-layout/zones', () => {
    it('should return empty zones when no layout exists', async () => {
      const wedding = await createWedding();
      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/zones`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });

    it('should create and retrieve seating zones', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({
          name: 'Dance Floor',
          type: 'INDOOR',
          x: 5,
          y: 5,
          width: 10,
          height: 10,
          color: '#FF5733',
        })
        .expect(201);

      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.name).toBe('Dance Floor');
      expect(createRes.body.data.type).toBe('INDOOR');
      expect(createRes.body.data.x).toBe(5);
      expect(createRes.body.data.y).toBe(5);
      expect(createRes.body.data.width).toBe(10);
      expect(createRes.body.data.height).toBe(10);

      const getRes = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/zones`)
        .expect(200);

      expect(getRes.body.data).toHaveLength(1);
      expect(getRes.body.data[0].name).toBe('Dance Floor');
    });

    it('should return 404 when zone layout does not exist', async () => {
      const wedding = await createWedding();
      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({
          name: 'Dance Floor',
          type: 'INDOOR',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
        })
        .expect(404);
    });

    it('should return 400 when zone is out of bounds', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({
          name: 'Out of Bounds',
          type: 'INDOOR',
          x: 35,
          y: 25,
          width: 10,
          height: 10,
        })
        .expect(400);
    });

    it('should return 409 for duplicate zone name', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({ name: 'Dance Floor', type: 'INDOOR', x: 0, y: 0, width: 10, height: 10, color: '#4F46E5' })
        .expect(201);

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({ name: 'Dance Floor', type: 'INDOOR', x: 0, y: 0, width: 10, height: 10, color: '#4F46E5' })
        .expect(409);
    });

    it('should update a seating zone', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({ name: 'Dance Floor', type: 'INDOOR', x: 0, y: 0, width: 10, height: 10, color: '#4F46E5' })
        .expect(201);

      const zoneId = createRes.body.data.id;
      const res = await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/zones/${zoneId}`)
        .send({ name: 'Main Dance Floor', width: 15, height: 15 })
        .expect(200);

      expect(res.body.data.name).toBe('Main Dance Floor');
      expect(res.body.data.width).toBe(15);
      expect(res.body.data.height).toBe(15);
    });

    it('should delete a seating zone', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({ name: 'Dance Floor', type: 'INDOOR', x: 0, y: 0, width: 10, height: 10, color: '#4F46E5' })
        .expect(201);

      const zoneId = createRes.body.data.id;
      const res = await request(app)
        .delete(`${BASE}/${wedding.id}/venue-layout/zones/${zoneId}`)
        .expect(200);

      expect(res.body.success).toBe(true);

      const getRes = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/zones`)
        .expect(200);
      expect(getRes.body.data).toEqual([]);
    });

    it('should return 404 when updating nonexistent zone', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/zones/clx000000000000000000000000`)
        .send({ name: 'New Name' })
        .expect(404);
    });
  });

  describe('GET /:weddingId/venue-layout/objects', () => {
    it('should return empty objects when no layout exists', async () => {
      const wedding = await createWedding();
      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/objects`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });

    it('should create and retrieve venue objects', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/objects`)
        .send({
          type: 'STAGE',
          label: 'Main Stage',
          x: 0,
          y: 0,
          width: 20,
          height: 10,
          rotation: 0,
          shape: 'rectangle',
          blocksSeating: true,
          blocksRoute: false,
        })
        .expect(201);

      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.type).toBe('STAGE');
      expect(createRes.body.data.label).toBe('Main Stage');

      const getRes = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/objects`)
        .expect(200);

      expect(getRes.body.data).toHaveLength(1);
      expect(getRes.body.data[0].label).toBe('Main Stage');
    });

    it('should return 400 when object is out of bounds', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/objects`)
        .send({
          type: 'PILLAR',
          label: 'Big Pillar',
          x: 30,
          y: 20,
          width: 20,
          height: 20,
        })
        .expect(400);
    });

    it('should update and delete a venue object', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/objects`)
        .send({
          type: 'BAR',
          label: 'Bar',
          x: 5,
          y: 5,
          width: 10,
          height: 5,
        })
        .expect(201);

      const objectId = createRes.body.data.id;

      const updateRes = await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/objects/${objectId}`)
        .send({ label: 'Main Bar', width: 12 })
        .expect(200);

      expect(updateRes.body.data.label).toBe('Main Bar');
      expect(updateRes.body.data.width).toBe(12);

      await request(app)
        .delete(`${BASE}/${wedding.id}/venue-layout/objects/${objectId}`)
        .expect(200);

      const getRes = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/objects`)
        .expect(200);
      expect(getRes.body.data).toEqual([]);
    });

    it('should return 404 for nonexistent object', async () => {
      const wedding = await createWedding();
      await request(app)
        .delete(`${BASE}/${wedding.id}/venue-layout/objects/clx000000000000000000000000`)
        .expect(404);
    });
  });

  describe('GET /:weddingId/venue-layout/accessible-routes', () => {
    it('should return empty routes when no layout exists', async () => {
      const wedding = await createWedding();
      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });

    it('should create and retrieve accessible routes', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const pointsJson = JSON.stringify([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 0 },
      ]);

      const createRes = await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .send({
          name: 'Entrance to Stage',
          pointsJson,
          width: 5,
        })
        .expect(201);

      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.name).toBe('Entrance to Stage');
      expect(createRes.body.data.width).toBe(5);

      const getRes = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .expect(200);

      expect(getRes.body.data).toHaveLength(1);
      expect(JSON.parse(getRes.body.data[0].pointsJson)).toHaveLength(3);
    });

    it('should return 400 for invalid points format', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .send({
          name: 'Bad Route',
          pointsJson: 'not-json',
          width: 5,
        })
        .expect(400);
    });

    it('should return 400 for route with fewer than 2 points', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .send({
          name: 'Single Point',
          pointsJson: JSON.stringify([{ x: 0, y: 0 }]),
          width: 5,
        })
        .expect(400);
    });

    it('should return 400 for route points out of bounds', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/accessible-routes`)
        .send({
          name: 'Out of Bounds',
          pointsJson: JSON.stringify([{ x: 0, y: 0 }, { x: 50, y: 50 }]),
          width: 5,
        })
        .expect(400);
    });
  });

  describe('PATCH /:weddingId/tables/:tableId/layout (place table)', () => {
    it('should place a table in the layout', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const table = await createTable(wedding.id, { name: 'Round Table' });

      const res = await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${table.id}/layout`)
        .send({
          positionX: 10,
          positionY: 15,
          rotation: 0,
          shape: 'round',
          footprintWidth: 5,
          footprintHeight: 5,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.positionX).toBe(10);
      expect(res.body.data.positionY).toBe(15);
      expect(res.body.data.shape).toBe('round');
    });

    it('should remove a table from layout', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const table = await createTable(wedding.id, { name: 'Round Table' });

      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${table.id}/layout`)
        .send({
          positionX: 10,
          positionY: 15,
          rotation: 0,
          shape: 'round',
          footprintWidth: 5,
          footprintHeight: 5,
        })
        .expect(200);

      const res = await request(app)
        .delete(`${BASE}/${wedding.id}/venue-layout/tables/${table.id}/layout`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.positionX).toBeNull();
      expect(res.body.data.positionY).toBeNull();
    });

    it('should allow a round table touching venue boundaries (centre-based)', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const table = await createTable(wedding.id, { name: 'Round Table' });

      const res = await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${table.id}/layout`)
        .send({
          positionX: 35,
          positionY: 25,
          rotation: 0,
          shape: 'round',
          footprintWidth: 10,
          footprintHeight: 10,
        })
        .expect(200);

      expect(res.body.data.positionX).toBe(35);
      expect(res.body.data.positionY).toBe(25);
    });

    it('should validate round, rectangular, and rotated rectangular table boundaries consistently', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const roundTable = await createTable(wedding.id, { name: 'Round 1' });
      const rectTable = await createTable(wedding.id, { name: 'Rect 1' });

      // Round table fully inside
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${roundTable.id}/layout`)
        .send({ positionX: 20, positionY: 15, rotation: 0, shape: 'round', footprintWidth: 10, footprintHeight: 10 })
        .expect(200);

      // Round table outside venue (center 36 + radius 5 = 41 > 40)
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${roundTable.id}/layout`)
        .send({ positionX: 36, positionY: 15, rotation: 0, shape: 'round', footprintWidth: 10, footprintHeight: 10 })
        .expect(400);

      // Rectangular table inside venue (center 20,15 with 10x4 -> [15..25, 13..17])
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${rectTable.id}/layout`)
        .send({ positionX: 20, positionY: 15, rotation: 0, shape: 'rectangle', footprintWidth: 10, footprintHeight: 4 })
        .expect(200);

      // Rectangular table outside venue (center 36 + halfWidth 5 = 41 > 40)
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${rectTable.id}/layout`)
        .send({ positionX: 36, positionY: 15, rotation: 0, shape: 'rectangle', footprintWidth: 10, footprintHeight: 4 })
        .expect(400);

      // Rotated rectangular table: 10x4 at (38, 15) rotated 90deg has halfWidth=2 (36..40 <= 40), fits!
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${rectTable.id}/layout`)
        .send({ positionX: 38, positionY: 15, rotation: 90, shape: 'rectangle', footprintWidth: 10, footprintHeight: 4 })
        .expect(200);

      // Rotated rectangular table: 10x4 at (38, 15) rotated 45deg has halfWidth ~4.95 (38+4.95 > 40), rejected!
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/${rectTable.id}/layout`)
        .send({ positionX: 38, positionY: 15, rotation: 45, shape: 'rectangle', footprintWidth: 10, footprintHeight: 4 })
        .expect(400);
    });

    it('should return 404 for nonexistent table', async () => {
      const wedding = await createWedding();
      await request(app)
        .patch(`${BASE}/${wedding.id}/venue-layout/tables/clx000000000000000000000001/layout`)
        .send({
          positionX: 10,
          positionY: 15,
          shape: 'round',
          footprintWidth: 5,
          footprintHeight: 5,
        })
        .expect(404);
    });

    it('should return 404 when wedding does not exist', async () => {
      await request(app)
        .patch(`${BASE}/clx000000000000000000000002/venue-layout/tables/clx000000000000000000000003/layout`)
        .send({
          positionX: 10,
          positionY: 15,
          shape: 'round',
          footprintWidth: 5,
          footprintHeight: 5,
        })
        .expect(404);
    });
  });

  describe('GET /:weddingId/venue-layout/validation', () => {
    it('should return validation result for a layout', async () => {
      const wedding = await createWedding();
      await request(app)
        .put(`${BASE}/${wedding.id}/venue-layout`)
        .send({ name: 'Main Floor', width: 40, height: 30, unit: 'ft' });

      const res = await request(app)
        .get(`${BASE}/${wedding.id}/venue-layout/validation`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });

  describe('Cross-wedding data access', () => {
    it('should not allow accessing another wedding\'s zones', async () => {
      const wedding1 = await createWedding();
      const wedding2 = await createWedding();

      await request(app)
        .put(`${BASE}/${wedding1.id}/venue-layout`)
        .send({ name: 'Floor 1', width: 40, height: 30, unit: 'ft' });

      const zoneRes = await request(app)
        .post(`${BASE}/${wedding1.id}/venue-layout/zones`)
        .send({ name: 'Zone A', type: 'INDOOR', x: 0, y: 0, width: 10, height: 10, color: '#4F46E5' })
        .expect(201);

      const zoneId = zoneRes.body.data.id;

      const res = await request(app)
        .patch(`${BASE}/${wedding2.id}/venue-layout/zones/${zoneId}`)
        .send({ name: 'Hacked' })
        .expect(404);

      expect(res.body.success).toBe(false);
    });

    it('should not allow accessing another wedding\'s tables', async () => {
      const wedding1 = await createWedding();
      const wedding2 = await createWedding();

      const table = await createTable(wedding1.id, { name: 'Table 1' });

      await request(app)
        .patch(`${BASE}/${wedding2.id}/venue-layout/tables/${table.id}/layout`)
        .send({
          positionX: 10,
          positionY: 10,
          shape: 'round',
          footprintWidth: 5,
          footprintHeight: 5,
        })
        .expect(404);
    });

    it('should not allow accessing another wedding\'s objects', async () => {
      const wedding1 = await createWedding();
      const wedding2 = await createWedding();

      await request(app)
        .put(`${BASE}/${wedding1.id}/venue-layout`)
        .send({ name: 'Floor 1', width: 40, height: 30, unit: 'ft' });

      const objRes = await request(app)
        .post(`${BASE}/${wedding1.id}/venue-layout/objects`)
        .send({ type: 'BAR', label: 'Bar', x: 0, y: 0, width: 10, height: 5 })
        .expect(201);

      const objectId = objRes.body.data.id;

      await request(app)
        .delete(`${BASE}/${wedding2.id}/venue-layout/objects/${objectId}`)
        .expect(404);
    });

    it('should not allow accessing another wedding\'s routes', async () => {
      const wedding1 = await createWedding();
      const wedding2 = await createWedding();

      await request(app)
        .put(`${BASE}/${wedding1.id}/venue-layout`)
        .send({ name: 'Floor 1', width: 40, height: 30, unit: 'ft' });

      const routeRes = await request(app)
        .post(`${BASE}/${wedding1.id}/venue-layout/accessible-routes`)
        .send({
          name: 'Route A',
          pointsJson: JSON.stringify([{ x: 0, y: 0 }, { x: 10, y: 10 }]),
          width: 5,
        })
        .expect(201);

      const routeId = routeRes.body.data.id;

      await request(app)
        .delete(`${BASE}/${wedding2.id}/venue-layout/accessible-routes/${routeId}`)
        .expect(404);
    });
  });
});
