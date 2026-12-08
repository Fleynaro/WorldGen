import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDefaultBuilderRegistry } from '../../src/core/builders/register-default-builders';
import { createDefaultWorldInput } from '../../src/world/default-world';
import { LandscapeChunkStreamer } from '../../src/world/landscape-chunk-streamer';
import { landscapeHeightAt } from '../../src/builders/landscape/landscape.builder';

describe('landscape chunk lifecycle', () => {
  it('materializes only requested chunks, releases resources and regenerates deterministically', () => {
    const input = { ...createDefaultWorldInput(42, 'summer', 'woodland-retreat'), composition: {} };
    const streamer = new LandscapeChunkStreamer(input, createDefaultBuilderRegistry(), 0);
    const first = streamer.landscapeAt(0, 0)!;
    const firstId = first.metadata.id;
    const firstHeight = streamer.heightAt(15, 20);
    const terrain = first.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    let disposed = false;
    terrain.geometry.addEventListener('dispose', () => { disposed = true; });
    expect(streamer.root.children).toHaveLength(1);
    streamer.update(streamer.size, 0, 1000);
    expect(disposed).toBe(true);
    expect(streamer.landscapeAt(0, 0)).toBeUndefined();
    expect(streamer.root.children).toHaveLength(1);
    streamer.update(0, 0, 2000);
    expect(streamer.landscapeAt(0, 0)!.metadata.id).toBe(firstId);
    expect(streamer.heightAt(15, 20)).toBe(firstHeight);
    streamer.dispose();
    expect(streamer.root.children).toHaveLength(0);
  });

  it('matches actual terrain vertices, normals and water cross sections on tile edges', () => {
    const input = { ...createDefaultWorldInput(42, 'summer', 'woodland-retreat'), composition: {} };
    const streamer = new LandscapeChunkStreamer(input, createDefaultBuilderRegistry(), 1);
    const half = streamer.size / 2;
    streamer.update(half - 1, 0, 1000);
    const west = streamer.landscapeAt(0, 0)!;
    const east = streamer.landscapeAt(streamer.size, 0)!;
    const westTerrain = west.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    const eastTerrain = east.getObjectByName('landscape:terrain-surface') as THREE.Mesh;
    const a = westTerrain.geometry.getAttribute('normal');
    const b = eastTerrain.geometry.getAttribute('normal');
    for (let row = 0; row <= 128; row++) {
      const z = -half + (row * streamer.size) / 128;
      expect(landscapeHeightAt(west, half, z)).toBeCloseTo(landscapeHeightAt(east, -half, z), 5);
      const i = row * 129 + 128;
      const j = row * 129;
      expect(a.getX(i)).toBeCloseTo(b.getX(j), 5);
      expect(a.getY(i)).toBeCloseTo(b.getY(j), 5);
      expect(a.getZ(i)).toBeCloseTo(b.getZ(j), 5);
    }
    const westWater = (west.getObjectByName('landscape:river:1') as THREE.Mesh).geometry.getAttribute('position');
    const eastWater = (east.getObjectByName('landscape:river:1') as THREE.Mesh).geometry.getAttribute('position');
    for (let i = 0; i < 2; i++) {
      const end = westWater.count - 2 + i;
      expect(westWater.getX(end)).toBeCloseTo(eastWater.getX(i) + streamer.size, 5);
      expect(westWater.getY(end)).toBeCloseTo(eastWater.getY(i), 5);
      expect(westWater.getZ(end)).toBeCloseTo(eastWater.getZ(i), 5);
    }
    // Also verify the perpendicular edge: there are no river channels at a row boundary.
    streamer.update(0, half - 1, 2000);
    const north = streamer.landscapeAt(0, streamer.size)!;
    for (let col = 0; col <= 128; col++) {
      const x = -half + (col * streamer.size) / 128;
      expect(landscapeHeightAt(west, x, half)).toBeCloseTo(landscapeHeightAt(north, x, -half), 5);
    }
    streamer.dispose();
  });
});
