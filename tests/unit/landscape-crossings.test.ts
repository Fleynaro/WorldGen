import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { BuilderRegistry } from '../../src/core/builders/builder-registry';
import {
  getTerrainData,
  landscapeBuilder,
  landscapeHeightAt,
  landscapeWaterLevel,
} from '../../src/builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { trailBuilder } from '../../src/builders/trails/trail.builder';
import { defaultTrailSettings } from '../../src/builders/trails/trail.schema';
import { createTrailTexture } from '../../src/builders/trails/trail-material';
import { bridgeBuilder } from '../../src/builders/bridges/wooden/bridge.builder';
import { WorldObject } from '../../src/core/world/world-object';
import { AnchorKind } from '../../src/core/world/anchor';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

function fixture() {
  const registry = new BuilderRegistry();
  registry.register(bridgeBuilder);
  const context = createBuildContext(1987, 'river-test', registry);
  const landscape = landscapeBuilder.build(
    { ...defaultLandscapeInput, width: 240, terrainResolution: 64, riverWidth: 18 },
    context,
  );
  return { landscape, context };
}

describe('river and trail geometry contracts', () => {
  it('keeps the river mesh at the same datum used by the submerged channel', () => {
    const { landscape } = fixture();
    const level = landscapeWaterLevel(landscape);
    const water = landscape.getObjectByName('landscape:river:1') as THREE.Mesh;
    const positions = water.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) expect(positions.getY(i)).toBeCloseTo(level, 4);
    for (const point of getTerrainData(landscape).rivers[0]!.points.slice(2, -2))
      expect(landscapeHeightAt(landscape, point.x, point.z)).toBeLessThan(level);
  });

  it('queries the same terrain triangles that are rendered', () => {
    const { landscape } = fixture();
    const terrain = landscape.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    landscape.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const [x, z] of [
      [0.71, 2.31],
      [14.7, -17.8],
      [-56.2, 32.6],
    ]) {
      ray.set(new THREE.Vector3(x, 1000, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(terrain)[0];
      expect(hit).toBeDefined();
      expect(landscapeHeightAt(landscape, x!, z!)).toBeCloseTo(hit!.point.y, 4);
    }
  });

  it('connects both bridge deck corners to actual dry trail vertices', () => {
    const { landscape, context } = fixture();
    // Force an approach on each side of the meander without depending on random clearing placement.
    landscape.userData.terrainData = {
      ...getTerrainData(landscape),
      clearings: [
        { x: 0, z: -95, radius: 17 },
        { x: 0, z: 95, radius: 17 },
      ],
    };
    const network = trailBuilder.build(
      { ...defaultTrailSettings, landscape, seed: 1987, trailCount: 1 },
      context.child('crossing'),
    );
    landscape.updateMatrixWorld(true);
    const bridges = network.children.filter(
      (child): child is WorldObject =>
        child instanceof WorldObject && child.metadata.builderId === 'bridge.wooden',
    );
    expect(bridges.length).toBeGreaterThan(0);
    const dryVertices: THREE.Vector3[] = [];
    for (const child of network.children) {
      if (!(child instanceof THREE.Mesh) || !child.name.includes(':dry:')) continue;
      const positions = child.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++)
        dryVertices.push(child.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i)));
    }
    for (const bridge of bridges) {
      const anchor = bridge.getAnchor(AnchorKind.PlacementSurface)[0]!;
      if (anchor.shape.kind !== 'surface') throw new Error('Expected a deck surface anchor');
      // The six-point outline includes two endpoints at each bank plus two center points.
      for (const index of [0, 1, 3, 4]) {
        const corner = bridge.localToWorld(new THREE.Vector3(...anchor.shape.vertices[index]!));
        expect(dryVertices.some((vertex) => vertex.distanceTo(corner) < 0.001)).toBe(true);
      }
    }
  });

  it('generates deterministic non-uniform ground textures', () => {
    const first = createTrailTexture(123, 'packed-earth');
    const second = createTrailTexture(123, 'packed-earth');
    const third = createTrailTexture(124, 'packed-earth');
    expect(first.image.data).toEqual(second.image.data);
    expect(first.image.data).not.toEqual(third.image.data);
    expect(new Set(first.image.data).size).toBeGreaterThan(20);
    first.dispose();
    second.dispose();
    third.dispose();
  });
});
