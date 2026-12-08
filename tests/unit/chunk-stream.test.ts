import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext } from '../../src/core/builders/build-context';
import { BuilderRegistry } from '../../src/core/builders/builder-registry';
import { landscapeBuilder, landscapeComposerBuilder } from '../../src/builders/landscape/landscape.builder';
import { createDefaultWorldInput } from '../../src/world/default-world';
import { ChunkStream } from '../../src/world/chunk-stream';
import { disposeRenderResources } from '../../src/core/world/dispose-render-resources';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});
import { chunkAt, chunkKey, chunkNeighborhood, chunkSeed } from '../../src/world/chunk-address';
import { streamMountains, streamMountainHeight, streamRivers, RIVER_HALO } from '../../src/builders/landscape/stream-terrain';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { createStreamingCityPlan } from '../../src/builders/city/stream-city-plan';
import { cityDistrictDistance } from '../../src/builders/city/city-plan';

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
  it('uses the same connected city lattice ports and zoning on opposite edges', () => {
    const urban = { ...input, width: 480, riverCount: 2 };
    const make = (x: number, z: number) => createStreamingCityPlan({
      seed: chunkSeed(7, { x, z }), footprint: 400, roadComplexity: 3, buildingDensity: 0.65,
      rivers: streamRivers(urban, { x, z }),
    }, urban.width, { x, z }, urban.seed);
    const a = make(0, 0), b = make(1, 0), c = make(0, -1);
    const edge = urban.width / 2;
    const eastWest = (plan: typeof a, x: number) => plan.junctions.filter((p) => p.streamBoundary && p.x === x).map((p) => p.z).sort((m, n) => m - n);
    const northSouth = (plan: typeof a, z: number) => plan.junctions.filter((p) => p.streamBoundary && p.z === z).map((p) => p.x).sort((m, n) => m - n);
    expect(eastWest(a, edge).length).toBeGreaterThan(1);
    expect(eastWest(a, edge)).toEqual(eastWest(b, -edge));
    expect(northSouth(a, -edge)).toEqual(northSouth(c, edge));
    for (let t = -edge; t <= edge; t += 10) {
      expect(cityDistrictDistance(a, edge, t)).toBeCloseTo(cityDistrictDistance(b, -edge, t), 10);
      expect(cityDistrictDistance(a, t, -edge)).toBeCloseTo(cityDistrictDistance(c, t, edge), 10);
    }
  });
});

describe('resident terrain geometry and lifecycle', () => {
  const input = { ...defaultLandscapeInput, width: 640, terrainResolution: 48, riverWidth: 22 };
  const half = input.width / 2;
  const build = (x: number, z: number) =>
    landscapeBuilder.build(input, createBuildContext(input.seed, 'tile/' + x + ',' + z, undefined, { x, z }));

  it('matches actual height, normals, colors, UVs and water edge vertices', () => {
    const a = build(0, 0);
    const b = build(1, 0);
    const mesh = (root: THREE.Object3D, name: string) => root.getObjectByName(name) as THREE.Mesh;
    const ga = mesh(a, 'landscape:terrain-surface').geometry as THREE.PlaneGeometry;
    const gb = mesh(b, 'landscape:terrain-surface').geometry as THREE.PlaneGeometry;
    const row = ga.parameters.widthSegments + 1;
    for (let z = 0; z < row; z++) {
      const ai = z * row + row - 1, bi = z * row;
      for (const name of ['position', 'normal', 'color', 'uv']) {
        const va = ga.getAttribute(name), vb = gb.getAttribute(name);
        expect(va.getX(ai)).toBeCloseTo(vb.getX(bi) + (name === 'position' ? input.width : 0), 4);
        expect(va.getY(ai)).toBeCloseTo(vb.getY(bi), 4);
        if (va.itemSize === 3) expect(va.getZ(ai)).toBeCloseTo(vb.getZ(bi), 4);
      }
    }
    const wa = mesh(a, 'landscape:river:1').geometry.getAttribute('position');
    const wb = mesh(b, 'landscape:river:1').geometry.getAttribute('position');
    for (let side = 0; side < 2; side++) {
      const ai = wa.count - 2 + side;
      expect(wa.getX(ai)).toBeCloseTo(wb.getX(side) + input.width, 4);
      expect(wa.getY(ai)).toBe(wb.getY(side));
      expect(wa.getZ(ai)).toBeCloseTo(wb.getZ(side), 4);
    }
    disposeRenderResources(a);
    disposeRenderResources(b);
  });

  it('generates only requested chunks, allows radius-zero crossings and evicts old geometry', () => {
    const registry = new BuilderRegistry();
    registry.register(landscapeComposerBuilder);
    const unloaded = vi.fn();
    const stream = new ChunkStream({ ...createDefaultWorldInput(91, 'summer', 'open-meadow'), terrainResolution: 48, composition: {} }, registry, unloaded);
    stream.setRenderDistance(0);
    stream.update(0, 0, true);
    expect(stream.loadedCount).toBe(1);
    expect(stream.pendingCount).toBe(0);
    const origin = stream.root.children[0]!;
    const terrain = origin.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    const disposed = vi.fn();
    terrain.geometry.addEventListener('dispose', disposed);
    const from = new THREE.Vector3(half - 1, 10, 0);
    const to = new THREE.Vector3(half + 1, 10, 0);
    expect(stream.resolveFlight(from, to)).toBe(from);
    stream.update(from.x, from.z);
    expect(stream.loadedCount).toBe(1);
    expect(stream.pendingCount).toBe(1);
    expect(stream.resolveFlight(from, to)).toBe(from);
    stream.update(from.x, from.z);
    expect(stream.loadedCount).toBe(2);
    expect(stream.resolveFlight(from, to)).not.toBe(from);
    stream.update(to.x, to.z);
    expect(stream.loadedCount).toBe(1);
    expect(unloaded).toHaveBeenCalledWith(origin);
    expect(disposed).toHaveBeenCalledOnce();
    stream.close();
    disposeRenderResources(stream.root);
  });
});

it('never publishes an orphan city port in small districts with two meanders', () => {
  for (const width of [300, 480, 580]) {
    const input = { ...defaultLandscapeInput, width, riverCount: 2 };
    const make = (x: number, z: number) => createStreamingCityPlan({
      seed: chunkSeed(input.seed, { x, z }), footprint: 400, roadComplexity: 3, buildingDensity: 0.65,
      rivers: streamRivers(input, { x, z }),
    }, width, { x, z }, input.seed);
    const edge = (plan: ReturnType<typeof make>, x: number) =>
      plan.junctions.filter((p) => p.streamBoundary && p.x === x).map((p) => p.z).sort((a, b) => a - b);
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 3; z++) {
        const east = edge(make(x, z), width / 2);
        const west = edge(make(x + 1, z), -width / 2);
        expect(east.length).toBeGreaterThanOrEqual(2);
        expect(east).toEqual(west);
      }
    }
  }
});
