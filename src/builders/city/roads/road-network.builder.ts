import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import { getTerrainData, landscapeHeightAt } from '../../landscape/landscape.builder';
import {
  createCityPlan,
  findRiverCrossings,
  type CityPlan,
  type CityPoint,
  type CityRoadRoute,
} from '../city-plan';
import { CityRoadNetworkInputSchema, type CityRoadNetworkInput } from './road-network.schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { schema } from '../../../core/schema/schema';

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

type RoadSample = CityPoint & { readonly elevation: number };

function nearestRiverPoint(
  x: number,
  z: number,
  river: { readonly x: number; readonly z: number }[],
): { x: number; z: number; distance: number } {
  let nearest = { x: 0, z: 0, distance: Number.POSITIVE_INFINITY };
  for (let index = 0; index < river.length - 1; index++) {
    const a = river[index]!;
    const b = river[index + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    const t =
      lengthSquared === 0
        ? 0
        : THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lengthSquared, 0, 1);
    const candidate = { x: a.x + dx * t, z: a.z + dz * t };
    const distance = Math.hypot(x - candidate.x, z - candidate.z);
    if (distance < nearest.distance) nearest = { ...candidate, distance };
  }
  return nearest;
}

function makeStrip(
  samples: readonly RoadSample[],
  width: number,
  material: THREE.Material,
  name: string,
): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  samples.forEach((point, index) => {
    const previous = samples[Math.max(0, index - 1)]!;
    const next = samples[Math.min(samples.length - 1, index + 1)]!;
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = (-dz / length) * width * 0.5;
    const nz = (dx / length) * width * 0.5;
    positions.push(point.x + nx, point.elevation, point.z + nz, point.x - nx, point.elevation, point.z - nz);
    if (index < samples.length - 1) {
      const offset = index * 2;
      indices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

function addLaneDashes(
  root: THREE.Group,
  samples: readonly RoadSample[],
  route: CityRoadRoute,
  material: THREE.Material,
): number {
  let dashCount = 0;
  const stride = route.roadClass === 'local' ? 3 : 2;
  for (let index = 0; index < samples.length - 1; index += stride) {
    const start = samples[index]!;
    const end = samples[Math.min(index + 1, samples.length - 1)]!;
    const distance = Math.hypot(end.x - start.x, end.z - start.z);
    if (distance < 0.4) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, Math.min(3.2, distance * 0.8)), material);
    dash.position.set(
      (start.x + end.x) / 2,
      (start.elevation + end.elevation) / 2 + 0.035,
      (start.z + end.z) / 2,
    );
    dash.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
    dash.name = `${route.id}:lane-dash:${dashCount}`;
    root.add(dash);
    dashCount++;
  }
  return dashCount;
}

function routeToSamples(landscape: WorldObject, route: CityRoadRoute): RoadSample[] {
  const count = route.points.length;
  return route.points.map((point, index) => {
    const ramp =
      point.elevationOffset ??
      (route.elevated ? Math.sin((index / Math.max(1, count - 1)) * Math.PI) * 4.5 : 0);
    return {
      x: point.x,
      z: point.z,
      elevation: landscapeHeightAt(landscape, point.x, point.z) + 1.15 + ramp,
    };
  });
}

export const cityRoadNetworkBuilder = defineBuilder<CityRoadNetworkInput, WorldObject>({
  preview: {
    mode: 'on-demand',
    reason: 'This preview builds a multi-layer city with many meshes and generated sub-builders.',
  },
  id: 'city.roads',
  name: 'Curved city road network',
  description:
    'Generates a connected hierarchy of curved boulevards, downtown streets, ring roads, roundabouts, elevated ramps, sidewalks, and river bridges.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.CityRoads,
  inputSchema: CityRoadNetworkInputSchema,
  build(rawInput, context) {
    const input = CityRoadNetworkInputSchema.parse(rawInput, 'city-roads.input');
    const plan: CityPlan = createCityPlan({
      seed: input.seed,
      footprint: input.footprint,
      roadComplexity: input.roadComplexity,
      buildingDensity: 0.75,
    });
    const roadNetwork = new WorldObject({
      id: stableId(context, 'city-roads'),
      objectType: ObjectKind.CityRoads,
      displayName: 'City Road Network',
      description: `${plan.roads.length} curved routes connect the downtown grid, radial boulevards, ring roads, and outer districts.`,
      builderId: 'city.roads',
      seed: input.seed,
      propertySchema: CityRoadPropertiesSchema,
      properties: {
        displayName: 'City Road Network',
        description: 'Multilane streets, sidewalks, roundabouts, interchanges, and river crossings.',
        routeCount: plan.roads.length,
        junctionCount: plan.junctions.length,
        bridgeCount: 0,
      },
    });
    roadNetwork.userData.cityRoadPlan = plan;
    const asphalt = new THREE.MeshStandardMaterial({ color: '#45494a', roughness: 0.95 });
    const sidewalk = new THREE.MeshStandardMaterial({ color: '#b9b6ac', roughness: 0.9 });
    const curb = new THREE.MeshStandardMaterial({ color: '#d0cec3', roughness: 0.92 });
    const yellow = new THREE.MeshStandardMaterial({ color: '#e6c657', roughness: 0.76 });
    const white = new THREE.MeshStandardMaterial({ color: '#e9e7dc', roughness: 0.76 });
    let bridgeCount = 0;
    let dashCount = 0;
    let sidewalkCount = 0;
    const registry = context.registry;
    const riverData = getTerrainData(input.landscape).rivers;

    for (const route of plan.roads) {
      const samples = routeToSamples(input.landscape, route);
      const { wetSamples: wet, crossings } = findRiverCrossings(samples, riverData, route.width);
      const dryMaterial = route.roadClass === 'local' ? asphalt : asphalt;
      let dryStart = -1;
      const addDrySegment = (start: number, end: number): void => {
        if (end - start < 1) return;
        const segment = samples.slice(start, end + 1);
        roadNetwork.add(
          makeStrip(segment, route.width, dryMaterial, `city-road:${route.id}:${start}-${end}`),
        );
        const leftSide = segment.map((point, index) => {
          const previous = segment[Math.max(0, index - 1)]!;
          const next = segment[Math.min(segment.length - 1, index + 1)]!;
          const dx = next.x - previous.x;
          const dz = next.z - previous.z;
          const length = Math.hypot(dx, dz) || 1;
          const offset = route.width * 0.5 + 1.2;
          return {
            x: point.x - (dz / length) * offset,
            z: point.z + (dx / length) * offset,
            elevation: point.elevation + 0.18,
          };
        });
        const rightSide = segment.map((point, index) => {
          const previous = segment[Math.max(0, index - 1)]!;
          const next = segment[Math.min(segment.length - 1, index + 1)]!;
          const dx = next.x - previous.x;
          const dz = next.z - previous.z;
          const length = Math.hypot(dx, dz) || 1;
          const offset = route.width * 0.5 + 1.2;
          return {
            x: point.x + (dz / length) * offset,
            z: point.z - (dx / length) * offset,
            elevation: point.elevation + 0.18,
          };
        });
        roadNetwork.add(makeStrip(leftSide, 2.4, sidewalk, `city-sidewalk:${route.id}:left`));
        roadNetwork.add(makeStrip(rightSide, 2.4, sidewalk, `city-sidewalk:${route.id}:right`));
        roadNetwork.add(
          makeStrip(
            leftSide.map((point) => ({ ...point, elevation: point.elevation - 0.08 })),
            0.28,
            curb,
            `city-curb:${route.id}:left`,
          ),
        );
        roadNetwork.add(
          makeStrip(
            rightSide.map((point) => ({ ...point, elevation: point.elevation - 0.08 })),
            0.28,
            curb,
            `city-curb:${route.id}:right`,
          ),
        );
        dashCount += addLaneDashes(roadNetwork, segment, route, route.laneCount >= 4 ? yellow : white);
        sidewalkCount += 2;
      };
      wet.forEach((isWet, index) => {
        if (!isWet && dryStart < 0) dryStart = index;
        if (isWet && dryStart >= 0) {
          addDrySegment(dryStart, index - 1);
          dryStart = -1;
        }
      });
      if (dryStart >= 0) addDrySegment(dryStart, samples.length - 1);

      crossings.forEach(({ riverIndex, startIndex, endIndex }, crossingIndex) => {
        if (!registry) throw new Error('City road crossings require a registered road bridge builder.');
        const river = riverData[riverIndex]!;
        const firstIndex = Math.max(0, startIndex - 1);
        const lastIndex = Math.min(samples.length - 1, endIndex + 1);
        const bridgeSamples = samples.slice(firstIndex, lastIndex + 1);
        const bankStart = bridgeSamples[0]!;
        const bankEnd = bridgeSamples.at(-1)!;
        const midpoint = bridgeSamples[Math.floor(bridgeSamples.length / 2)]!;
        const nearest = nearestRiverPoint(midpoint.x, midpoint.z, [...river.points]);
        const waterHeight = landscapeHeightAt(input.landscape, nearest.x, nearest.z) + 5.5;
        const centerBase = (bankStart.elevation + bankEnd.elevation) / 2;
        const arch = Math.max(2.2, waterHeight + 2.4 - centerBase);
        const bridgePoints = bridgeSamples.map((point, index) => {
          const t = index / Math.max(1, bridgeSamples.length - 1);
          return {
            x: point.x,
            z: point.z,
            elevation:
              THREE.MathUtils.lerp(bankStart.elevation, bankEnd.elevation, t) + Math.sin(t * Math.PI) * arch,
          };
        });
        const bridge = registry
          .resolve({
            id: input.bridgeBuilderId,
            builderType: BuilderKind.City,
            outputType: ObjectKind.Bridge,
          })
          .build(
            {
              seed: input.seed + route.id.length * 31 + riverIndex * 7 + crossingIndex,
              points: bridgePoints,
              width: route.width + 4.8,
              laneCount: route.laneCount,
            },
            context.child(`road-bridge-${route.id}-${riverIndex}-${crossingIndex}`),
          );
        bridge.name = `city-road:bridge:${route.id}:${riverIndex}`;
        roadNetwork.add(bridge);
        bridgeCount++;
        context.logger.info(
          {
            routeId: route.id,
            riverIndex,
            riverWidth: river.width,
            routeWidth: route.width,
            bridgeLength: bridge.properties.length,
            sampleRange: [startIndex, endIndex],
            waterElevation: Number(waterHeight.toFixed(2)),
          },
          'City road river crossing bridged',
        );
      });

      if (route.roundabout) {
        for (let index = 0; index < 4; index++) {
          const point = plan.junctions[(index + route.id.length) % plan.junctions.length]!;
          const centerY = landscapeHeightAt(input.landscape, point.x, point.z) + 1.25;
          const island = new THREE.Mesh(
            new THREE.CylinderGeometry(5.2, 5.5, 0.46, 24),
            new THREE.MeshStandardMaterial({ color: '#738259', roughness: 0.94 }),
          );
          island.position.set(point.x, centerY, point.z);
          island.name = `city-roundabout:island:${route.id}:${index}`;
          island.receiveShadow = true;
          roadNetwork.add(island);
        }
      }
    }

    plan.junctions.forEach((point, index) => {
      roadNetwork.addAnchor({
        id: `${roadNetwork.metadata.id}:junction:${index}`,
        name: index === 0 ? 'Downtown interchange' : `Major junction ${index}`,
        type: AnchorKind.Trail,
        description:
          'Connected street junction with a reserved clear zone for traffic control and safe turning.',
        position: [point.x, landscapeHeightAt(input.landscape, point.x, point.z) + 1.2, point.z],
        shape: { kind: 'box', size: [18, 3, 18] },
        visible: false,
        tags: ['city', 'road', 'junction', 'traffic-clearance'],
      });
    });
    roadNetwork.setProperty('bridgeCount', bridgeCount);
    context.logger.info(
      {
        routeCount: plan.roads.length,
        junctionCount: plan.junctions.length,
        riverBridgeCount: bridgeCount,
        laneMarkCount: dashCount,
        sidewalkSegments: sidewalkCount,
        footprint: plan.footprint,
      },
      'City road hierarchy generated',
    );
    return roadNetwork;
  },
});
