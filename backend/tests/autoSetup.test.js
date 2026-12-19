import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/lib/prisma.js';

const BASE = '/api/v1/weddings';
let createdWeddingIds = [];

async function createWedding(name = 'AutoSetup Wedding') {
  const res = await request(app)
    .post(BASE)
    .send({ name, eventDate: '2026-11-15T15:00:00Z', venueName: 'Grand Ballroom' })
    .expect(201);
  createdWeddingIds.push(res.body.data.id);
  return res.body.data;
}

async function createGuest(weddingId, fullName, extra = {}) {
  const res = await request(app)
    .post(`${BASE}/${weddingId}/guests`)
    .send({ fullName, rsvpStatus: 'CONFIRMED', ...extra })
    .expect(201);
  return res.body.data;
}

async function cleanup() {
  for (const id of createdWeddingIds) {
    try {
      await prisma.wedding.delete({ where: { id } });
    } catch { void 0; }
  }
  createdWeddingIds = [];
}

describe('Auto Setup Coordinated Venue Layout', () => {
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

  it('regression: avoids Pillar/Stage collisions, fixes undefined "warm" zone, fits tables inside "Zone 3", and passes validator with 0 errors', async () => {
    const wedding = await createWedding('Regression Wedding');

    await request(app)
      .put(`${BASE}/${wedding.id}/venue-layout`)
      .send({ name: 'Main Hall', width: 80, height: 60, unit: 'ft', gridSize: 1 })
      .expect(200);

    // Add Pillar and Stage
    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/objects`)
      .send({
        type: 'PILLAR',
        label: 'Pillar',
        x: 10,
        y: 10,
        width: 4,
        height: 4,
        blocksSeating: true,
        blocksRoute: true,
      })
      .expect(201);

    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/objects`)
      .send({
        type: 'STAGE',
        label: 'Stage',
        x: 25,
        y: 2,
        width: 20,
        height: 10,
        blocksSeating: true,
        blocksRoute: true,
      })
      .expect(201);

    // Add Zone 3
    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/zones`)
      .send({
        name: 'Zone 3',
        type: 'STANDARD',
        x: 5,
        y: 20,
        width: 70,
        height: 35,
        color: '#3B82F6',
      })
      .expect(201);

    // Add existing tables: one with undefined "warm" zone, two in "Zone 3"
    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Round Table – 8 Seats', capacity: 8, zone: 'warm' })
      .expect(201);
    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Oval Table – 10 Seats', capacity: 10, zone: 'Zone 3' })
      .expect(201);
    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Imperial Table – 12 Seats', capacity: 12, zone: 'Zone 3' })
      .expect(201);

    await createGuest(wedding.id, 'Guest 1');

    const genRes = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: genRes.body.data.draft })
      .expect(200);

    const valRes = await request(app)
      .get(`${BASE}/${wedding.id}/venue-layout/validation`)
      .expect(200);

    expect(valRes.body.data.errors).toEqual([]);
    expect(valRes.body.data.warnings).toEqual([]);
  });

  it('satisfies accessibility requirements and creates no duplicates on repeated setup', async () => {
    const wedding = await createWedding('Accessible Wedding');
    await createGuest(wedding.id, 'Wheelchair Guest', { requiresWheelchairAccess: true });
    await createGuest(wedding.id, 'Standard Guest');

    const gen1 = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: gen1.body.data.draft })
      .expect(200);

    // Repeat setup
    const gen2 = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: gen2.body.data.draft })
      .expect(200);

    const layoutRes = await request(app)
      .get(`${BASE}/${wedding.id}/venue-layout`)
      .expect(200);

    expect(layoutRes.body.data.zones.filter((z) => z.type === 'ACCESSIBLE').length).toBe(1);
    expect(layoutRes.body.data.routes.length).toBe(1);

    const valRes = await request(app)
      .get(`${BASE}/${wedding.id}/venue-layout/validation`)
      .expect(200);
    expect(valRes.body.data.errors).toEqual([]);
  });

  it('rejects impossible room layouts safely without saving', async () => {
    const wedding = await createWedding('Tiny Room');
    await request(app)
      .put(`${BASE}/${wedding.id}/venue-layout`)
      .send({ name: 'Closet', width: 5, height: 5, unit: 'ft', gridSize: 1 })
      .expect(200);

    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Big Table', capacity: 12 })
      .expect(201);

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({ layoutWidth: 5, layoutHeight: 5 })
      .expect(400);
  });
});
