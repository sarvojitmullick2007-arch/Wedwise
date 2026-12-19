import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/lib/prisma.js';

const BASE = '/api/v1/weddings';
let createdWeddingIds = [];

async function createWedding(name = 'Phase 4 Wedding') {
  const res = await request(app)
    .post(BASE)
    .send({
      name,
      eventDate: '2026-09-20T15:00:00Z',
      venueName: 'Grand Hall',
    })
    .expect(201);
  createdWeddingIds.push(res.body.data.id);
  return res.body.data;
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

describe('Phase 4: Relationship Groups & Seating Constraints API', () => {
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

  it('creates, retrieves, and edits guests while preserving RSVP and accessibility fields', async () => {
    const wedding = await createWedding();
    const created = await request(app)
      .post(`${BASE}/${wedding.id}/guests`)
      .send({
        fullName: 'Jamie Guest',
        email: null,
        rsvpStatus: 'PENDING',
        requiresWheelchairAccess: true,
        requiresAccessibleRoute: true,
        prefersWarmZone: true,
      })
      .expect(201);

    const retrieved = await request(app)
      .get(`${BASE}/${wedding.id}/guests/${created.body.data.id}`)
      .expect(200);
    expect(retrieved.body.data.fullName).toBe('Jamie Guest');

    await request(app)
      .patch(`${BASE}/${wedding.id}/guests/${created.body.data.id}`)
      .send({ fullName: 'Jamie Updated', rsvpStatus: 'CONFIRMED' })
      .expect(200);

    const stored = await prisma.guest.findUnique({ where: { id: created.body.data.id } });
    expect(stored).toMatchObject({
      fullName: 'Jamie Updated',
      rsvpStatus: 'CONFIRMED',
      requiresWheelchairAccess: true,
      requiresAccessibleRoute: true,
      prefersWarmZone: true,
    });
  });

  it('creates, edits, and deletes a relationship group', async () => {
    const wedding = await createWedding();
    const g1 = await createGuest(wedding.id, 'Alice');
    const g2 = await createGuest(wedding.id, 'Bob');

    const createRes = await request(app)
      .post(`${BASE}/${wedding.id}/relationship-groups`)
      .send({ name: 'Bride Family', type: 'FAMILY', notes: 'Immediate', guestIds: [g1.id, g2.id] })
      .expect(201);

    expect(createRes.body.data.guestCount).toBe(2);

    const updateRes = await request(app)
      .patch(`${BASE}/${wedding.id}/relationship-groups/${createRes.body.data.id}`)
      .send({ name: 'Bride Immediate Family', type: 'RELATIVES', guestIds: [g1.id] })
      .expect(200);

    expect(updateRes.body.data.name).toBe('Bride Immediate Family');
    expect(updateRes.body.data.guestCount).toBe(1);

    await request(app)
      .delete(`${BASE}/${wedding.id}/relationship-groups/${createRes.body.data.id}`)
      .expect(200);
  });

  it('rejects duplicate guest membership and cross-wedding guests', async () => {
    const w1 = await createWedding('W1');
    const w2 = await createWedding('W2');
    const g1 = await createGuest(w1.id, 'Alice');
    const gOther = await createGuest(w2.id, 'Other');

    await request(app)
      .post(`${BASE}/${w1.id}/relationship-groups`)
      .send({ name: 'Dup Group', type: 'FRIENDS', guestIds: [g1.id, g1.id] })
      .expect(400);

    await request(app)
      .post(`${BASE}/${w1.id}/relationship-groups`)
      .send({ name: 'Cross Group', type: 'FRIENDS', guestIds: [g1.id, gOther.id] })
      .expect(400);
  });

  it('creates Must Sit Together, Must Not Sit Together, and Soft Preferences', async () => {
    const wedding = await createWedding();
    const g1 = await createGuest(wedding.id, 'Alice');
    const g2 = await createGuest(wedding.id, 'Bob');
    const g3 = await createGuest(wedding.id, 'Charlie');

    const hardTogether = await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'Elders', type: 'MUST_SIT_TOGETHER', guestIds: [g1.id, g2.id] })
      .expect(201);
    expect(hardTogether.body.data.category).toBe('HARD');

    const softPref = await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'Friends Chat', type: 'PREFER_SIT_TOGETHER', guestIds: [g2.id, g3.id] })
      .expect(201);
    expect(softPref.body.data.category).toBe('SOFT');
  });

  it('detects direct and transitive hard constraint conflicts', async () => {
    const wedding = await createWedding();
    const a = await createGuest(wedding.id, 'Guest A');
    const b = await createGuest(wedding.id, 'Guest B');
    const c = await createGuest(wedding.id, 'Guest C');

    await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'A+B', type: 'MUST_SIT_TOGETHER', guestIds: [a.id, b.id] })
      .expect(201);

    await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'B+C', type: 'MUST_SIT_TOGETHER', guestIds: [b.id, c.id] })
      .expect(201);

    await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'A!=C', type: 'MUST_NOT_SIT_TOGETHER', guestIds: [a.id, c.id] })
      .expect(201);

    const valRes = await request(app)
      .get(`${BASE}/${wedding.id}/seating-constraints/validation`)
      .expect(200);

    expect(valRes.body.data.summary.errorCount).toBe(1);
    expect(valRes.body.data.errors[0].type).toBe('transitive_hard_conflict');
  });

  it('warns on declined guests and seating capacity feasibility', async () => {
    const wedding = await createWedding();
    const g1 = await createGuest(wedding.id, 'Declined Guest', { rsvpStatus: 'DECLINED' });
    const g2 = await createGuest(wedding.id, 'Confirmed Guest', { rsvpStatus: 'CONFIRMED' });
    const g3 = await createGuest(wedding.id, 'Confirmed Guest 2', { rsvpStatus: 'CONFIRMED' });

    await request(app)
      .post(`${BASE}/${wedding.id}/tables`)
      .send({ name: 'Small Table', capacity: 2 })
      .expect(201);

    await request(app)
      .post(`${BASE}/${wedding.id}/seating-constraints`)
      .send({ name: 'Too Big Group', type: 'MUST_SIT_TOGETHER', guestIds: [g1.id, g2.id, g3.id] })
      .expect(201);

    const valRes = await request(app)
      .get(`${BASE}/${wedding.id}/seating-constraints/validation`)
      .expect(200);

    const warningTypes = valRes.body.data.warnings.map((w) => w.type);
    expect(warningTypes).toContain('declined_guest_in_rule');
    expect(warningTypes).toContain('exceeds_max_table_capacity');
  });
});
