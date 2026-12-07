import { describe, expect, it } from 'vitest';
import { sampleFoundation } from '../../src/builders/house-placement/foundation';

describe('terrain-aware foundations', () => {
  it('keeps the floor level and reaches below the downhill edge on a rotated slope', () => {
    const support = sampleFoundation((x, z) => x * 0.1 + z * 0.05, 0, 0, Math.PI / 3, 12, 10);
    expect(support.slope).toBeGreaterThan(0.08);
    expect(support.slope).toBeLessThan(0.13);
    expect(support.depth).toBeGreaterThan(1);
    expect(support.datum - support.depth).toBeLessThan(-0.5);
  });

  it('retains a shallow foundation on flat ground', () => {
    const support = sampleFoundation(() => 7, 0, 0, 0, 12, 10);
    expect(support.slope).toBe(0);
    expect(support.depth).toBeCloseTo(0.17);
    expect(support.datum).toBeCloseTo(6.9);
  });
});
