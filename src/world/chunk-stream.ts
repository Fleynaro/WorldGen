import * as THREE from 'three';
import { createBuildContext, stableId } from '../core/builders/build-context';
import type { BuilderRegistry } from '../core/builders/builder-registry';
import { BaseObjectPropertiesSchema, ObjectKind } from '../core/schema/common';
import { WorldObject } from '../core/world/world-object';
import { disposeRenderResources } from '../core/world/dispose-render-resources';
import { landscapeHeightAt, type LandscapeComposerInput } from '../builders/landscape/landscape.builder';
import { getCaveVolumes, resolveCaveFlight } from '../builders/caves/cave-access';
import type { CavePlan } from '../builders/caves/cave-plan';
import { chunkAt, chunkKey, chunkNeighborhood, type ChunkAddress } from './chunk-address';

export const DEFAULT_RENDER_DISTANCE = 1;
export const MAX_RENDER_DISTANCE = 2;

/** Owns only resident chunks. No unbounded map of generated meshes or plans is kept. */
export class ChunkStream {
  readonly root: WorldObject;
  private readonly loaded = new Map<string, WorldObject>();
  private readonly failed = new Set<string>();
  private centerKey = '';
  private distance = DEFAULT_RENDER_DISTANCE;
  private pending: ChunkAddress[] = [];
  private readonly size: number;

  constructor(
    private readonly input: LandscapeComposerInput,
    private readonly registry: BuilderRegistry,
    private readonly beforeUnload: (chunk: WorldObject) => void = () => undefined,
  ) {
    this.size = input.width;
    const context = createBuildContext(input.seed, 'stream-world', registry);
    this.root = new WorldObject({
      id: stableId(context, 'root'),
      objectType: ObjectKind.Landscape,
      displayName: 'Streamed World',
      description: 'A deterministic world composed of resident landscape chunks.',
      builderId: 'world.landscape-composer',
      seed: input.seed,
      propertySchema: BaseObjectPropertiesSchema,
      properties: { displayName: 'Streamed World', description: 'Only nearby chunks are generated and retained.' },
    });
  }

  get loadedCount(): number { return this.loaded.size; }
  get pendingCount(): number { return this.pending.length; }

  setRenderDistance(value: number): void {
    const next = Math.max(0, Math.min(MAX_RENDER_DISTANCE, Math.round(value)));
    if (!Number.isFinite(next) || next === this.distance) return;
    this.distance = next;
    this.centerKey = '';
  }

  /** Reconcile the desired set on movement, then perform at most one synchronous builder job.
   * Work is nearest-first and obsolete jobs are removed before they ever allocate geometry.
   */
  update(x: number, z: number): boolean {
    const center = chunkAt(x, z, this.size);
    const key = chunkKey(center);
    let changed = false;
    if (key !== this.centerKey) {
      this.centerKey = key;
      const desired = chunkNeighborhood(center, this.distance);
      const keys = new Set(desired.map(chunkKey));
      for (const [id, chunk] of this.loaded) {
        if (keys.has(id)) continue;
        this.beforeUnload(chunk);
        chunk.removeFromParent();
        disposeRenderResources(chunk);
        this.loaded.delete(id);
        changed = true;
      }
      for (const id of this.failed) if (!keys.has(id)) this.failed.delete(id);
      this.pending = desired.filter((address) => !this.loaded.has(chunkKey(address)) && !this.failed.has(chunkKey(address)));
    }
    const next = this.pending.shift();
    if (!next) return changed;
    const id = chunkKey(next);
    const context = createBuildContext(this.input.seed, 'chunk/' + id, this.registry, next);
    try {
      const chunk = this.registry.resolve({ id: 'world.landscape-composer', outputType: ObjectKind.Landscape })
        .build(this.input, context);
      chunk.position.set(next.x * this.size, 0, next.z * this.size);
      this.loaded.set(id, chunk);
      this.root.add(chunk);
      this.root.updateMatrixWorld(true);
      return true;
    } catch (error) {
      this.failed.add(id);
      context.logger.error({ err: error, chunk: id }, 'Chunk generation failed');
      return changed;
    }
  }

  private chunkFor(x: number, z: number): WorldObject | undefined {
    return this.loaded.get(chunkKey(chunkAt(x, z, this.size)));
  }

  heightAt(x: number, z: number): number | undefined {
    const chunk = this.chunkFor(x, z);
    return chunk ? landscapeHeightAt(chunk, x - chunk.position.x, z - chunk.position.z) : undefined;
  }

  resolveFlight(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
    const chunk = this.chunkFor(to.x, to.z);
    // Do not enter ungenerated ground, including when generation failed.
    if (!chunk) return from;
    if (chunk === this.chunkFor(from.x, from.z) && getCaveVolumes(chunk).length) {
      return resolveCaveFlight(chunk, from.clone().sub(chunk.position), to.clone().sub(chunk.position)).add(chunk.position);
    }
    const ground = this.heightAt(to.x, to.z);
    if (ground !== undefined) to.y = Math.max(to.y, ground + 2.5);
    return to;
  }

  caveEntrance(x: number, z: number): { position: THREE.Vector3; target: THREE.Vector3 } | undefined {
    const chunks = [...this.loaded.values()].sort((a, b) =>
      Math.hypot(a.position.x - x, a.position.z - z) - Math.hypot(b.position.x - x, b.position.z - z));
    for (const chunk of chunks) {
      const cave = chunk.children.find((child) => child instanceof WorldObject && child.metadata.objectType === ObjectKind.Cave);
      const plan = (cave?.userData.cavePlans as CavePlan[] | undefined)?.[0];
      if (!plan) continue;
      const entry = plan.chambers[plan.entrance]!;
      const edge = plan.passages.find(([a, b]) => a === plan.entrance || b === plan.entrance);
      const next = edge ? plan.chambers[edge[0] === plan.entrance ? edge[1] : edge[0]]! : entry;
      return {
        position: new THREE.Vector3(...entry.center).add(chunk.position),
        target: new THREE.Vector3(...next.center).add(chunk.position),
      };
    }
    return undefined;
  }

  /** Root disposal is owned by the editor; drop references and cancel queued work. */
  close(): void {
    this.pending = [];
    this.loaded.clear();
    this.failed.clear();
  }
}
