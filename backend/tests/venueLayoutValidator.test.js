import { describe, it, expect } from 'vitest';
import { venueLayoutSchema } from '../src/validators/venueLayoutValidator.js';

describe('Venue Layout Validator Test', () => {
  it('should import venueLayoutSchema', () => {
    expect(venueLayoutSchema).toBeDefined();
  });
});