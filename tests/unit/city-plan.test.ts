import { describe, expect, it } from 'vitest';
import {
  allocateCityLots,
  buildingHeightForDistance,
  createCityPlan,
  findRiverCrossings,
  lotEnvelope,
  type CityPoint,
  type CityPlan,
  type RiverCorridor,
} from '../../src/builders/city/city-plan';
import {
  footprintHitsPoint,
  footprintHitsPolyline,
  footprintsOverlap,
  JUNCTION_CLEARANCE,
  pointKey,
  roadHalfWidth,
} from '../../src/builders/city/city-geometry';
import { LandscapeComposerInputSchema } from '../../src/builders/landscape/landscape.builder';
import { createDefaultWorldInput } from '../../src/world/default-world';

function riversFor(count: number): RiverCorridor[] {
  return Array.from({ length: count }, (_, i) => ({
    width: 18,
    points: Array.from({ length: 90 }, (_, j) => {
      const t = j / 89;
      return {
        x: -320 + t * 640,
        z: Math.sin(t * Math.PI * 2 + i * 1.7) * 89.6 + Math.sin(t * Math.PI * 5 + i) * 16,
      };
    }),
  }));
}

function assertConnected(plan: CityPlan): void {
  const visited = new Set([pointKey(plan.junctions[0]!)]);
  for (let i = 0; i < plan.junctions.length; i++) {
    for (const road of plan.roads) {
      const a = pointKey(road.points[0]!);
      const b = pointKey(road.points.at(-1)!);
      if (visited.has(a) || visited.has(b)) {
        visited.add(a);
        visited.add(b);
      }
    }
  }
  expect(visited.size).toBe(plan.junctions.length);
}

