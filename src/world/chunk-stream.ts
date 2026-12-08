import * as THREE from 'three';
import { createBuildContext, stableId, type BuildContext } from '../core/builders/build-context';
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
  private requested: ChunkAddress | undefined;
  private job: { address: ChunkAddress; context: BuildContext; stages: Generator<WorldObject, WorldObject, void>; partial?: WorldObject } | undefined;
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
  get pendingCount(): number { return this.pending.length + (this.job ? 1 : 0); }
  get chunkSize(): number { return this.size; }

  setRenderDistance(value: number): void {
    const next = Math.max(0, Math.min(MAX_RENDER_DISTANCE, Math.round(value)));
    if (!Number.isFinite(next) || next === this.distance) return;
    this.distance = next;
    this.centerKey = '';
  }

  private cancelJob(): void {
    if (!this.job) return;
    this.job.stages.return(this.job.partial ?? this.root);
    if (this.job.partial) disposeRenderResources(this.job.partial);
    this.job = undefined;
  }

  private publish(address: ChunkAddress, chunk: WorldObject): void {
    chunk.position.set(address.x * this.size, 0, address.z * this.size);
    this.loaded.set(chunkKey(address), chunk);
    this.root.add(chunk);
    this.root.updateMatrixWorld(true);
  }

  /** Reconcile residency, then advance one builder stage. A radius-zero flight can
   * request the next tile before crossing; that temporary prefetch is released
   * if the camera changes direction. Only complete chunks enter the scene. */
  update(x: number, z: number, eager = false): boolean {
    const center = chunkAt(x, z, this.size);
    const requested = this.requested;
    this.requested = undefined;
    const key = chunkKey(center) + ':' + (requested ? chunkKey(requested) : '');
    let changed = false;
    if (key !== this.centerKey) {
      this.centerKey = key;
      const desired = chunkNeighborhood(center, this.distance);
      if (requested && chunkKey(requested) !== chunkKey(center)) {
        const index = desired.findIndex((address) => chunkKey(address) === chunkKey(requested));
        if (index >= 0) desired.splice(index, 1);
        desired.splice(1, 0, requested);
      }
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
      if (this.job && (!keys.has(chunkKey(this.job.address)) ||
        (requested && chunkKey(this.job.address) !== chunkKey(requested) && !this.loaded.has(chunkKey(requested))))) {
        this.cancelJob();
      }
      this.pending = desired.filter((address) =>
        !this.loaded.has(chunkKey(address)) && !this.failed.has(chunkKey(address)) &&
        (!this.job || chunkKey(this.job.address) !== chunkKey(address)));
    }

    if (!this.job) {
      const next = this.pending.shift();
      if (!next) return changed;
      const id = chunkKey(next);
      const context = createBuildContext(this.input.seed, 'chunk/' + id, this.registry, next);
      try {
        const builder = this.registry.resolve({ id: 'world.landscape-composer', outputType: ObjectKind.Landscape });
        if (eager || !builder.buildStages) {
          this.publish(next, builder.build(this.input, context));
          return true;
        }
        this.job = { address: next, context, stages: builder.buildStages(this.input, context) };
      } catch (error) {
        this.failed.add(id);
        context.logger.error({ err: error, chunk: id }, 'Chunk generation failed');
        return changed;
      }
    }

    const job = this.job;
    if (!job) return changed;
    try {
      const stage = job.stages.next();
      if (!stage.done) {
        job.partial = stage.value;
        return changed;
      }
      this.publish(job.address, stage.value);
      this.job = undefined;
      return true;
    } catch (error) {
      this.failed.add(chunkKey(job.address));
      job.context.logger.error({ err: error, chunk: chunkKey(job.address) }, 'Chunk stage failed');
      this.cancelJob();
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
    if (!chunk) {
      this.requested = chunkAt(to.x, to.z, this.size);
      return from;
    }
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
    this.cancelJob();
    this.pending = [];
    this.requested = undefined;
    this.loaded.clear();
    this.failed.clear();
  }
}
