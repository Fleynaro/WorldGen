import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { createDefaultBuilderRegistry } from '../../src/core/builders/register-default-builders';
import { WorldObject } from '../../src/core/world/world-object';
import { AnchorKind } from '../../src/core/world/anchor';
import { landscapeBuilder, landscapeWaterLevel } from '../../src/builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { cityRoadNetworkBuilder } from '../../src/builders/city/roads/road-network.builder';
import { cityRoadBridgeBuilder } from '../../src/builders/city/roads/bridge/bridge.builder';
import { defaultCityRoadSettings } from '../../src/builders/city/roads/road-network.schema';
import { defaultCityBuildingSettings } from '../../src/builders/city/placement/buildings.schema';
import { cityBuildingPlacementBuilder } from '../../src/builders/city/placement/buildings.builder';
import { cityStreetscapeBuilder } from '../../src/builders/city/streetscape/streetscape.builder';
import {
  crossPoint,
  makeStrip,
  type RoadSample,
  type RoadProfile,
} from '../../src/builders/city/roads/road-surface';
import {
  SIDEWALK_WIDTH,
  footprintsOverlap,
  footprintHitsPolyline,
  pointKey,
  roadHalfWidth,
} from '../../src/builders/city/city-geometry';
import {
  lotEnvelope,
  distanceToPolyline,
  type CityPlan,
  type CityLot,
} from '../../src/builders/city/city-plan';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

function vertices(mesh: THREE.Mesh): THREE.Vector3[] {
  const positions = mesh.geometry.getAttribute('position');
  return Array.from({ length: positions.count }, (_, index) =>
    new THREE.Vector3().fromBufferAttribute(positions, index),
  );
}

