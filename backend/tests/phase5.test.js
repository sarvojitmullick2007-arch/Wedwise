import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/lib/prisma.js';

const BASE = '/api/v1/weddings';
let createdWeddingIds = [];

async function createWedding(name = 'Phase 5 Wedding') {
  const res = await request(app)
    .post(BASE)
    .send({ name, eventDate: '2026-10-10T15:00:00Z', venueName: 'Ballroom' })
    .expect(201);
  createdWeddingIds.push(res.body.data.id);
  return res.body.data;
}

async function setupVenueWithTable(weddingId, tableName = 'Table 1', capacity = 4, zone = null) {
  await request(app)
    .put(`${BASE}/${weddingId}/venue-layout`)
    .send({ name: 'Main Hall', width: 100, height: 70, unit: 'ft', gridSize: 1 })
    .expect(200);

  if (zone) {
    await request(app)
      .post(`${BASE}/${weddingId}/venue-layout/zones`)
      .send({ name: zone.name, type: zone.type, x: 0, y: 0, width: 50, height: 50, color: '#10B981' })
      .expect(201);
  }

  const tRes = await request(app)
    .post(`${BASE}/${weddingId}/tables`)
    .send({ name: tableName, capacity, zone: zone?.name || null })
    .expect(201);

  await request(app)
    .patch(`${BASE}/${weddingId}/venue-layout/tables/${tRes.body.data.id}/layout`)
    .send({ positionX: 20, positionY: 20, rotation: 0, shape: 'round', footprintWidth: 6, footprintHeight: 6 })
    .expect(200);

  return tRes.body.data;
}

async function createGuest(weddingId, fullName, extra = {}) {
  const res = await request(app)
    .post(`${BASE}/${weddingId}/guests`)
    .send({ fullName, ...extra })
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

describe('Phase 5: Seating Optimization API (OR-Tools)', () => {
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

  it('runs OR-Tools optimization, persists preview without touching SeatingAssignment, and applies safely', async () => {
    const wedding = await createWedding();
    const t1 = await setupVenueWithTable(wedding.id, 'Table 1', 4);
    const gConfirmed = await createGuest(wedding.id, 'Alice', { rsvpStatus: 'CONFIRMED' });
    const gPending = await createGuest(wedding.id, 'Bob', { rsvpStatus: 'PENDING' });
    const gDeclined = await createGuest(wedding.id, 'Charlie', { rsvpStatus: 'DECLINED' });

    // Pre-existing assignment for pending guest (excluded by default) should be preserved on apply
    await prisma.seatingAssignment.create({ data: { guestId: gPending.id, tableId: t1.id } });

    const optRes = await request(app)
      .post(`${BASE}/${wedding.id}/seating/optimize`)
      .send({ includePending: false })
      .expect(201);

    const run = optRes.body.data;
    expect(run.status).toBe('OPTIMAL');
    expect(run.applied).toBe(false);
    expect(run.assignments).toHaveLength(1);
    expect(run.assignments[0].guestId).toBe(gConfirmed.id);
    expect(run.assignments.some((a) => a.guestId === gDeclined.id)).toBe(false);

    // Preview must NOT have created SeatingAssignment for gConfirmed yet
    const beforeApply = await prisma.seatingAssignment.findUnique({ where: { guestId: gConfirmed.id } });
    expect(beforeApply).toBeNull();

    // Retrieve run
    const getRes = await request(app)
      .get(`${BASE}/${wedding.id}/seating/optimization-runs/${run.runId}`)
      .expect(200);
    expect(getRes.body.data.runId).toBe(run.runId);

    // Apply run
    const applyRes = await request(app)
      .post(`${BASE}/${wedding.id}/seating/optimization-runs/${run.runId}/apply`)
      .send({})
      .expect(200);
    expect(applyRes.body.data.applied).toBe(true);
    expect(applyRes.body.data.assignedCount).toBe(1);

    // Confirmed guest assigned, pending guest's existing assignment preserved
    const afterConfirmed = await prisma.seatingAssignment.findUnique({ where: { guestId: gConfirmed.id } });
    const afterPending = await prisma.seatingAssignment.findUnique({ where: { guestId: gPending.id } });
    expect(afterConfirmed?.tableId).toBe(t1.id);
    expect(afterPending?.tableId).toBe(t1.id);

    // Duplicate apply prevention -> 409 Conflict
    await request(app)
      .post(`${BASE}/${wedding.id}/seating/optimization-runs/${run.runId}/apply`)
      .send({})
      .expect(409);
  });

  it('detects stale snapshot (409) when guests change after optimization', async () => {
    const wedding = await createWedding();
    await setupVenueWithTable(wedding.id, 'Table 1', 4);
    await createGuest(wedding.id, 'Alice', { rsvpStatus: 'CONFIRMED' });

    const optRes = await request(app)
      .post(`${BASE}/${wedding.id}/seating/optimize`)
      .send({ includePending: false })
      .expect(201);

    // Mutate guest list after optimization
    await createGuest(wedding.id, 'New Guest', { rsvpStatus: 'CONFIRMED' });

    await request(app)
      .post(`${BASE}/${wedding.id}/seating/optimization-runs/${optRes.body.data.runId}/apply`)
      .send({})
      .expect(409);
  });

  it('returns INFEASIBLE when capacity is insufficient and blocks cross-wedding access', async () => {
    const w1 = await createWedding('W1');
    const w2 = await createWedding('W2');
    await setupVenueWithTable(w1.id, 'Tiny Table', 1);
    await createGuest(w1.id, 'G1', { rsvpStatus: 'CONFIRMED' });
    await createGuest(w1.id, 'G2', { rsvpStatus: 'CONFIRMED' });

    const optRes = await request(app)
      .post(`${BASE}/${w1.id}/seating/optimize`)
      .send({ includePending: false })
      .expect(201);

    expect(optRes.body.data.status).toBe('INFEASIBLE');
    expect(optRes.body.data.infeasibilityReasons.length).toBeGreaterThan(0);

    // Cross-wedding access -> 404
    await request(app)
      .get(`${BASE}/${w2.id}/seating/optimization-runs/${optRes.body.data.runId}`)
      .expect(404);
  });
});
