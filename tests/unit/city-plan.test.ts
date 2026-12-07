import { describe, expect, it } from 'vitest';
import {
  allocateCityLots,
  buildingHeightForDistance,
  createCityPlan,
  findRiverCrossings,
} from '../../src/builders/city/city-plan';
import { LandscapeComposerInputSchema } from '../../src/builders/landscape/landscape.builder';
import { createDefaultWorldInput } from '../../src/world/default-world';

describe('city street and lot planning', () => {
  it('keeps city world profiles free from unrequested woodland layers', () => {
    const input = createDefaultWorldInput(1987, 'summer', 'city');
    const parsed = LandscapeComposerInputSchema.parse(input, 'unit.city-profile');
    expect(Object.keys(parsed.composition)).toEqual(['city']);

    const town = LandscapeComposerInputSchema.parse(
      createDefaultWorldInput(1987, 'summer', 'small-town'),
      'unit.small-town-profile',
    );
    expect(Object.keys(town.composition)).toEqual(['city']);
    expect(town.composition.city?.settings.urbanScale).toBe('town');
    expect(town.composition.city?.settings.roadComplexity).toBe(2);
  });

  it('repeats the same street graph for the same seed and settings', () => {
    const settings = { seed: 48102, footprint: 400, roadComplexity: 4, buildingDensity: 0.75 };
    expect(createCityPlan(settings)).toEqual(createCityPlan(settings));
  });

  it('varies route bends with the seed while preserving the road hierarchy', () => {
    const first = createCityPlan({ seed: 17, footprint: 380, roadComplexity: 3, buildingDensity: 0.7 });
    const second = createCityPlan({ seed: 18, footprint: 380, roadComplexity: 3, buildingDensity: 0.7 });
    expect(first.roads.map(({ id }) => id)).toEqual(second.roads.map(({ id }) => id));
    expect(first.roads[0]?.points).not.toEqual(second.roads[0]?.points);
    expect(first.roads.some(({ roadClass }) => roadClass === 'boulevard')).toBe(true);
    expect(first.roads.some(({ roadClass }) => roadClass === 'avenue')).toBe(true);
    expect(first.roads.some(({ roadClass }) => roadClass === 'local')).toBe(true);
    expect(first.roads.some(({ elevated }) => elevated)).toBe(true);
    expect(first.roads.some(({ roundabout }) => roundabout)).toBe(true);
  });

  it('creates separated frontage lots and keeps candidates clear of river corridors', () => {
    const plan = createCityPlan({ seed: 602, footprint: 380, roadComplexity: 3, buildingDensity: 0.7 });
    const river = {
      width: 16,
      points: Array.from({ length: 41 }, (_, index) => ({
        x: -190 + index * 9.5,
        z: 4 * Math.sin(index * 0.17),
      })),
    };
    const lots = allocateCityLots(plan, { density: 0.72, rivers: [river] });
    expect(lots.length).toBeGreaterThan(15);
    expect(lots.every((lot) => Math.hypot(lot.x, lot.z) <= plan.footprint * 0.46)).toBe(true);
    expect(
      lots.every((lot, index) =>
        lots
          .slice(index + 1)
          .every(
            (other) => Math.hypot(lot.x - other.x, lot.z - other.z) > Math.max(lot.width, other.width) * 0.82,
          ),
      ),
    ).toBe(true);
    expect(
      lots.every((lot) => {
        let nearest = Number.POSITIVE_INFINITY;
        for (let index = 0; index < river.points.length - 1; index++) {
          const a = river.points[index]!;
          const b = river.points[index + 1]!;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((lot.x - a.x) * dx + (lot.z - a.z) * dz) / (dx * dx + dz * dz)));
          nearest = Math.min(nearest, Math.hypot(lot.x - a.x - dx * t, lot.z - a.z - dz * t));
        }
        return nearest >= river.width * 0.5 + lot.depth * 0.55;
      }),
    ).toBe(true);
  });

  it('reduces target tower height with distance from downtown', () => {
    const plan = createCityPlan({ seed: 77, footprint: 400, roadComplexity: 4, buildingDensity: 0.8 });
    expect(buildingHeightForDistance(8, plan)).toBeGreaterThan(
      buildingHeightForDistance(plan.footprint * 0.3, plan),
    );
    expect(buildingHeightForDistance(plan.footprint * 0.3, plan)).toBeGreaterThan(
      buildingHeightForDistance(plan.footprint * 0.44, plan),
    );
  });

  it('isolates wet road samples into explicit bridge spans', () => {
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
  });
});