function properIntersection(a: CityPoint, b: CityPoint, c: CityPoint, d: CityPoint): boolean {
  const cross = (p: CityPoint, q: CityPoint, r: CityPoint) =>
    (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return cross(a, b, c) * cross(a, b, d) < -1e-8 && cross(c, d, a) * cross(c, d, b) < -1e-8;
}

describe('city street and lot planning', () => {
  it('keeps city profiles separate from woodland layers', () => {
    const parsed = LandscapeComposerInputSchema.parse(
      createDefaultWorldInput(1987, 'summer', 'city'),
      'city',
    );
    expect(Object.keys(parsed.composition)).toEqual(['city']);
    const town = LandscapeComposerInputSchema.parse(
      createDefaultWorldInput(1987, 'summer', 'small-town'),
      'town',
    );
    expect(Object.keys(town.composition)).toEqual(['city']);
    expect(town.composition.city?.settings.urbanScale).toBe('town');
    expect(town.composition.city?.settings.roadComplexity).toBe(2);
  });

  it('is deterministic, varies curved streets with the seed and preserves a road hierarchy', () => {
    const options = { seed: 48102, footprint: 400, roadComplexity: 3, buildingDensity: 0.75 };
    const first = createCityPlan(options);
    const second = createCityPlan({ ...options, seed: 18 });
    expect(first).toEqual(createCityPlan(options));
    expect(first.roads.map((r) => r.id)).toEqual(second.roads.map((r) => r.id));
    expect(first.roads[0]?.points).not.toEqual(second.roads[0]?.points);
    for (const kind of ['boulevard', 'avenue', 'local'])
      expect(first.roads.some((road) => road.roadClass === kind)).toBe(true);
    expect(first.roads.some((road) => road.elevated)).toBe(false);
  });

  it('maintains connected streets and separated physical lots over multiple seeds and scales', () => {
    for (const seed of [1, 17, 602, 1987, 7401]) {
      for (const footprint of [240, 400, 480]) {
        for (const roadComplexity of [1, 3, 5]) {
          const rivers = riversFor(footprint === 240 ? 1 : 2);
          const plan = createCityPlan({ seed, footprint, roadComplexity, buildingDensity: 0.65, rivers });
          expect(plan.roads.length).toBeGreaterThan(0);
          assertConnected(plan);
          const lots = allocateCityLots(plan, { density: 0.65, rivers });
          expect(lots.length).toBeGreaterThan(footprint === 240 ? 10 : 35);
          for (const [i, lot] of lots.entries()) {
            const rect = lotEnvelope(lot);
            expect(
              plan.roads.some((r) => footprintHitsPolyline(rect, r.points, roadHalfWidth(r) + 0.8)),
            ).toBe(false);
            expect(plan.junctions.some((p) => footprintHitsPoint(rect, p, JUNCTION_CLEARANCE))).toBe(false);
            expect(rivers.some((r) => footprintHitsPolyline(rect, r.points, r.width * 0.84 + 2))).toBe(false);
            expect(lots.slice(i + 1).some((other) => footprintsOverlap(rect, lotEnvelope(other), 1.5))).toBe(
              false,
            );
          }
        }
      }
    }
  });

  it('never crosses another road away from a shared graph junction', () => {
    const plan = createCityPlan({
      seed: 602,
      footprint: 400,
      roadComplexity: 5,
      buildingDensity: 0.7,
      rivers: riversFor(2),
    });
    let crossings = 0;
    for (let i = 0; i < plan.roads.length; i++) {
      const a = plan.roads[i]!;
      for (const b of plan.roads.slice(i + 1)) {
        for (let j = 1; j < a.points.length; j++)
          for (let k = 1; k < b.points.length; k++)
            if (properIntersection(a.points[j - 1]!, a.points[j]!, b.points[k - 1]!, b.points[k]!))
              crossings++;
      }
    }
    expect(crossings).toBe(0);
  });

  it('rejects rotated rectangles whose centers alone would look sufficiently separated', () => {
    const a = { x: 0, z: 0, yaw: Math.PI / 4, width: 8, depth: 28 };
    const b = { ...a, x: 11, z: 11, yaw: -Math.PI / 4 };
    expect(footprintsOverlap(a, b)).toBe(true);
    expect(
      footprintHitsPolyline(
        a,
        [
          { x: -20, z: 8 },
          { x: 20, z: 8 },
        ],
        1,
      ),
    ).toBe(true);
    expect(footprintsOverlap(a, { ...b, x: 50 })).toBe(false);
  });

  it('reduces target tower height with distance from downtown', () => {
    const plan = createCityPlan({ seed: 77, footprint: 400, roadComplexity: 4, buildingDensity: 0.8 });
    expect(buildingHeightForDistance(8, plan)).toBeGreaterThan(buildingHeightForDistance(120, plan));
    expect(buildingHeightForDistance(120, plan)).toBeGreaterThan(buildingHeightForDistance(176, plan));
  });

  it('isolates river runs and merges overlapping or singleton crossings', () => {
    const road = Array.from({ length: 41 }, (_, index) => ({ x: -40 + index * 2, z: 0 }));
    const river = {
      width: 12,
      points: [
        { x: 0, z: -40 },
        { x: 0, z: 40 },
      ],
    };
    const crossing = findRiverCrossings(road, [river], 10);
    expect(crossing.crossings).toEqual([{ riverIndex: 0, startIndex: 14, endIndex: 26 }]);
    expect(crossing.wetSamples.slice(14, 27).every(Boolean)).toBe(true);
    expect(crossing.wetSamples[13]).toBe(false);
    expect(crossing.wetSamples[27]).toBe(false);
    const merged = findRiverCrossings(
      road,
      [river, { ...river, points: river.points.map((p) => ({ ...p, x: 8 })) }],
      10,
    );
    expect(merged.crossings).toEqual([{ riverIndex: 0, startIndex: 14, endIndex: 30 }]);
    expect(findRiverCrossings(road, [{ ...river, width: 0.1 }], 0.1, 0).crossings).toEqual([
      { riverIndex: 0, startIndex: 20, endIndex: 20 },
    ]);
  });
});
