import { describe, expect, it } from 'vitest';
import { chunkAt, chunkKey, chunkSeed, streamLocalWeight, streamedMountainCenters, streamedRiverPoints, wantedChunks } from '../../src/world/chunk-geography';
import { connectCityDistrict, createCityPlan } from '../../src/builders/city/city-plan';

describe('streamed world geography', () => {
  it('uses half-open coordinates on both sides of the origin', () => {
    expect(chunkAt(-160, 159.9, 320)).toEqual({ x: 0, z: 0 });
    expect(chunkAt(-160.01, 160, 320)).toEqual({ x: -1, z: 1 });
    expect(chunkAt(480, -480.01, 320)).toEqual({ x: 2, z: -2 });
  });

  it('limits the wanted window and never depends on generation order', () => {
    const a = wantedChunks(0, 0, 320, 1);
    expect(a[0]).toEqual({ x: 0, z: 0 });
    expect(new Set(a.map(chunkKey)).size).toBe(9);
    const b = wantedChunks(320, 0, 320, 1);
    expect(b.filter((point) => a.some((other) => chunkKey(point) === chunkKey(other)))).toHaveLength(6);
    expect(wantedChunks(0, 0, 320, 0)).toHaveLength(1);
    expect(wantedChunks(0, 0, 320, 2)).toHaveLength(25);
    expect(chunkSeed(42, { x: -1, z: 2 })).toBe(chunkSeed(42, { x: -1, z: 2 }));
    expect(chunkSeed(42, { x: -1, z: 2 })).not.toBe(chunkSeed(42, { x: 1, z: 2 }));
  });

  it('uses identical river samples through the shared seam and halo', () => {
    const size = 320;
    const a = streamedRiverPoints(size, { worldSeed: 42, originX: -size, originZ: 0 }, 0, 1, 18);
    const b = streamedRiverPoints(size, { worldSeed: 42, originX: 0, originZ: 0 }, 0, 1, 18);
    const byX = new Map(b.map((p) => [p.x, p.z]));
    const overlap = a.filter((p) => byX.has(p.x - size));
    expect(overlap.length).toBeGreaterThan(5);
    for (const p of overlap) expect(p.z).toBe(byX.get(p.x - size));
    expect(streamLocalWeight(size / 2, 0, size)).toBe(0);
    expect(streamLocalWeight(-size / 2 + size / 128, 0, size)).toBe(0);
    expect(streamLocalWeight(0, 0, size)).toBe(1);
  });

  it('shares mountain features by owner even when tiles generate independently', () => {
    const width = 320;
    const a = streamedMountainCenters(width, { worldSeed: 42, originX: 0, originZ: 0 }, 3, 24);
    const b = streamedMountainCenters(width, { worldSeed: 42, originX: width, originZ: 0 }, 3, 24);
    expect(a.local).toHaveLength(3);
    for (const mountain of a.local) {
      const match = b.halo.find((p) => Math.abs(p.x + width - mountain.x) < 1e-9 && p.z === mountain.z);
      expect(match?.radius).toBe(mountain.radius);
      expect(match?.strength).toBe(mountain.strength);
    }
  });

  it('aligns district roads independently of district seeds', () => {
    const width = 576;
    const plan = (seed: number) => connectCityDistrict(createCityPlan({
      seed, footprint: 400, roadComplexity: 3, buildingDensity: 0.65,
    }), width);
    const a = plan(42);
    const b = plan(23);
    const east = a.roads.find((r) => r.id === 'district-port-x-1')!;
    const west = b.roads.find((r) => r.id === 'district-port-x--1')!;
    expect(east.points.at(-1)!.x).toBe(west.points.at(-1)!.x + width);
    expect(east.points.at(-1)!.z).toBe(west.points.at(-1)!.z);
    expect(east.width).toBe(west.width);
    expect(east.points.at(-2)!.z).toBe(east.points.at(-1)!.z);
    expect(west.points.at(-2)!.z).toBe(west.points.at(-1)!.z);
  });
});
