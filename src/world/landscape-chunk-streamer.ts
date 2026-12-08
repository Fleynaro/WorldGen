import * as THREE from 'three';
import type { BuilderRegistry } from '../core/builders/builder-registry';
import { createBuildContext } from '../core/builders/build-context';
import { ObjectKind } from '../core/schema/common';
import { WorldObject } from '../core/world/world-object';
import { disposeRenderResources } from '../core/world/dispose-render-resources';
import { rootLogger } from '../core/logging/logger';
import { getCaveVolumes, resolveCaveFlight } from '../builders/caves/cave-access';
import { landscapeHeightAt, type LandscapeComposerInput } from '../builders/landscape/landscape.builder';
import { chunkAt, chunkKey, chunkSeed, wantedChunks, type ChunkCoordinate } from './chunk-geography';

type Lifecycle = { beforeUnload?: (chunk: WorldObject) => void };

export function landscapeChunkSize(input: LandscapeComposerInput): number {
  // Larger urban tiles keep the existing district planner and bridge grading local.
  const city = input.composition.city?.settings;
  return city ? Math.max(320, Math.ceil((city.footprint + 120) / 64) * 64) : 320;
}

/** Owns only resident tiles. Every generated object is owned by one tile, with a stable
 * coordinate-derived namespace, and is disposed when it leaves the requested window.
 */
export class LandscapeChunkStreamer {
  readonly root: WorldObject;
  readonly size: number;
  private readonly loaded = new Map<string, WorldObject>();
  private readonly failed = new Set<string>();
  private radius = 1;
  private nextBuildAt = 0;
  private windowKey = '';
  private dirty = false;

  constructor(
    private readonly input: LandscapeComposerInput,
    private readonly registry: BuilderRegistry,
    radius: number,
    private readonly lifecycle: Lifecycle = {},
  ) {
    this.size = landscapeChunkSize(input);
    this.setRadius(radius);
    const first = this.build({ x: 0, z: 0 });
    this.root = new WorldObject({
      ...first.metadata,
      id: 'streamed-world-' + input.seed,
      displayName: 'Streamed World',
      description: 'Resident landscape chunks generated from a shared world seed.',
      propertySchema: first.propertySchema,
      properties: {
        ...first.properties,
        displayName: 'Streamed World',
        description: 'Resident landscape chunks generated from a shared world seed.',
        seed: input.seed,
      },
    });
    this.root.userData.chunkStreaming = true;
    this.root.add(first);
    this.loaded.set('0:0', first);
  }

  setRadius(radius: number): void {
    const next = Math.max(0, Math.min(2, Math.round(Number.isFinite(radius) ? radius : 1)));
    if (this.radius !== next) this.dirty = true;
    this.radius = next;
  }

  get status(): string {
    return `${this.loaded.size} / ${(2 * this.radius + 1) ** 2} chunks · ${this.size} units each${this.failed.size ? ' · ' + this.failed.size + ' failed' : ''}`;
  }

  get viewDistance(): number {
    return (this.radius + 0.5) * this.size;
  }

  private build(coordinate: ChunkCoordinate): WorldObject {
    const seed = chunkSeed(this.input.seed, coordinate);
    const key = chunkKey(coordinate);
    const composition = { ...this.input.composition };
    const forest = composition.forest;
    if (forest) {
      const ratio = (this.size / this.input.width) ** 2;
      composition.forest = {
        ...forest,
        settings: { ...forest.settings, treeCount: Math.max(20, Math.round(forest.settings.treeCount * ratio)) },
      };
    }
    const chunk = this.registry.resolve({
      id: 'world.landscape-composer',
      outputType: ObjectKind.Landscape,
    }).build({
      ...this.input,
      seed,
      width: this.size,
      composition,
      streaming: { worldSeed: this.input.seed, originX: coordinate.x * this.size, originZ: coordinate.z * this.size },
    }, createBuildContext(seed, 'world/chunk/' + key, this.registry));
    chunk.position.set(coordinate.x * this.size, 0, coordinate.z * this.size);
    chunk.name = 'chunk:' + key;
    chunk.userData.chunkCoordinate = coordinate;
    return chunk;
  }

  /** At most one new tile per call. The current tile has priority over queued neighbors.
   * A synchronous legacy builder may still take longer than one render frame.
   */
  update(x: number, z: number, now: number): boolean {
    const center = chunkAt(x, z, this.size);
    const centerKey = chunkKey(center);
    const signature = centerKey + '/' + this.radius;
    const wanted = wantedChunks(x, z, this.size, this.radius);
    const keys = new Set(wanted.map(chunkKey));
    let changed = this.dirty;
    this.dirty = false;
    if (this.windowKey !== signature) {
      this.windowKey = signature;
      for (const [key, chunk] of this.loaded) {
        if (keys.has(key)) continue;
        this.lifecycle.beforeUnload?.(chunk);
        this.root.remove(chunk);
        disposeRenderResources(chunk);
        this.loaded.delete(key);
        changed = true;
      }
      for (const key of this.failed) if (!keys.has(key)) this.failed.delete(key);
    }
    const missing = wanted.find((coordinate) => {
      const key = chunkKey(coordinate);
      return !this.loaded.has(key) && !this.failed.has(key);
    });
    if (!missing || (now < this.nextBuildAt && chunkKey(missing) !== centerKey)) return changed;
    const key = chunkKey(missing);
    try {
      const chunk = this.build(missing);
      this.root.add(chunk);
      this.loaded.set(key, chunk);
      changed = true;
    } catch (error) {
      this.failed.add(key);
      changed = true;
      rootLogger.error({ err: error, chunk: key }, 'Chunk generation failed');
    }
    this.nextBuildAt = now + 120;
    return changed;
  }

  landscapeAt(x: number, z: number): WorldObject | undefined {
    return this.loaded.get(chunkKey(chunkAt(x, z, this.size)));
  }

  heightAt(x: number, z: number): number | undefined {
    const chunk = this.landscapeAt(x, z);
    return chunk ? landscapeHeightAt(chunk, x - chunk.position.x, z - chunk.position.z) : undefined;
  }

  resolveFlight(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
    const chunk = this.landscapeAt(to.x, to.z);
    // Do not let a player fall into a tile that has not finished generating.
    if (!chunk) {
      const destination = chunkAt(to.x, to.z, this.size);
      const key = chunkKey(destination);
      if (!this.failed.has(key)) {
        try {
          const next = this.build(destination);
          this.root.add(next);
          this.loaded.set(key, next);
          // The next frame reconciles the window with the new camera position.
          this.windowKey = '';
          this.dirty = true;
          return this.resolveFlight(from, to);
        } catch (error) {
          this.failed.add(key);
          this.dirty = true;
          rootLogger.error({ err: error, chunk: key }, 'Flight destination generation failed');
        }
      }
      return from.clone();
    }
    const localFrom = from.clone().sub(chunk.position);
    const localTo = to.clone().sub(chunk.position);
    if (getCaveVolumes(chunk).length) return resolveCaveFlight(chunk, localFrom, localTo).add(chunk.position);
    localTo.y = Math.max(localTo.y, landscapeHeightAt(chunk, localTo.x, localTo.z) + 2.5);
    return localTo.add(chunk.position);
  }

  dispose(): void {
    for (const chunk of this.loaded.values()) {
      this.root.remove(chunk);
      disposeRenderResources(chunk);
    }
    this.loaded.clear();
    this.failed.clear();
  }
}
