import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { disposeRenderResources } from '../../src/core/world/dispose-render-resources';
import {
  buildVectorShip,
  vectorShipBuilder,
} from '../../src/builders/space/ships/vector-ship/vector-ship.builder';
import { deriveShipProfile } from '../../src/builders/space/ships/vector-ship/vector-ship.high-profile';
import {
  defaultShipHighProfile,
  defaultShipProfile,
  SHIP_HIGH_KEYS,
  SHIP_VECTOR_KEYS,
  shipHighProfileFromVector,
  shipHighProfileToVector,
  shipProfileFromVector,
  shipProfileToVector,
  type ShipProfile,
} from '../../src/builders/space/ships/vector-ship/vector-ship.schema';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

const context = () => createBuildContext(42, 'vector-ship-test');
const high = (overrides: Partial<typeof defaultShipHighProfile>) =>
  deriveShipProfile({ ...defaultShipHighProfile, ...overrides });

describe('Vector spacecraft', () => {
  it('round trips both coordinate schemas and rejects malformed vectors', () => {
    const vector = shipProfileToVector(defaultShipProfile);
    expect(vector.length).toBe(SHIP_VECTOR_KEYS.length);
    const decoded = shipProfileFromVector(vector);
    for (const key of SHIP_VECTOR_KEYS) expect(decoded[key]).toBeCloseTo(defaultShipProfile[key], 6);
    const semantic = shipHighProfileToVector({ ...defaultShipHighProfile, enginePower: 0.7 });
    expect(semantic.length).toBe(SHIP_HIGH_KEYS.length);
    expect(shipHighProfileFromVector(semantic).enginePower).toBeCloseTo(0.7, 6);
    expect(() => shipProfileFromVector(vector.slice(1))).toThrow();
    vector[0] = NaN;
    expect(() => shipProfileFromVector(vector)).toThrow();
    vector[0] = 1.01;
    expect(() => shipProfileFromVector(vector)).toThrow();
  });

  it('derives different silhouettes and independent propulsion and armament', () => {
    const fighter = high({ fighter: 1 });
    const capital = high({ capital: 1 });
    const cargo = high({ cargo: 1, enginePower: 1 });
    const armed = high({ cargo: 1, enginePower: 1, armament: 1 });
    expect(fighter.length).toBeLessThan(capital.length);
    expect(fighter.hullShape).not.toBe(capital.hullShape);
    expect(cargo.turretDensity).toBe(0);
    expect(cargo.engineSize).toBe(1);
    expect(cargo.cargo).toBe(1);
    expect(armed.turretDensity).toBe(1);
    expect(armed.engineSize).toBe(cargo.engineSize);
    for (const key of SHIP_HIGH_KEYS) expect(high({ [key]: 1 })).not.toEqual(high({}));
  });

  it('uses the resolved low profile, not the stale manual input', () => {
    const highProfile = { ...defaultShipHighProfile, cargo: 1, enginePower: 1 };
    const effective = deriveShipProfile(highProfile);
    const automatic = vectorShipBuilder.build(
      { seed: 42, useHighProfile: true, highProfile, profile: defaultShipProfile },
      context(),
    );
    const manual = vectorShipBuilder.build(
      { seed: 42, useHighProfile: false, highProfile, profile: defaultShipProfile },
      context(),
    );
    try {
      expect(automatic.properties.profile).toEqual(effective);
      expect(manual.properties.profile).toEqual(defaultShipProfile);
      expect(automatic.getObjectByName('vector-ship:cargo-container')).toBeDefined();
      expect(automatic.getObjectByName('vector-ship:turret-body')).toBeUndefined();
      expect(manual.getObjectByName('vector-ship:turret-body')).toBeDefined();
      expect(automatic.anchors.some((anchor) => anchor.tags.includes('engine'))).toBe(true);
    } finally {
      disposeRenderResources(automatic);
      disposeRenderResources(manual);
    }
  });

  it('builds finite geometry for all hull families, extremes and mixed roles', () => {
    const cases: ShipProfile[] = [
      ...Array.from({ length: 6 }, (_, i) => ({ ...defaultShipProfile, hullShape: (i + 0.5) / 6 })),
      shipProfileFromVector(new Float32Array(SHIP_VECTOR_KEYS.length)),
      shipProfileFromVector(new Float32Array(SHIP_VECTOR_KEYS.length).fill(1)),
      high({ alien: 1, advanced: 1 }),
      high({ carrier: 1, military: 1, armament: 1 }),
      high({ exploration: 1, retro: 0.7 }),
    ];
    for (const profile of cases) {
      const root = vectorShipBuilder.build({ seed: 42, useHighProfile: false, profile }, context());
      try {
        const bounds = new THREE.Box3().setFromObject(root);
        expect(bounds.isEmpty()).toBe(false);
        expect([...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)).toBe(true);
        expect(root.getObjectByName('vector-ship:primary-hull')).toBeDefined();
        root.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          const positions = node.geometry.getAttribute('position');
          expect(positions.count).toBeGreaterThan(0);
          expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
          if (node instanceof THREE.InstancedMesh)
            expect(Array.from(node.instanceMatrix.array).every(Number.isFinite)).toBe(true);
        });
      } finally {
        disposeRenderResources(root);
      }
    }
  });

  it('replays a seeded vector deterministically', () => {
    const profile = high({ military: 1, age: 0.6 });
    const vector = shipProfileToVector(profile);
    const a = buildVectorShip(42, vector, context());
    const b = buildVectorShip(42, vector, context());
    const c = buildVectorShip(43, vector, context());
    const signature = (root: THREE.Object3D) => {
      const hull = root.getObjectByName('vector-ship:primary-hull') as THREE.Mesh;
      const mat = hull.material as THREE.MeshPhysicalMaterial;
      return Array.from((mat.map as THREE.DataTexture).image.data as Uint8Array);
    };
    try {
      expect(signature(a)).toEqual(signature(b));
      expect(signature(a)).not.toEqual(signature(c));
    } finally {
      for (const root of [a, b, c]) disposeRenderResources(root);
    }
  });
});
