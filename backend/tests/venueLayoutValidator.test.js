import { describe, it, expect } from 'vitest';
import app from '../src/app.js';
import {
  venueLayoutSchema,
  tablePlacementSchema,
  seatingZoneSchema,
  venueObjectSchema,
  accessibleRouteSchema,
} from '../src/validators/venueLayoutValidator.js';

const validWeddingId = 'clx0000000000000000000001';
const validTableId = 'clx0000000000000000000002';

describe('Venue Layout Validator', () => {
  it('should import app and venueLayoutSchema without syntax or bundler errors', () => {
    expect(app).toBeDefined();
    expect(venueLayoutSchema).toBeDefined();
  });

  it('should accept DECORATIVE_PLANT and all 9 venue object types', () => {
    const types = [
      'STAGE',
      'DANCE_FLOOR',
      'ENTRANCE',
      'BUFFET',
      'BAR',
      'RESTROOM',
      'PILLAR',
      'DECORATIVE_PLANT',
      'CUSTOM',
    ];

    for (const type of types) {
      const result = venueObjectSchema.safeParse({
        params: { weddingId: validWeddingId },
        body: {
          type,
          label: `${type} item`,
          x: 10,
          y: 10,
          width: 4,
          height: 4,
        },
      });
      expect(result.success).toBe(true);
    }
  });

  it('should validate accessibleRouteSchema pointsJson as array of >= 2 points', () => {
    const valid = accessibleRouteSchema.safeParse({
      params: { weddingId: validWeddingId },
      body: {
        name: 'Main Aisle',
        pointsJson: JSON.stringify([{ x: 0, y: 0 }, { x: 10, y: 10 }]),
        width: 4,
      },
    });
    expect(valid.success).toBe(true);

    const tooFewPoints = accessibleRouteSchema.safeParse({
      params: { weddingId: validWeddingId },
      body: {
        name: 'Main Aisle',
        pointsJson: JSON.stringify([{ x: 0, y: 0 }]),
        width: 4,
      },
    });
    expect(tooFewPoints.success).toBe(false);

    const invalidJson = accessibleRouteSchema.safeParse({
      params: { weddingId: validWeddingId },
      body: {
        name: 'Main Aisle',
        pointsJson: 'not-json',
        width: 4,
      },
    });
    expect(invalidJson.success).toBe(false);
  });

  it('should validate tablePlacementSchema and seatingZoneSchema', () => {
    const tableOk = tablePlacementSchema.safeParse({
      params: { weddingId: validWeddingId, tableId: validTableId },
      body: {
        positionX: 10,
        positionY: 12,
        rotation: 45,
        shape: 'rectangle',
        footprintWidth: 8,
        footprintHeight: 4,
      },
    });
    expect(tableOk.success).toBe(true);

    const zoneOk = seatingZoneSchema.safeParse({
      params: { weddingId: validWeddingId },
      body: {
        name: 'VIP Zone',
        type: 'WARM',
        x: 5,
        y: 5,
        width: 20,
        height: 15,
        color: '#F59E0B',
      },
    });
    expect(zoneOk.success).toBe(true);
  });
});
