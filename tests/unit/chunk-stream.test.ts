import { describe, expect, it } from 'vitest';
import { chunkAt, chunkKey, chunkNeighborhood, chunkSeed } from '../../src/world/chunk-address';
import { streamMountains, streamMountainHeight, streamRivers, RIVER_HALO } from '../../src/builders/landscape/stream-terrain';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { connectCityChunk } from '../../src/builders/city/stream-city-plan';
import { createCityPlan } from '../../src/builders/city/city-plan';

describe('streaming coordinates and shared plans', () => {
  const input = defaultLandscapeInput;
  const half = input.width / 2;
  it('uses half-open ownership, including negative positions', () => {
    expect(chunkAt(-half - 0.01, half, input.width)).toEqual({ x: -1, z: 1 });
    expect(chunkAt(-half, 0, input.width)).toEqual({ x: 0, z: 0 });
    const keys = chunkNeighborhood({ x: -2, z: 3 }, 2).map(chunkKey);
    expect(keys[0]).toBe('-2,3');
    expect(new Set(keys).size).toBe(25);
    expect(chunkSeed(23, { x: -2, z: 3 })).toBe(chunkSeed(23, { x: -2, z: 3 }));
  });
  it('evaluates the same mountain field on either side of both seams', () => {
    const a = streamMountains(input, { x: 0, z: 0 });
    const b = streamMountains(input, { x: 1, z: 0 });
    const c = streamMountains(input, { x: 0, z: 1 });
    for (let t = -half; t <= half; t += 10) {
      expect(streamMountainHeight(a, half, t)).toBeCloseTo(streamMountainHeight(b, -half, t), 10);
      expect(streamMountainHeight(a, t, half)).toBeCloseTo(streamMountainHeight(c, t, -half), 10);
    }
  });
  it('continues river centerlines and their halo across the X seam in either generation order', () => {
    const east = streamRivers(input, { x: 0, z: -3 })[0]!;
    const west = streamRivers(input, { x: -1, z: -3 })[0]!;
    for (let i = -RIVER_HALO; i <= RIVER_HALO; i++) {
      expect(west.points[west.points.length - RIVER_HALO - 1 + i]!.z).toBe(east.points[RIVER_HALO + i]!.z);
    }
  });
  it('uses identical city ports independent of district seeds', () => {
    const make = (seed: number) => connectCityChunk(createCityPlan({ seed, footprint: 400, roadComplexity: 3, buildingDensity: 0.65 }), input.width);
    const a = make(7).junctions.filter((p) => p.streamBoundary);
    const b = make(19).junctions.filter((p) => p.streamBoundary);
    expect(a).toEqual(b);
    expect(a[1]!.x - a[0]!.x).toBe(input.width);
    expect(a[1]!.z).toBe(a[0]!.z);
    expect(a[3]!.z - a[2]!.z).toBe(input.width);
    expect(a[3]!.x).toBe(a[2]!.x);
  });
});
