import * as THREE from 'three';
import { BuilderKind, ObjectKind, BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind, meshSurface } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import { schema } from '../../../core/schema/schema';
import { getTerrainData, landscapeHeightAt, landscapeWaterLevel } from '../../landscape/landscape.builder';
import {
  createCityPlan,
  connectCityDistrict,
  findRiverCrossings,
  type CityPlan,
  type CityPoint,
  type CityRoadRoute,
} from '../city-plan';
import {
  JUNCTION_TRIM,
  SIDEWALK_WIDTH,
  pointKey,
  polylineLengths,
  roadHalfWidth,
  samplePolyline,
} from '../city-geometry';
import {
  addLaneMarkings,
  addRoadSurface,
  crossPoint,
  makeMesh,
  roadMaterials,
  ROAD_SURFACE_OFFSET,
  SIDEWALK_RISE,
  type RoadMaterials,
  type RoadProfile,
  type RoadSample,
} from './road-surface';
import { CityRoadNetworkInputSchema, type CityRoadNetworkInput } from './road-network.schema';

const CityRoadPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    routeCount: schema.field(
      'Routes',
      'Number of generated street routes.',
      schema.number({ description: 'Street route count.' }),
    ),
    junctionCount: schema.field(
      'Junctions',
      'Number of significant road junctions and roundabouts.',
      schema.number({ description: 'Junction count.' }),
    ),
    bridgeCount: schema.field(
      'River bridges',
      'Number of road bridges placed across rivers.',
      schema.number({ description: 'Bridge count.' }),
    ),
  },
  'City street network overview.',
);

type Junction = {
  readonly point: CityPoint;
  readonly arms: { sample: RoadSample; width: number }[];
  elevation: number;
};

function groundAcross(
  landscape: WorldObject,
  point: CityPoint,
  nx: number,
  nz: number,
  half: number,
): number {
  let height = -Infinity;
  const steps = Math.max(2, Math.ceil((half * 2) / 1.2));
  for (let i = 0; i <= steps; i++) {
    const offset = ((i / steps) * 2 - 1) * half;
    height = Math.max(height, landscapeHeightAt(landscape, point.x + nx * offset, point.z + nz * offset));
  }
  return height;
}

/** The complete route supplies the tangent even when its mesh is split at a bridge seam. */
function buildProfile(
  landscape: WorldObject,
  route: CityRoadRoute,
  junctions: Map<string, Junction>,
): RoadProfile {
  const lengths = polylineLengths(route.points);
  const length = lengths.at(-1)!;
  const trim = Math.min(JUNCTION_TRIM, length * 0.32);
  const startTrim = route.points[0]!.boundary ? 0 : trim;
  const endTrim = route.points.at(-1)!.boundary ? 0 : trim;
  const usable = length - startTrim - endTrim;
  const count = Math.max(2, Math.ceil(usable / 1.8));
  const rivers = getTerrainData(landscape).rivers;
  const samples: RoadSample[] = Array.from({ length: count + 1 }, (_, i) => {
    const distance = startTrim + (i / count) * usable;
    const p = samplePolyline(route.points, lengths, distance);
    const before = samplePolyline(route.points, lengths, Math.max(0, distance - 0.8));
    const after = samplePolyline(route.points, lengths, Math.min(length, distance + 0.8));
    const norm = Math.hypot(after.x - before.x, after.z - before.z) || 1;
    const normalX = -(after.z - before.z) / norm;
    const normalZ = (after.x - before.x) / norm;
    const ground = groundAcross(landscape, p, normalX, normalZ, roadHalfWidth(route));
    const fade = Math.min(1, Math.min(
      startTrim ? (i * usable) / count / 4 : 1,
      endTrim ? ((count - i) * usable) / count / 4 : 1,
    ));
    return {
      x: p.x,
      z: p.z,
      normalX,
      normalZ,
      groundElevation: landscapeHeightAt(landscape, p.x, p.z),
      elevation: ground + ROAD_SURFACE_OFFSET,
      sidewalkOffset: SIDEWALK_RISE * fade,
    };
  });
  // Reserve the banks as well as the water channel. Both carriageway and sidewalks cross together.
  const { wetSamples: wet, crossings } = findRiverCrossings(
    samples,
    rivers.map((r) => ({ ...r, width: r.width * 1.6 })),
    route.width,
    SIDEWALK_WIDTH + 0.7,
  );
  for (const crossing of crossings) {
    const first = Math.max(0, crossing.startIndex - 1);
    const last = Math.min(samples.length - 1, crossing.endIndex + 1);
    const a = samples[first]!;
    const b = samples[last]!;
    for (let i = first; i <= last; i++) {
      const row = samples[i]!;
      const t = (i - first) / Math.max(1, last - first);
      const bankLine = THREE.MathUtils.lerp(a.elevation, b.elevation, t);
      // A gentle elevated deck never follows the submerged terrain down into the channel.
      row.elevation = Math.max(row.elevation, bankLine, landscapeWaterLevel(landscape) + 1.5);
    }
  }
  const begin = junctions.get(pointKey(route.points[0]!))!;
  const end = junctions.get(pointKey(route.points.at(-1)!))!;
  begin.arms.push({ sample: samples[0]!, width: route.width });
  end.arms.push({ sample: samples.at(-1)!, width: route.width });
  begin.elevation = Math.max(begin.elevation, samples[0]!.elevation);
  end.elevation = Math.max(end.elevation, samples.at(-1)!.elevation);
  return { route, samples, wet, crossings };
}