describe('city road geometry contracts', () => {
  it('uses identical cross-section vertices for ground and curved bridge approaches', () => {
    const rows: RoadSample[] = [
      { x: -8, z: 0, elevation: 1, normalX: 0, normalZ: 1, sidewalkOffset: 0.13, groundElevation: 0 },
      {
        x: 0,
        z: 1,
        elevation: 1.5,
        normalX: -0.2,
        normalZ: Math.sqrt(0.96),
        sidewalkOffset: 0.13,
        groundElevation: -2,
      },
      {
        x: 8,
        z: 3,
        elevation: 1,
        normalX: -0.3,
        normalZ: Math.sqrt(0.91),
        sidewalkOffset: 0.13,
        groundElevation: 0,
      },
    ];
    const width = 10;
    const bridge = cityRoadBridgeBuilder.build(
      {
        seed: 1,
        points: rows,
        width: width + 2 * SIDEWALK_WIDTH,
        laneCount: 2,
      },
      createBuildContext(1, 'bridge-test'),
    );
    const deck = bridge.getObjectByName('city-road-bridge:asphalt') as THREE.Mesh;
    expect(deck).toBeInstanceOf(THREE.Mesh);
    const positions = vertices(deck);
    const strip = makeStrip(rows, width / 2, -width / 2, () => 0, new THREE.MeshBasicMaterial(), 'ground');
    expect(positions.map((v) => v.toArray())).toEqual(vertices(strip).map((v) => v.toArray()));
    const anchor = bridge.getAnchor(AnchorKind.Trail)[0]!;
    expect(anchor.shape.kind).toBe('surface');
    if (anchor.shape.kind !== 'surface') throw new Error('Expected actual deck geometry');
    expect(anchor.shape.indices).toHaveLength(12);
    expect(bridge.children.filter((node) => node.name.startsWith('city-road-bridge:rail:'))).toHaveLength(4);
    expect(bridge.getObjectByName('bridge:underside')).toBeDefined();
  });

  it('shares junction elevations, bounds grade and keeps river spans above water', () => {
    const registry = createDefaultBuilderRegistry();
    const context = createBuildContext(1987, 'city-geometry', registry);
    const landscape = landscapeBuilder.build(
      {
        ...defaultLandscapeInput,
        width: 400,
        terrainResolution: 80,
        riverCount: 1,
        mountainHeight: 4,
        mountainCount: 1,
        hillAmplitude: 0.8,
        detailAmplitude: 0.22,
      },
      context.child('terrain'),
    );
    const roads = cityRoadNetworkBuilder.build(
      { ...defaultCityRoadSettings, landscape, seed: 1987, footprint: 320, roadComplexity: 3 },
      context.child('roads'),
    );
    const profiles = roads.userData.cityRoadProfiles as RoadProfile[];
    const junctionHeights = new Map<string, number>();
    for (const { route, samples, crossings } of profiles) {
      for (const [node, sample] of [
        [route.points[0]!, samples[0]!],
        [route.points.at(-1)!, samples.at(-1)!],
      ] as const) {
        const key = pointKey(node);
        if (junctionHeights.has(key)) expect(sample.elevation).toBeCloseTo(junctionHeights.get(key)!, 5);
        junctionHeights.set(key, sample.elevation);
      }
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1]!;
        const b = samples[i]!;
        expect(Math.abs(a.elevation - b.elevation)).toBeLessThanOrEqual(
          0.1 * Math.hypot(a.x - b.x, a.z - b.z) + 0.0001,
        );
      }
      for (const [index, crossing] of crossings.entries()) {
        for (let i = crossing.startIndex; i <= crossing.endIndex; i++)
          expect(samples[i]!.elevation).toBeGreaterThanOrEqual(landscapeWaterLevel(landscape) + 1.49);
        const bridge = roads.getObjectByName('city-road:' + route.id + ':bridge:' + index);
        expect(bridge).toBeInstanceOf(WorldObject);
        const deck = bridge!.getObjectByName('city-road-bridge:asphalt') as THREE.Mesh;
        const first = samples[Math.max(0, crossing.startIndex - 1)]!;
        const last = samples[Math.min(samples.length - 1, crossing.endIndex + 1)]!;
        const actual = vertices(deck);
        const seam = [
          crossPoint(first, route.width / 2),
          crossPoint(first, -route.width / 2),
          crossPoint(last, route.width / 2),
          crossPoint(last, -route.width / 2),
        ];
        expect(actual[0]!.distanceTo(seam[0]!)).toBeLessThan(0.0001);
        expect(actual[1]!.distanceTo(seam[1]!)).toBeLessThan(0.0001);
        expect(actual.at(-2)!.distanceTo(seam[2]!)).toBeLessThan(0.0001);
        expect(actual.at(-1)!.distanceTo(seam[3]!)).toBeLessThan(0.0001);
      }
    }
    expect(Number(roads.properties.bridgeCount)).toBeGreaterThan(0);
    expect(roads.getAnchor(AnchorKind.Trail).some((anchor) => anchor.tags.includes('junction'))).toBe(true);

    const buildings = cityBuildingPlacementBuilder.build(
      {
        ...defaultCityBuildingSettings,
        landscape,
        roads,
        seed: 1987,
        density: 0.65,
        urbanScale: 'town',
      },
      context.child('buildings'),
    );
    const lots = buildings.userData.occupiedLots as CityLot[];
    expect(lots.length).toBeGreaterThan(5);
    expect(lots.length).toBe(buildings.children.length);
    for (const [i, lot] of lots.entries())
      expect(
        lots.slice(i + 1).some((other) => footprintsOverlap(lotEnvelope(lot), lotEnvelope(other), 1.5)),
      ).toBe(false);

    const street = cityStreetscapeBuilder.build(
      { landscape, roads, buildings, seed: 1987, density: 0.65 },
      context.child('streetscape'),
    );
    const plan = roads.userData.cityRoadPlan as CityPlan;
    for (const site of street.userData.streetFurnitureSites as { x: number; z: number }[])
      expect(
        plan.roads.some((route) => distanceToPolyline(site, route.points) < route.width / 2 + 0.44),
      ).toBe(false);
    for (const park of street.userData.parkFootprints as ReturnType<typeof lotEnvelope>[]) {
      expect(plan.roads.some((r) => footprintHitsPolyline(park, r.points, roadHalfWidth(r) + 1))).toBe(false);
      expect(lots.some((lot) => footprintsOverlap(park, lotEnvelope(lot), 1.5))).toBe(false);
    }
  });
});
