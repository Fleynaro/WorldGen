import * as THREE from 'three';
import { createRandom, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { AnchorKind } from '../../core/world/anchor';
import { WorldObject } from '../../core/world/world-object';
import { getTerrainData, landscapeHeightAt } from '../landscape/landscape.builder';
import { CaveInputSchema, CavePropertiesSchema, type CaveInput } from './cave.schema';
import {
  createCavePlan,
  rasterizeCave,
  volumeCells,
  cellKey,
  type CaveVolume,
  type Chamber,
} from './cave-plan';
import { createCaveGeometry } from './cave-mesh';

type Opening = { ix: number; iz: number; span: number; x: number; z: number; half: number };

function distanceToSegment(
  x: number,
  z: number,
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const length = dx * dx + dz * dz;
  const t = length ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length)) : 0;
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

/** Remove complete original grid cells without invalidating the height-query vertex layout. */
export function cutTerrainOpenings(geometry: THREE.PlaneGeometry, openings: readonly Opening[]): void {
  const segments = geometry.parameters.widthSegments;
  const row = segments + 1;
  const source = geometry.getIndex();
  if (!source) throw new Error('Cave generation requires indexed grid terrain.');
  const indices: number[] = [];
  for (let i = 0; i < source.count; i += 3) {
    const a = source.getX(i),
      b = source.getX(i + 1),
      c = source.getX(i + 2);
    const x = Math.min(a % row, b % row, c % row);
    const z = Math.min(Math.floor(a / row), Math.floor(b / row), Math.floor(c / row));
    if (!openings.some((o) => x >= o.ix && x < o.ix + o.span && z >= o.iz && z < o.iz + o.span))
      indices.push(a, b, c);
  }
  // Openings are confined to the tile interior. Preserve the canonical seam normals
  // computed by the streamed terrain builder when the interior index buffer changes.
  const normal = geometry.getAttribute('normal');
  const border: { index: number; x: number; y: number; z: number }[] = [];
  for (let index = 0; index < normal.count; index++) {
    const x = index % row;
    const z = Math.floor(index / row);
    if (x === 0 || z === 0 || x === segments || z === segments)
      border.push({ index, x: normal.getX(index), y: normal.getY(index), z: normal.getZ(index) });
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const updated = geometry.getAttribute('normal');
  for (const entry of border) updated.setXYZ(entry.index, entry.x, entry.y, entry.z);
}

function chamberFloor(volume: CaveVolume, chamber: Chamber): number {
  const x = Math.floor((chamber.center[0] - volume.originX) / volume.step);
  const z = Math.floor((chamber.center[2] - volume.originZ) / volume.step);
  const cells = volumeCells(volume);
  const bottom = Math.floor((chamber.center[1] - chamber.radius - volume.top) / volume.step);
  for (let y = bottom; y < Math.ceil((chamber.center[1] - volume.top) / volume.step); y++)
    if (cells.has(cellKey(x, y, z))) return volume.top + y * volume.step + 0.35 * volume.step;
  return chamber.center[1] - chamber.radius * 0.6;
}

/** Find the open vertical interval at an off-center decoration site. */
function chamberColumn(volume: CaveVolume, x: number, y: number, z: number): [number, number] | undefined {
  const ix = Math.floor((x - volume.originX) / volume.step);
  const iz = Math.floor((z - volume.originZ) / volume.step);
  const middle = Math.floor((y - volume.top) / volume.step);
  const cells = volumeCells(volume);
  if (!cells.has(cellKey(ix, middle, iz))) return;
  let bottom = middle,
    top = middle;
  while (cells.has(cellKey(ix, bottom - 1, iz))) bottom--;
  while (cells.has(cellKey(ix, top + 1, iz))) top++;
  return [volume.top + bottom * volume.step, volume.top + (top + 1) * volume.step];
}

export const caveBuilder = defineBuilder<CaveInput, WorldObject>({
  id: 'caves.network',
  name: 'Underground cave networks',
  description:
    'Carves real surface openings into seeded underground mazes with connected natural chambers and buried ruins.',
  builderType: BuilderKind.Landscape,
  outputType: ObjectKind.Cave,
  inputSchema: CaveInputSchema,
  preview: {
    mode: 'on-demand',
    reason: 'Builds a volumetric underground mesh and modifies the supplied terrain fixture.',
  },
  build(rawInput, context) {
    const input = CaveInputSchema.parse(rawInput, 'caves.input');
    const landscape = input.landscape;
    const terrain = landscape.children.find((child) => child.name === 'landscape:terrain-surface');
    if (!(terrain instanceof THREE.Mesh) || !(terrain.geometry instanceof THREE.PlaneGeometry))
      throw new TypeError('Caves require a generated indexed landscape.');
    if (landscape.userData.caveVolumes !== undefined)
      throw new Error('Generate caves once per terrain; regenerate the landscape to change their settings.');
    const geometry = terrain.geometry;
    const width = geometry.parameters.width,
      segments = geometry.parameters.widthSegments;
    const terrainStep = width / segments;
    const span = Math.max(1, Math.round(5 / terrainStep));
    const subdivision = Math.max(1, Math.ceil(terrainStep / 1.15));
    const step = terrainStep / subdivision;
    const half = (span * terrainStep) / 2;
    const random = createRandom(input.seed);
    const data = getTerrainData(landscape);
    const trails = landscape.userData.trailRoutes as { x: number; z: number }[][] | undefined;
    const occupied = landscape.anchors.filter(
      (a) => a.type === AnchorKind.BuildingSite && a.tags.includes('occupied'),
    );
    const extent = Math.floor(Math.round(input.mazeSize) / 2) * input.spacing + 9;
    const name = 'Underground cave networks';
    const world = new WorldObject({
      id: stableId(context, 'caves'),
      objectType: ObjectKind.Cave,
      displayName: name,
      description: 'Connected underground chambers and natural tunnels with open surface shafts.',
      builderId: 'caves.network',
      seed: input.seed,
      propertySchema: CavePropertiesSchema,
      properties: {
        displayName: name,
        description: 'Seeded underground cave graph.',
        systemCount: 0,
        chamberCount: 0,
        passageCount: 0,
      },
    });
    const openings: Opening[] = [];
    const volumes: CaveVolume[] = [];
    const plans = [];
    const rockMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.98,
      side: THREE.DoubleSide,
    });
    const entranceStone = new THREE.MeshStandardMaterial({ color: '#777467', roughness: 0.95 });
    const crystalMaterial = new THREE.MeshStandardMaterial({
      color: '#6d9d90',
      emissive: '#276d65',
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const height = (x: number, z: number) => landscapeHeightAt(landscape, x, z);

    function candidate(ix: number, iz: number): Opening | undefined {
      const x = -width / 2 + (ix + span / 2) * terrainStep;
      const z = -width / 2 + (iz + span / 2) * terrainStep;
      if (Math.max(Math.abs(x), Math.abs(z)) + extent + terrainStep > width / 2) return;
      if (openings.some((o) => Math.abs(o.x - x) < extent * 2 && Math.abs(o.z - z) < extent * 2)) return;
      const margin = half * Math.SQRT2 + 5;
      if (
        data.rivers.some((river) =>
          river.points.some(
            (p, i) => i > 0 && distanceToSegment(x, z, river.points[i - 1]!, p) < river.width * 1.35 + margin,
          ),
        )
      )
        return;
      if (data.clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + margin)) return;
      if (
        trails?.some((route) =>
          route.some((p, i) => i > 0 && distanceToSegment(x, z, route[i - 1]!, p) < margin + 5),
        )
      )
        return;
      if (
        occupied.some(
          (a) =>
            Math.hypot(x - a.position[0], z - a.position[2]) <
            margin + (a.shape.kind === 'box' ? Math.hypot(a.shape.size[0], a.shape.size[2]) / 2 : 12),
        )
      )
        return;
      return { ix, iz, span, x, z, half };
    }

    for (let index = 0; input.enabled && index < Math.round(input.count); index++) {
      // Prefer dry high ground, but allow a forest sinkhole when a mountain is unavailable.
      let best: Opening | undefined;
      let bestScore = -Infinity;
      for (let attempt = 0; attempt < 900; attempt++) {
        const o = candidate(random.integer(0, segments - span), random.integer(0, segments - span));
        if (!o) continue;
        const score = height(o.x, o.z) + random.range(0, 9);
        if (score > bestScore) {
          best = o;
          bestScore = score;
        }
      }
      if (!best) {
        context.logger.warn({ index, extent }, 'No safe cave entrance found for this network');
        break;
      }
      const opening = best;
      const originX = -width / 2 + opening.ix * terrainStep;
      const originZ = -width / 2 + opening.iz * terrainStep;
      // Use the minimum original triangle vertex height across the entire underground footprint.
      // This guarantees rock cover even where the maze crosses under a river.
      let minimum = Infinity;
      const range = Math.ceil(extent / terrainStep) + 2;
      const positions = geometry.getAttribute('position');
      for (let z = Math.max(0, opening.iz - range); z <= Math.min(segments, opening.iz + span + range); z++)
        for (let x = Math.max(0, opening.ix - range); x <= Math.min(segments, opening.ix + span + range); x++)
          minimum = Math.min(minimum, positions.getY(z * (segments + 1) + x));
      const top = minimum - 3;
      const plan = createCavePlan(
        random,
        input.mazeSize,
        input.spacing,
        input.depth,
        top,
        opening.x,
        opening.z,
        input.loopDensity,
        input.dungeon,
      );
      const volume = rasterizeCave(plan, originX, originZ, top, step, span * subdivision);
      const mesh = new THREE.Mesh(createCaveGeometry(volume, height), rockMaterial);
      mesh.name = 'caves:rock-shell:' + index;
      mesh.receiveShadow = true;
      world.add(mesh);
      openings.push(opening);
      volumes.push(volume);
      plans.push(plan);
      const entryY = height(opening.x, opening.z);
      const entry = [opening.x, entryY, opening.z] as const;
      for (const owner of [landscape, world])
        owner.addAnchor({
          id: owner.metadata.id + ':cave-entrance-' + index,
          name: 'Cave entrance ' + (index + 1),
          type: AnchorKind.Portal,
          description: 'Open rock shaft leading from the surface into the connected underground maze.',
          position: entry,
          shape: { kind: 'box', size: [half * 2, 0.5, half * 2] },
          visible: false,
          tags: ['cave', 'entrance', 'avoid-vegetation', 'underground'],
        });
      // Irregular stones mark the opening from the surface without covering it.
      for (let side = 0; side < 4; side++)
        for (let j = 0; j < 3; j++) {
          const along = (j - 1) * half * 0.68;
          const offset = half + 0.65;
          const x = opening.x + (side === 0 ? -offset : side === 1 ? offset : along);
          const z = opening.z + (side === 2 ? -offset : side === 3 ? offset : along);
          const stone = new THREE.Mesh(
            new THREE.DodecahedronGeometry(random.range(0.5, 0.95), 0),
            entranceStone,
          );
          stone.position.set(x, height(x, z) + 0.25, z);
          stone.scale.set(random.range(0.9, 1.4), random.range(0.6, 1.05), random.range(0.9, 1.3));
          stone.rotation.set(random.next(), random.next() * 6, random.next());
          world.add(stone);
        }
      let dungeonRoom = 0;
      for (let i = 0; i < plan.chambers.length; i++) {
        const chamber = plan.chambers[i]!;
        const [x, y, z] = chamber.center;
        const floor = chamberFloor(volume, chamber);
        world.addAnchor({
          id: world.metadata.id + ':room-' + index + '-' + i,
          name: 'Cave ' + (index + 1) + ' chamber ' + (i + 1),
          type: AnchorKind.InteriorFloor,
          description: 'Connected underground room with a local floor datum and space for future content.',
          position: [x, floor, z],
          shape: { kind: 'point' },
          visible: false,
          tags: ['cave', 'chamber', ...(chamber.dungeon ? ['dungeon'] : [])],
        });
        if (chamber.dungeon && input.dungeon && context.registry) {
          const ruin = context.registry
            .resolve({
              id: input.dungeonBuilderId,
              builderType: BuilderKind.Structure,
              outputType: ObjectKind.Dungeon,
            })
            .build(
              {
                seed: random.integer(0, 0x7fffffff),
                size: 4.5,
                variant: dungeonRoom === 0 ? 'shrine' : dungeonRoom % 2 ? 'crypt' : 'hall',
              },
              context.child('dungeon-' + index + '-' + i),
            );
          dungeonRoom++;
          ruin.position.set(x, floor, z);
          world.add(ruin);
        } else if (i % 3 === 0) {
          for (let j = 0; j < 3; j++) {
            const crystal = new THREE.Mesh(
              new THREE.OctahedronGeometry(random.range(0.2, 0.44)),
              crystalMaterial,
            );
            crystal.position.set(x + 1.45 + j * 0.32, floor + 0.45, z + 0.7);
            crystal.scale.y = random.range(1.5, 2.8);
            crystal.rotation.z = random.range(-0.35, 0.35);
            world.add(crystal);
          }
        }
        if (!chamber.dungeon && i !== plan.entrance && i % 2 === 0) {
          // Mineral formations are kept off the chamber centerline and sized by local clearance.
          for (const hanging of [false, true]) {
            const angle = random.range(0, Math.PI * 2);
            const px = x + Math.cos(angle) * chamber.radius * 0.53;
            const pz = z + Math.sin(angle) * chamber.radius * 0.53;
            const interval = chamberColumn(volume, px, y, pz);
            if (!interval || interval[1] - interval[0] < 3.5) continue;
            const length = Math.min(random.range(0.65, 1.9), (interval[1] - interval[0]) * 0.23);
            const radius = random.range(0.17, 0.43);
            const profile = [new THREE.Vector2(radius, 0)];
            for (let ring = 1; ring < 6; ring++) {
              const t = ring / 6;
              profile.push(new THREE.Vector2(radius * (1 - t) * random.range(0.75, 1.12), length * t));
            }
            profile.push(new THREE.Vector2(0, length));
            const formation = new THREE.Mesh(new THREE.LatheGeometry(profile, 10), entranceStone);
            formation.name = hanging ? 'cave:stalactite' : 'cave:stalagmite';
            formation.position.set(px, hanging ? interval[1] + 0.08 : interval[0] - 0.08, pz);
            if (hanging) formation.rotation.z = Math.PI;
            world.add(formation);
          }
        }
        // A small fixed light budget avoids adding a point light to every chamber.
        if (i === plan.entrance || (chamber.dungeon && dungeonRoom === 1)) {
          const light = new THREE.PointLight(chamber.dungeon ? '#f4c68b' : '#b5e8d9', 45, 17, 2);
          light.position.set(x, y + 1, z);
          world.add(light);
        }
      }
      world.properties.chamberCount = Number(world.properties.chamberCount) + plan.chambers.length;
      world.properties.passageCount = Number(world.properties.passageCount) + plan.passages.length;
      context.logger.info(
        {
          index,
          entrance: entry,
          chambers: plan.chambers.length,
          passages: plan.passages.length,
          voxels: volume.cells.length,
        },
        'Underground network generated',
      );
    }
    if (openings.length) cutTerrainOpenings(geometry, openings);
    landscape.userData.caveVolumes = volumes;
    world.userData.cavePlans = plans;
    world.properties.systemCount = volumes.length;
    landscape.add(world);
    return world;
  },
});
