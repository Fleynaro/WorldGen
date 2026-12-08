import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { disposeRenderResources } from '../../src/core/world/dispose-render-resources';
import {
  buildVectorChair,
  vectorChairBuilder,
} from '../../src/builders/furniture/vector-chair/vector-chair.builder';
import {
  CHAIR_VECTOR_KEYS,
  chairProfileExamples,
  chairProfileFromVector,
  chairProfileToVector,
  defaultChairProfile,
  defaultChairHighProfile,
  CHAIR_HIGH_KEYS,
  type ChairProfile,
} from '../../src/builders/furniture/vector-chair/vector-chair.schema';

import { deriveChairProfile } from '../../src/builders/furniture/vector-chair/vector-chair.high-profile';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

const context = () => createBuildContext(42, 'vector-chair-test');

describe('Normalized chair generation', () => {
  it('round trips the versioned vector and rejects invalid coordinates', () => {
    const vector = chairProfileToVector(defaultChairProfile);
    expect(vector.length).toBe(CHAIR_VECTOR_KEYS.length);
    expect(new Set(CHAIR_VECTOR_KEYS).size).toBe(vector.length);
    const decoded = chairProfileFromVector(vector);
    for (const key of CHAIR_VECTOR_KEYS) expect(decoded[key]).toBeCloseTo(defaultChairProfile[key], 6);
    expect(() => chairProfileFromVector(vector.slice(1))).toThrow();
    expect(chairProfileFromVector(vector.slice(0, 61)).crest).toBe(defaultChairProfile.crest);
    vector[0] = Number.NaN;
    expect(() => chairProfileFromVector(vector)).toThrow();
    vector[0] = 1.01;
    expect(() => chairProfileFromVector(vector)).toThrow();
  });

  it('produces different support constructions and finite geometry across the full coordinate range', () => {
    const cases: ChairProfile[] = [
      ...Object.values(chairProfileExamples),
      ...CHAIR_HIGH_KEYS.map((key) => deriveChairProfile({ ...defaultChairHighProfile, [key]: 1 })),
      ...[0.3, 0.5, 0.7, 0.9].map((supportExtension) => ({ ...defaultChairProfile, supportExtension })),
      ...Array.from({ length: 6 }, (_, i) => ({ ...defaultChairProfile, baseTopology: (i + 0.5) / 6 })),
      ...Array.from({ length: 4 }, (_, i) => ({ ...defaultChairProfile, backTopology: (i + 0.5) / 4 })),
      chairProfileFromVector(new Float32Array(CHAIR_VECTOR_KEYS.length)),
      chairProfileFromVector(new Float32Array(CHAIR_VECTOR_KEYS.length).fill(1)),
    ];
    const supportNames = new Set<string>();
    for (const profile of cases) {
      const root = vectorChairBuilder.build({ seed: 42, profile }, context());
      try {
        const bounds = new THREE.Box3().setFromObject(root);
        expect(bounds.isEmpty()).toBe(false);
        expect([...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)).toBe(true);
        expect(bounds.min.y).toBeGreaterThan(-0.08);
        expect(root.anchors).toHaveLength(1);
        root.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          const positions = node.geometry.getAttribute('position');
          expect(positions.count).toBeGreaterThan(0);
          expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
          if (
            ['leg', 'tube-base', 'pedestal', 'star-spoke', 'plinth'].some(
              (name) => node.name === 'vector-chair:' + name,
            )
          )
            supportNames.add(node.name);
        });
      } finally {
        disposeRenderResources(root);
      }
    }
    expect(supportNames.size).toBe(5);
  });

  it('derives distinct styles, blends independent axes and ignores manual coordinates in high mode', () => {
    const royal = deriveChairProfile({ ...defaultChairHighProfile, royalty: 1 });
    const poor = deriveChairProfile({ ...defaultChairHighProfile, poverty: 1 });
    const sciFi = deriveChairProfile({ ...defaultChairHighProfile, sciFi: 1 });
    const hybrid = deriveChairProfile({ ...defaultChairHighProfile, royalty: 1, sciFi: 1 });
    expect(royal.crest).toBeGreaterThan(0.9);
    expect(poor.backPresence).toBeLessThan(0.2);
    expect(sciFi.panelDetail).toBeGreaterThan(0.9);
    expect(hybrid.crest).toBeGreaterThan(0.5);
    expect(hybrid.panelDetail).toBeGreaterThan(0.5);
    for (const key of CHAIR_HIGH_KEYS)
      expect(deriveChairProfile({ ...defaultChairHighProfile, [key]: 1 })).not.toEqual(
        deriveChairProfile(defaultChairHighProfile),
      );
    const highProfile = { ...defaultChairHighProfile, sciFi: 1 };
    const high = vectorChairBuilder.build(
      { seed: 42, useHighProfile: true, highProfile, profile: poor },
      context(),
    );
    const manual = vectorChairBuilder.build(
      { seed: 42, useHighProfile: false, highProfile, profile: poor },
      context(),
    );
    try {
      expect(high.properties.profile).toEqual(sciFi);
      expect(manual.properties.profile).toEqual(poor);
      expect(high.getObjectByName('vector-chair:shoulder-shell')).toBeDefined();
      expect(high.getObjectByName('vector-chair:arm-side-panel')).toBeDefined();
      expect(manual.getObjectByName('vector-chair:tripod-leg')).toBeDefined();
      expect(manual.getObjectByName('vector-chair:seat-plank')).toBeDefined();
      expect(manual.getObjectByName('vector-chair:back-shell')).toBeUndefined();
    } finally {
      disposeRenderResources(high);
      disposeRenderResources(manual);
    }
  });

  it('keeps geometry and textures deterministic for equal vectors and seeds', () => {
    const vector = chairProfileToVector(chairProfileExamples.rustic);
    const a = buildVectorChair(42, vector, context());
    const b = buildVectorChair(42, vector, context());
    const c = buildVectorChair(43, vector, context());
    const signature = (root: THREE.Object3D) => {
      const mesh = root.getObjectByName('vector-chair:leg') as THREE.Mesh;
      const material = mesh.material as THREE.MeshPhysicalMaterial;
      return {
        position: mesh.position.toArray(),
        vertices: Array.from(mesh.geometry.getAttribute('position').array),
        texture: Array.from((material.map as THREE.DataTexture).image.data as Uint8Array),
      };
    };
    try {
      expect(signature(a)).toEqual(signature(b));
      expect(signature(a)).not.toEqual(signature(c));
    } finally {
      for (const root of [a, b, c]) disposeRenderResources(root);
    }
  });
});
