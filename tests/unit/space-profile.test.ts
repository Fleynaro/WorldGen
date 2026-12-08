import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { BuilderRegistry } from '../../src/core/builders/builder-registry';
import { ObjectKind } from '../../src/core/schema/common';
import { WorldObject } from '../../src/core/world/world-object';
import { presentationBounds } from '../../src/core/world/presentation-bounds';
import { disposeRenderResources } from '../../src/core/world/dispose-render-resources';
import { fbm } from '../../src/builders/space/space-common';
import { starfieldBuilder } from '../../src/builders/space/starfield/starfield.builder';
import { endorBuilder } from '../../src/builders/space/planets/endor/endor.builder';
import {
  deathStarBuilder,
  deathStarSurfaceRadius,
} from '../../src/builders/space/stations/death-star/death-star.builder';
import { starDestroyerBuilder } from '../../src/builders/space/ships/star-destroyer/star-destroyer.builder';
import { starWarsSpaceBuilder } from '../../src/builders/space/scene/star-wars.builder';
import { WorldProfileSchema, LandscapeProfileSchema } from '../../src/world/world-profile';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

describe('Star Wars space profile', () => {
  it('separates orbital and terrestrial profile contracts', () => {
    expect(WorldProfileSchema.parse('star-wars-space')).toBe('star-wars-space');
    expect(() => LandscapeProfileSchema.parse('star-wars-space')).toThrow();
  });

  it('creates deterministic continuous planetary noise', () => {
    const first = fbm(1.5, -2.1, 0.3, 1987);
    expect(fbm(1.5, -2.1, 0.3, 1987)).toBe(first);
    expect(fbm(1.5, -2.1, 0.3, 1988)).not.toBe(first);
    expect(Math.abs(fbm(1.5 + 0.00001, -2.1, 0.3, 1987) - first)).toBeLessThan(0.001);
  });

  it('carves the dish and equatorial trench into the station radius', () => {
    const dish = new THREE.Vector3(0.15, 0.53, 0.835).normalize();
    expect(deathStarSurfaceRadius(dish, 100, 0.29, 0.035)).toBeCloseTo(88);
    expect(deathStarSurfaceRadius(new THREE.Vector3(0, 0, -1), 100, 0.29, 0.035)).toBeCloseTo(97.8);
    expect(deathStarSurfaceRadius(new THREE.Vector3(0, 1, 0), 100, 0.29, 0.035)).toBeCloseTo(100);
  });

  it('builds a finite composed orbital scene through the registry', () => {
    const registry = new BuilderRegistry();
    registry.register(starfieldBuilder);
    registry.register(endorBuilder);
    registry.register(deathStarBuilder);
    registry.register(starDestroyerBuilder);
    registry.register(starWarsSpaceBuilder);
    const root = starWarsSpaceBuilder.build({ seed: 42 }, createBuildContext(42, 'space-test', registry));
    try {
      expect(root.metadata.objectType).toBe(ObjectKind.SpaceScene);
      const objects = root.children.filter((child): child is WorldObject => child instanceof WorldObject);
      expect(objects.map((child) => child.metadata.objectType)).toEqual([
        ObjectKind.Starfield,
        ObjectKind.Planet,
        ObjectKind.SpaceStation,
        ObjectKind.Spacecraft,
      ]);
      expect(root.getObjectByName('destroyer:primary-wedge')).toBeInstanceOf(THREE.Mesh);
      expect(root.getObjectByName('death-star:raised-armor')).toBeInstanceOf(THREE.InstancedMesh);
      expect(root.getObjectByName('endor:cloud-systems')).toBeInstanceOf(THREE.Mesh);
      const bounds = presentationBounds(root);
      expect(bounds.isEmpty()).toBe(false);
      expect(bounds.max.z).toBeLessThan(0);
      const station = objects[2]!;
      const planet = objects[1]!;
      expect(station.position.distanceTo(planet.position)).toBeGreaterThan(370);
      for (const object of objects.slice(1)) expect(object.anchors.length).toBeGreaterThan(0);
    } finally {
      disposeRenderResources(root);
    }
  }, 30000);
});