/** Monotone height propagation enforces shared junction elevations and a maximum rise/run.
 * Heights only increase, so every road remains above its sampled support terrain.
 */
function gradeProfiles(profiles: readonly RoadProfile[], junctions: Map<string, Junction>): void {
  const grade = 0.1;
  const propagate = (a: RoadSample, b: RoadSample): boolean => {
    const height = a.elevation - grade * Math.hypot(a.x - b.x, a.z - b.z);
    if (height <= b.elevation + 1e-6) return false;
    b.elevation = height;
    return true;
  };
  for (let pass = 0; pass <= junctions.size; pass++) {
    let changed = false;
    for (const { samples, route } of profiles) {
      const a = junctions.get(pointKey(route.points[0]!))!;
      const b = junctions.get(pointKey(route.points.at(-1)!))!;
      samples[0]!.elevation = Math.max(samples[0]!.elevation, a.elevation);
      samples.at(-1)!.elevation = Math.max(samples.at(-1)!.elevation, b.elevation);
      for (let i = 1; i < samples.length; i++) changed = propagate(samples[i - 1]!, samples[i]!) || changed;
      for (let i = samples.length - 2; i >= 0; i--)
        changed = propagate(samples[i + 1]!, samples[i]!) || changed;
      if (samples[0]!.elevation > a.elevation + 1e-6) {
        a.elevation = samples[0]!.elevation;
        changed = true;
      }
      if (samples.at(-1)!.elevation > b.elevation + 1e-6) {
        b.elevation = samples.at(-1)!.elevation;
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (const { route, samples } of profiles) {
    samples[0]!.elevation = junctions.get(pointKey(route.points[0]!))!.elevation;
    samples.at(-1)!.elevation = junctions.get(pointKey(route.points.at(-1)!))!.elevation;
  }
}

function hull(points: THREE.Vector3[]): THREE.Vector3[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const half = (list: THREE.Vector3[]) => {
    const result: THREE.Vector3[] = [];
    for (const p of list) {
      while (result.length >= 2 && cross(result.at(-2)!, result.at(-1)!, p) <= 1e-7) result.pop();
      result.push(p);
    }
    return result;
  };
  return [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)];
}

function addJunction(
  root: WorldObject,
  landscape: WorldObject,
  junction: Junction,
  materials: RoadMaterials,
  index: number,
): void {
  const makePatch = (extra: number, y: number, material: THREE.Material, suffix: string) => {
    const corners: THREE.Vector3[] = [];
    const radius = Math.max(...junction.arms.map((arm) => arm.width / 2)) + extra;
    // Small central hull closes elbows and dead ends; arm mouths supply exact seam vertices.
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      corners.push(
        new THREE.Vector3(
          junction.point.x + Math.cos(angle) * radius,
          y,
          junction.point.z + Math.sin(angle) * radius,
        ),
      );
    }
    for (const arm of junction.arms)
      for (const side of [-1, 1]) {
        const p = crossPoint(arm.sample, side * (arm.width / 2 + extra));
        p.y = y;
        corners.push(p);
      }
    const polygon = hull(corners);
    const indices: number[] = [];
    for (let i = 1; i + 1 < polygon.length; i++) indices.push(0, i + 1, i);
    const mesh = makeMesh(
      'city-junction:' + index + ':' + suffix,
      polygon.flatMap((p) => p.toArray()),
      indices,
      material,
    );
    root.add(mesh);
    return mesh;
  };
  // Concrete underlay avoids curb lines and competing lane paint inside the intersection.
  const paving = makePatch(SIDEWALK_WIDTH, junction.elevation, materials.junctionPaving, 'paving');
  // Close the raised intersection to the ground, including the corners between arms.
  const perimeter = paving.geometry.getAttribute('position');
  const walls: number[] = [];
  const wallIndices: number[] = [];
  for (let i = 0; i < perimeter.count; i++) {
    const x = perimeter.getX(i);
    const z = perimeter.getZ(i);
    walls.push(x, junction.elevation, z, x, landscapeHeightAt(landscape, x, z) - 0.08, z);
    const a = i * 2;
    const b = ((i + 1) % perimeter.count) * 2;
    wallIndices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  root.add(makeMesh('city-junction:' + index + ':foundation', walls, wallIndices, materials.concrete));
  const asphalt = makePatch(0, junction.elevation, materials.asphalt, 'asphalt');
  root.addAnchor({
    id: `${root.metadata.id}:junction-${index}`,
    name: `Street junction ${index + 1}`,
    type: AnchorKind.Trail,
    description: 'Paved intersection joining the actual street mouths.',
    position: [0, 0, 0],
    shape: meshSurface(asphalt),
    visible: true,
    tags: ['city', 'road', 'junction'],
  });
}

function addEmbankment(
  root: WorldObject,
  landscape: WorldObject,
  rows: readonly RoadSample[],
  width: number,
  materials: RoadMaterials,
  name: string,
) {
  // Fill the visible outer shoulder down to the terrain rather than hovering above uneven ground.
  for (const side of [-1, 1]) {
    const positions: number[] = [];
    const indices: number[] = [];
    rows.forEach((sample, i) => {
      const top = crossPoint(sample, side * (width / 2 + SIDEWALK_WIDTH), sample.sidewalkOffset);
      const bottom = top.clone();
      bottom.y = landscapeHeightAt(landscape, bottom.x, bottom.z) - 0.08;
      positions.push(...top.toArray(), ...bottom.toArray());
      if (i + 1 < rows.length) {
        const a = i * 2;
        // Outward-facing fascia: the positive offset is on the left of travel.
        if (side > 0) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
    root.add(makeMesh(name + ':shoulder:' + side, positions, indices, materials.concrete));
  }
}

export const cityRoadNetworkBuilder = defineBuilder<CityRoadNetworkInput, WorldObject>({
  preview: {
    mode: 'on-demand',
    reason: 'Builds a connected network with bridges, sidewalks and intersections.',
  },
  id: 'city.roads',
  name: 'Curved city road network',
  description:
    'Builds a connected street graph, shared intersections, sidewalks, lane markings and fitted river crossings.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.CityRoads,
  inputSchema: CityRoadNetworkInputSchema,
  build(rawInput, context) {
    const input = CityRoadNetworkInputSchema.parse(rawInput, 'city-roads.input');
    const landscape = input.landscape;
    const basePlan: CityPlan = createCityPlan({
      seed: input.seed,
      footprint: Math.min(input.footprint, Number(landscape.properties.width) * 0.94),
      roadComplexity: input.roadComplexity,
      buildingDensity: 0.75,
      rivers: getTerrainData(landscape).rivers,
    });
    const plan = landscape.userData.streamCoordinates
      ? connectCityDistrict(basePlan, Number(landscape.properties.width))
      : basePlan;
    const roadNetwork = new WorldObject({
      id: stableId(context, 'city-roads'),
      objectType: ObjectKind.CityRoads,
      displayName: 'City Road Network',
      description: 'Connected urban streets with paved intersections and fitted bridge decks.',
      builderId: 'city.roads',
      seed: input.seed,
      propertySchema: CityRoadPropertiesSchema,
      properties: {
        displayName: 'City Road Network',
        description: 'Connected streets and river crossings.',
        routeCount: plan.roads.length,
        junctionCount: plan.junctions.length,
        bridgeCount: 0,
      },
    });
    const junctions = new Map<string, Junction>(
      plan.junctions.map((point) => {
        let elevation = landscapeHeightAt(landscape, point.x, point.z) + ROAD_SURFACE_OFFSET;
        for (let z = -JUNCTION_TRIM; z <= JUNCTION_TRIM; z += 3)
          for (let x = -JUNCTION_TRIM; x <= JUNCTION_TRIM; x += 3)
            elevation = Math.max(
              elevation,
              landscapeHeightAt(landscape, point.x + x, point.z + z) + ROAD_SURFACE_OFFSET,
            );
        return [pointKey(point), { point, arms: [], elevation }];
      }),
    );
    const profiles = plan.roads.map((route) => buildProfile(landscape, route, junctions));
    // Restore canonical shared gate heights after local grading. The long approach
    // absorbs the difference; adjacent districts never depend on each other's load order.
    const gateHeights = new Map<string, number>();
    for (const profile of profiles) {
      const end = profile.route.points.at(-1)!;
      if (end.boundary) gateHeights.set(profile.route.id, profile.samples.at(-1)!.elevation);
    }
    gradeProfiles(profiles, junctions);
    for (const profile of profiles) {
      const gate = gateHeights.get(profile.route.id);
      if (gate === undefined) continue;
      const rows = profile.samples;
      const end = rows.at(-1)!;
      for (const row of rows) {
        const distance = Math.hypot(row.x - end.x, row.z - end.z);
        if (distance < 16) row.elevation = THREE.MathUtils.lerp(gate, row.elevation, distance / 16);
      }
    }
    const materials = roadMaterials();
    let bridgeCount = 0;
    let dashCount = 0;
    for (const profile of profiles) {
      const { route, samples, crossings } = profile;
      const prefix = 'city-road:' + route.id;
      const lengths = polylineLengths(samples);
      const addDry = (first: number, last: number) => {
        if (last <= first) return;
        const rows = samples.slice(first, last + 1);
        const mesh = addRoadSurface(roadNetwork, rows, route.width, prefix + ':ground:' + first, materials);
        addEmbankment(roadNetwork, landscape, rows, route.width, materials, prefix + ':ground:' + first);
        dashCount += addLaneMarkings(
          roadNetwork,
          rows,
          route.width,
          route.laneCount,
          materials,
          prefix + ':ground:' + first,
          lengths[first],
        );
        roadNetwork.addAnchor({
          id: `${roadNetwork.metadata.id}:${route.id}:ground-${first}`,
          name: 'Street ' + route.id,
          type: AnchorKind.Trail,
          description: 'Indexed dry carriageway and longitudinal centerline.',
          position: [0, 0, 0],
          shape: meshSurface(
            mesh,
            rows.map((s) => [s.x, s.elevation, s.z] as const),
            route.width,
          ),
          visible: true,
          tags: ['city', 'road', 'dry', 'placement-surface'],
        });
      };
      let cursor = 0;
      // One shared seam row per transition: ground and bridge have identical coordinates, heights and normals.
      for (const [index, crossing] of crossings.entries()) {
        const first = Math.max(cursor, crossing.startIndex - 1);
        const last = Math.min(samples.length - 1, crossing.endIndex + 1);
        if (last <= first) continue;
        addDry(cursor, first);
        if (!context.registry) throw new Error('City crossings require a road bridge builder.');
        const builder = context.registry.resolve({
          id: input.bridgeBuilderId,
          builderType: BuilderKind.City,
          outputType: ObjectKind.Bridge,
        });
        const bridge = builder.build(
          {
            seed: input.seed + bridgeCount + 1,
            points: samples.slice(first, last + 1),
            width: route.width + SIDEWALK_WIDTH * 2,
            laneCount: route.laneCount,
            markingOffset: lengths[first],
          },
          context.child('bridge-' + route.id + '-' + index),
        );
        bridge.name = prefix + ':bridge:' + index;
        roadNetwork.add(bridge);
        bridgeCount++;
        cursor = last;
      }
      addDry(cursor, samples.length - 1);
    }
    Array.from(junctions.values()).forEach((junction, index) => {
      if (!junction.point.boundary) addJunction(roadNetwork, landscape, junction, materials, index);
    });
    roadNetwork.userData.cityRoadPlan = plan;
    roadNetwork.userData.cityRoadProfiles = profiles;
    roadNetwork.setProperty('bridgeCount', bridgeCount);
    context.logger.info(
      { routeCount: plan.roads.length, junctionCount: plan.junctions.length, bridgeCount, dashCount },
      'Connected city road surfaces generated',
    );
    return roadNetwork;
  },
});
