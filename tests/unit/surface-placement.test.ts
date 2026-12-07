import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { BuilderRegistry } from '../../src/core/builders/builder-registry';
import { BaseObjectPropertiesSchema, ObjectKind } from '../../src/core/schema/common';
import { WorldObject } from '../../src/core/world/world-object';
import { AnchorKind, meshSurface } from '../../src/core/world/anchor';
import {
  landscapeBuilder,
  landscapeWaterLevel,
  landscapeHeightAt,
} from '../../src/builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { rowboatBuilder } from '../../src/builders/boats/rowboat/rowboat.builder';
import { boatPlacementBuilder } from '../../src/builders/boats/placement/boat-placement.builder';
import { defaultBoatPlacementSettings } from '../../src/builders/boats/placement/boat-placement.schema';
import { horseCartBuilder } from '../../src/builders/carts/horse-drawn/cart.builder';
import { cartPlacementBuilder } from '../../src/builders/carts/placement/cart-placement.builder';
import { defaultCartPlacementSettings } from '../../src/builders/carts/placement/cart-placement.schema';
import { createDefaultWorldInput } from '../../src/world/default-world';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

function dryTrail(width: number): WorldObject {
  const trail = new WorldObject({
    id: 'test-trail',
    objectType: ObjectKind.Trail,
    displayName: 'Test trail',
    description: 'A level test fixture.',
    builderId: 'test.trail',
    seed: 1,
    propertySchema: BaseObjectPropertiesSchema,
    properties: { displayName: 'Test trail', description: 'Test fixture.' },
  });
  const geometry = new THREE.PlaneGeometry(width, 100);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry);
  mesh.name = 'test:dry';
  trail.add(mesh);
  trail.addAnchor({
    id: 'test-trail:dry-surface',
    type: AnchorKind.Trail,
    name: 'Dry surface',
    description: 'An indexed flat path.',
    position: [0, 0, 0],
    shape: meshSurface(
      mesh,
      [
        [0, 0, -50],
        [0, 0, 0],
        [0, 0, 50],
      ],
      width,
    ),
    visible: true,
    tags: ['dry', 'trail', 'placement-surface'],
  });
  return trail;
}

describe('surface-driven placement', () => {
  it('enables boats and carts in the woodland recipe', () => {
    const input = createDefaultWorldInput(1);
    expect(input.composition.boats?.settings.enabled).toBe(true);
    expect(input.composition.carts?.settings.enabled).toBe(true);
  });

  it('preserves indexed surface topology when an object is copied', () => {
    const trail = dryTrail(5);
    const original = trail.anchors[0]!.shape;
    const copied = trail.deepCopy().anchors[0]!.shape;
    expect(copied).toEqual(original);
    expect(copied).not.toBe(original);
    if (copied.kind !== 'surface') throw new Error('Expected surface');
    expect(copied.indices).toHaveLength(6);
    expect(copied.centerline).toHaveLength(3);
  });

  it('places rowboat waterlines on the river anchor datum', () => {
    const registry = new BuilderRegistry();
    registry.register(rowboatBuilder);
    const context = createBuildContext(123, 'water-test', registry);
    const landscape = landscapeBuilder.build(
      { ...defaultLandscapeInput, width: 240, terrainResolution: 64, riverCount: 1, riverWidth: 18 },
      context,
    );
    const surface = landscape.getAnchor(AnchorKind.River).find((anchor) => anchor.shape.kind === 'surface');
    expect(surface).toBeDefined();
    if (surface?.shape.kind !== 'surface') throw new Error('Expected water surface');
    expect(surface.shape.indices?.length).toBeGreaterThan(0);
    const fleet = boatPlacementBuilder.build(
      { ...defaultBoatPlacementSettings, landscape, seed: 123, boatCount: 2 },
      context.child('boats'),
    );
    expect(fleet.children).toHaveLength(2);
    for (const boat of fleet.children) {
      if (!(boat instanceof WorldObject)) throw new Error('Expected boat');
      const waterline = boat.getAnchor(AnchorKind.River).find((anchor) => anchor.tags.includes('waterline'))!;
      expect(boat.position.y + waterline.position[1]).toBeCloseTo(landscapeWaterLevel(landscape), 5);
      expect(landscapeHeightAt(landscape, boat.position.x, boat.position.z)).toBeLessThan(boat.position.y);
    }
  });

  it('places carts within dry runs with spacing, and rejects narrow paths', () => {
    const registry = new BuilderRegistry();
    registry.register(horseCartBuilder);
    const context = createBuildContext(17, 'cart-test', registry);
    const input = { ...defaultCartPlacementSettings, seed: 17, cartCount: 2, minimumSpacing: 20 };
    const fleet = cartPlacementBuilder.build({ ...input, trails: dryTrail(5) }, context);
    expect(fleet.children).toHaveLength(2);
    const [first, second] = fleet.children;
    expect(first!.position.distanceTo(second!.position)).toBeGreaterThanOrEqual(20);
    for (const cart of fleet.children) {
      expect(cart.position.x).toBeCloseTo(0);
      expect(cart.position.y).toBeCloseTo(0.035);
      expect(Math.abs(cart.position.z)).toBeLessThan(47);
    }
    const narrow = cartPlacementBuilder.build({ ...input, trails: dryTrail(1.5) }, context.child('narrow'));
    expect(narrow.children).toHaveLength(0);
  });
});
