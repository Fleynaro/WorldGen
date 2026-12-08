import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createBuildContext, createRandom } from '../../src/core/builders/build-context';
import { BuilderRegistry } from '../../src/core/builders/builder-registry';
import { landscapeBuilder, landscapeHeightAt } from '../../src/builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../../src/builders/landscape/landscape.schema';
import { caveBuilder } from '../../src/builders/caves/cave-network.builder';
import { dungeonBuilder } from '../../src/builders/caves/dungeon.builder';
import { defaultCaveSettings } from '../../src/builders/caves/cave.schema';
import {
  cellKey,
  decodeCell,
  createCavePlan,
  rasterizeCave,
  volumeCells,
  containsCavePoint,
} from '../../src/builders/caves/cave-plan';
import { getCaveVolumes, resolveCaveFlight } from '../../src/builders/caves/cave-access';
import { createDefaultWorldInput } from '../../src/world/default-world';

vi.mock('../../src/core/logging/logger', () => {
  const logger = { child: () => logger, debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { createScopedLogger: () => logger, serializeForLog: () => null };
});

describe('volumetric caves', () => {
  it('generates a deterministic connected maze with optional cycles', () => {
    const plan = (loops: number) => createCavePlan(createRandom(72), 5, 14, 12, 0, 0, 0, loops);
    const tree = plan(0);
    expect(tree.passages).toHaveLength(24);
    expect(plan(0)).toEqual(tree);
    expect(plan(0.65).passages.length).toBeGreaterThan(24);
    const reached = new Set([tree.entrance]);
    for (let i = 0; i < tree.chambers.length; i++)
      for (const [a, b] of tree.passages) {
        if (reached.has(a)) reached.add(b);
        if (reached.has(b)) reached.add(a);
      }
    expect(reached.size).toBe(tree.chambers.length);
  });

  it('constructs a connected district on one underground level and supports natural-only caves', () => {
    const plan = createCavePlan(createRandom(1987), 5, 14, 12, 0, 0, 0, 0.22);
    const rooms = plan.chambers.map((chamber, i) => (chamber.dungeon ? i : -1)).filter((i) => i >= 0);
    expect(rooms.length).toBeGreaterThanOrEqual(2);
    expect(rooms).not.toContain(plan.entrance);
    expect(new Set(rooms.map((i) => plan.chambers[i]!.center[1])).size).toBe(1);
    const reached = new Set([rooms[0]!]);
    for (let i = 0; i < rooms.length; i++)
      for (const [a, b] of plan.passages) {
        if (rooms.includes(a) && rooms.includes(b)) {
          if (reached.has(a)) reached.add(b);
          if (reached.has(b)) reached.add(a);
        }
      }
    expect(reached.size).toBe(rooms.length);
    expect(rasterizeCave(plan, -3, -3, 0, 1, 6).masonryCells.length).toBeGreaterThan(0);
    const natural = createCavePlan(createRandom(1987), 5, 14, 12, 0, 0, 0, 0.22, false);
    expect(natural.chambers.some((room) => room.dungeon)).toBe(false);
    expect(rasterizeCave(natural, -3, -3, 0, 1, 6).masonryCells).toHaveLength(0);
  });

  it('rasterizes one connected air volume reachable from the open shaft', () => {
    const plan = createCavePlan(createRandom(8), 5, 14, 12, 0, 0, 0, 0.2);
    const volume = rasterizeCave(plan, -3, -3, 0, 1, 6);
    const cells = volumeCells(volume);
    const queue = [cellKey(2, -1, 2)];
    const seen = new Set(queue);
    const directions = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    for (let i = 0; i < queue.length; i++) {
      const [x, y, z] = decodeCell(queue[i]!);
      for (const [dx, dy, dz] of directions) {
        const k = cellKey(x + dx!, y + dy!, z + dz!);
        if (cells.has(k) && !seen.has(k)) {
          seen.add(k);
          queue.push(k);
        }
      }
    }
    expect(seen.size).toBe(cells.size);
    expect(plan.chambers.every(({ center: [x, y, z] }) => containsCavePoint(volume, x, y, z, 6))).toBe(true);
  });

  it('cuts the actual terrain index, retains the original height query and permits shaft flight', () => {
    const registry = new BuilderRegistry();
    registry.register(dungeonBuilder);
    const context = createBuildContext(1987, 'cave-test', registry);
    const landscape = landscapeBuilder.build(
      { ...defaultLandscapeInput, width: 240, terrainResolution: 64, riverCount: 0, clearingCount: 1 },
      context,
    );
    const surface = landscape.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    const indexBefore = surface.geometry.getIndex()!.count;
    const network = caveBuilder.build(
      { ...defaultCaveSettings, count: 1, mazeSize: 3, landscape, seed: 1987 },
      context.child('cave'),
    );
    expect(network.properties.systemCount).toBe(1);
    expect(network.properties.chamberCount).toBe(9);
    const volume = getCaveVolumes(landscape)[0]!;
    const x = volume.originX + (volume.step * volume.shaftCells) / 2;
    const z = volume.originZ + (volume.step * volume.shaftCells) / 2;
    const height = landscapeHeightAt(landscape, x, z);
    landscape.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(x, height + 100, z), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(surface)).toHaveLength(0);
    expect(surface.geometry.getIndex()!.count).toBeLessThan(indexBefore);
    expect(Number.isFinite(height)).toBe(true);
    const start = new THREE.Vector3(x, height + 3, z);
    const end = new THREE.Vector3(x, height - 3, z);
    expect(resolveCaveFlight(landscape, start, end).distanceTo(end)).toBeLessThan(0.001);
    const solid = new THREE.Vector3(x + volume.shaftCells * volume.step + 5, height - 3, z);
    expect(resolveCaveFlight(landscape, end, solid).distanceTo(solid)).toBeGreaterThan(1);
  });

  it('enables caves by default only for the woodland profile', () => {
    expect(createDefaultWorldInput(1, 'summer', 'woodland-retreat').composition.caves?.settings.enabled).toBe(
      true,
    );
    expect(createDefaultWorldInput(1, 'summer', 'open-meadow').composition.caves).toBeUndefined();
    expect(createDefaultWorldInput(1, 'summer', 'city').composition.caves).toBeUndefined();
  });
});
