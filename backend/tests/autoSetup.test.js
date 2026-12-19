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
    expect(layoutRes.body.data.tables.every((table) =>
      table.positionX !== null
      && table.positionY !== null
      && layoutRes.body.data.zones.some((zone) => zone.name === table.zone)
    )).toBe(true);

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

  it('Test A & B: fixes "warm" table zone and "Zone 3" overflow via analyze -> generate -> apply -> validation', async () => {
    const wedding = await createWedding('Zone Fallback Wedding');
    await request(app)
      .put(`${BASE}/${wedding.id}/venue-layout`)
      .send({ name: 'Hall', width: 80, height: 60, unit: 'ft', gridSize: 1 })
      .expect(200);

    // Main Seating Area covers right side; Zone 3 is too small for a 12-seat Imperial Table
    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/zones`)
      .send({ name: 'Main Seating Area', type: 'STANDARD', x: 10, y: 0, width: 70, height: 60, color: '#4F46E5' })
      .expect(201);
    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/zones`)
      .send({ name: 'Zone 3', type: 'STANDARD', x: 2, y: 2, width: 6, height: 6, color: '#3B82F6' })
      .expect(201);

    const tWarm = await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Imperial Table – 12 Seats 1', capacity: 12, zone: 'warm' })
      .expect(201);
    const tZone3 = await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Imperial Table – 12 Seats 2', capacity: 12, zone: 'Zone 3' })
      .expect(201);

    await createGuest(wedding.id, 'Warm Guest', { prefersWarmZone: true });

    await request(app).post(`${BASE}/${wedding.id}/auto-setup/analyze`).send({}).expect(200);
    const genRes = await request(app).post(`${BASE}/${wedding.id}/auto-setup/generate`).send({}).expect(200);
    await request(app).post(`${BASE}/${wedding.id}/auto-setup/apply`).send({ draft: genRes.body.data.draft }).expect(200);

    const valRes = await request(app).get(`${BASE}/${wedding.id}/venue-layout/validation`).expect(200);
    expect(valRes.body.data.errors).toEqual([]);
    expect(valRes.body.data.warnings).toEqual([]);

    const updatedWarm = await prisma.table.findUnique({ where: { id: tWarm.body.data.id } });
    const updatedZone3 = await prisma.table.findUnique({ where: { id: tZone3.body.data.id } });
    expect(updatedWarm.zone).toBe('Main Seating Area');
    expect(updatedZone3.zone).toBe('Main Seating Area');
  });

  it('updates all existing tables into free physical zones and preserves guest assignments', async () => {
    const wedding = await createWedding('Fallback Zone Layout Wedding');
    await request(app)
      .put(`${BASE}/${wedding.id}/venue-layout`)
      .send({ name: 'Main Floor', width: 80, height: 30, unit: 'ft', gridSize: 1 })
      .expect(200);

    const zones = [
      { name: 'Zone 1', type: 'STANDARD', x: 2, y: 1, width: 4, height: 3 },
      { name: 'Zone 2', type: 'STANDARD', x: 34, y: 2, width: 4, height: 4 },
      { name: 'Zone 3', type: 'STANDARD', x: 16, y: 9, width: 6, height: 5 },
      { name: 'Zone 4', type: 'STANDARD', x: 24, y: 6, width: 13, height: 19 },
      { name: 'Zone 5', type: 'STANDARD', x: 9, y: 22, width: 14, height: 5 },
    ];
    for (const zone of zones) {
      await request(app)
        .post(`${BASE}/${wedding.id}/venue-layout/zones`)
        .send({ ...zone, color: '#3B82F6' })
        .expect(201);
    }

    await request(app)
      .post(`${BASE}/${wedding.id}/venue-layout/objects`)
      .send({
        type: 'STAGE',
        label: 'Stage',
        x: 43,
        y: 18.5,
        width: 3.5,
        height: 6,
        blocksSeating: true,
        blocksRoute: true,
      })
      .expect(201);

    const tables = [
      ['Imperial Table – 12 Seats 1', 12, 'warm'],
      ['Imperial Table – 12 Seats 2', 12, 'Zone 3'],
      ['Oval Table – 10 Seats 1', 10, null],
      ['Oval Table – 10 Seats 2', 10, null],
      ['Oval Table – 10 Seats 3', 10, null],
      ['Rectangular Table – 8 Seats 1', 8, null],
      ['Round Table – 10 Seats 1', 10, null],
      ['Round Table – 10 Seats 2', 10, null],
      ['Round Table – 8 Seats 1', 8, null],
      ['vip', 6, ''],
    ];
    const createdTables = [];
    for (const [name, capacity, zone] of tables) {
      const response = await request(app)
        .post(`${BASE}/${wedding.id}/tables`)
        .send({ name, capacity, zone })
        .expect(201);
      createdTables.push(response.body.data);
    }

    const guest = await createGuest(wedding.id, 'Accessible Warm Guest', {
      requiresWheelchairAccess: true,
      prefersWarmZone: true,
    });
    await prisma.seatingAssignment.create({
      data: { guestId: guest.id, tableId: createdTables[0].id },
    });

    const analysis = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/analyze`)
      .send({})
      .expect(200);
    expect(analysis.body.data.existingTables).toHaveLength(tables.length);

    const generated = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);
    expect(generated.body.data.draft.tablesToUpdate.map((table) => table.id))
      .toEqual(expect.arrayContaining(createdTables.map((table) => table.id)));

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: generated.body.data.draft })
      .expect(200);

    const regenerated = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);
    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: regenerated.body.data.draft })
      .expect(200);

    const layout = await request(app)
      .get(`${BASE}/${wedding.id}/venue-layout`)
      .expect(200);
    const validation = await request(app)
      .get(`${BASE}/${wedding.id}/venue-layout/validation`)
      .expect(200);
    const zoneWarningTypes = validation.body.data.warnings
      .filter((warning) => ['unmapped_zone', 'table_outside_zone', 'zone_overlap'].includes(warning.type))
      .map((warning) => warning.type);

    expect(layout.body.data.zones.map((zone) => zone.name)).toEqual(expect.arrayContaining(zones.map((zone) => zone.name)));
    expect(validation.body.data.errors).toEqual([]);
    expect(zoneWarningTypes).toEqual([]);
    expect(layout.body.data.tables.every((table) =>
      table.positionX !== null
      && table.positionY !== null
      && layout.body.data.zones.some((zone) => zone.name === table.zone)
    )).toBe(true);
    expect(await prisma.seatingAssignment.findUnique({ where: { guestId: guest.id } }))
      .toMatchObject({ tableId: createdTables[0].id });
    expect(await prisma.guest.findUnique({ where: { id: guest.id } }))
      .toMatchObject({ prefersWarmZone: true, requiresWheelchairAccess: true });
  });

  it('rolls back an invalid draft instead of persisting an invalid layout', async () => {
    const wedding = await createWedding('Invalid Apply Rollback Wedding');
    await request(app)
      .put(`${BASE}/${wedding.id}/venue-layout`)
      .send({ name: 'Hall', width: 40, height: 30, unit: 'ft', gridSize: 1 })
      .expect(200);
    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Rollback Table', capacity: 8 })
      .expect(201);

    const generated = await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/generate`)
      .send({})
      .expect(200);
    generated.body.data.draft.tablesToUpdate[0].positionX = 1000;

    await request(app)
      .post(`${BASE}/${wedding.id}/auto-setup/apply`)
      .send({ draft: generated.body.data.draft })
      .expect(400);

    const table = await prisma.table.findFirst({ where: { weddingId: wedding.id } });
    const [zones, objects] = await Promise.all([
      prisma.seatingZone.count({ where: { layout: { weddingId: wedding.id } } }),
      prisma.venueObject.count({ where: { layout: { weddingId: wedding.id } } }),
    ]);
    expect(table.positionX).toBeNull();
    expect(table.positionY).toBeNull();
    expect(zones).toBe(0);
    expect(objects).toBe(0);
  });
});
