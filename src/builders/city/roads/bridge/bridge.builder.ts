import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../../core/schema/common';
import { stableId } from '../../../../core/builders/build-context';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { AnchorKind } from '../../../../core/world/anchor';
import { WorldObject } from '../../../../core/world/world-object';
import { BaseObjectPropertiesSchema } from '../../../../core/schema/common';
import { schema } from '../../../../core/schema/schema';
import { CityRoadBridgeInputSchema, type CityRoadBridgeInput } from './bridge.schema';

const properties = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field(
      'Width',
      'Deck width including sidewalks.',
      schema.number({ description: 'Bridge deck width.' }),
    ),
    laneCount: schema.field(
      'Lanes',
      'Painted traffic lanes across the bridge.',
      schema.number({ description: 'Lane count.' }),
    ),
    length: schema.field(
      'Length',
      'Curved crossing length.',
      schema.number({ description: 'Bridge length.' }),
    ),
  },
  'Road bridge properties.',
);

export const cityRoadBridgeBuilder = defineBuilder<CityRoadBridgeInput, WorldObject>({
  id: 'city.road-bridge',
  name: 'City road bridge',
  description:
    'Builds a curved, multilane concrete road bridge with deck markings, sidewalks, guardrails, piers, and a driveable surface anchor.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.Bridge,
  inputSchema: CityRoadBridgeInputSchema,
  build(rawInput, context) {
    const input = CityRoadBridgeInputSchema.parse(rawInput, 'city-road-bridge.input');
    const points =
      input.points.length > 1
        ? input.points
        : [
            { x: -8, z: 0, elevation: 1 },
            { x: 0, z: 1, elevation: 2 },
            { x: 8, z: 0, elevation: 1 },
          ];
    const bridgeLength = points.slice(1).reduce((length, point, index) => {
      const previous = points[index]!;
      return length + Math.hypot(point.x - previous.x, point.z - previous.z);
    }, 0);
    const displayName = 'City Road Bridge';
    const bridge = new WorldObject({
      id: stableId(context, 'city-road-bridge'),
      objectType: ObjectKind.Bridge,
      displayName,
      description: `${input.laneCount}-lane concrete crossing with sidewalks and guardrails.`,
      builderId: 'city.road-bridge',
      seed: input.seed,
      propertySchema: properties,
      properties: {
        displayName,
        description: 'Raised city road crossing with pedestrian edges and structural support piers.',
        width: input.width,
        laneCount: input.laneCount,
        length: bridgeLength,
      },
    });
    const asphalt = new THREE.MeshStandardMaterial({ color: '#444a4b', roughness: 0.92 });
    const concrete = new THREE.MeshStandardMaterial({ color: '#b7b8b2', roughness: 0.84 });
    const railMaterial = new THREE.MeshStandardMaterial({
      color: '#6c7778',
      roughness: 0.62,
      metalness: 0.45,
    });
    const marking = new THREE.MeshStandardMaterial({ color: '#e8e1c7', roughness: 0.75 });
    const halfWidth = input.width / 2;
    const roadHalfWidth = halfWidth - 2.2;
    const deckPositions: number[] = [];
    const deckIndices: number[] = [];
    const sidewalkPositions: number[][] = [[], []];
    const routeNormals = points.map((_, index) => {
      const previous = points[Math.max(0, index - 1)]!;
      const next = points[Math.min(points.length - 1, index + 1)]!;
      const dx = next.x - previous.x;
      const dz = next.z - previous.z;
      const length = Math.hypot(dx, dz) || 1;
      return { x: -dz / length, z: dx / length };
    });
    points.forEach((point, index) => {
      const normal = routeNormals[index]!;
      const y = point.elevation;
      deckPositions.push(point.x + normal.x * roadHalfWidth, y, point.z + normal.z * roadHalfWidth);
      deckPositions.push(point.x - normal.x * roadHalfWidth, y, point.z - normal.z * roadHalfWidth);
      for (const side of [-1, 1]) {
        const edge = side * (roadHalfWidth + 0.6);
        const outer = side * halfWidth;
        sidewalkPositions[side > 0 ? 0 : 1]!.push(
          point.x + normal.x * edge,
          y + 0.28,
          point.z + normal.z * edge,
        );
        sidewalkPositions[side > 0 ? 0 : 1]!.push(
          point.x + normal.x * outer,
          y + 0.28,
          point.z + normal.z * outer,
        );
      }
      if (index < points.length - 1) {
        const offset = index * 2;
        deckIndices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
      }
    });
    const deckGeometry = new THREE.BufferGeometry();
    deckGeometry.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
    deckGeometry.setIndex(deckIndices);
    deckGeometry.computeVertexNormals();
    const deck = new THREE.Mesh(deckGeometry, asphalt);
    deck.name = 'city-road-bridge:asphalt-deck';
    deck.receiveShadow = true;
    bridge.add(deck);

    for (let sideIndex = 0; sideIndex < sidewalkPositions.length; sideIndex++) {
      const vertices = sidewalkPositions[sideIndex]!;
      const indices: number[] = [];
      for (let index = 0; index < points.length - 1; index++) {
        const offset = index * 2;
        indices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const sidewalk = new THREE.Mesh(geometry, concrete);
      sidewalk.name = `city-road-bridge:sidewalk:${sideIndex}`;
      bridge.add(sidewalk);
    }

    const marks = new THREE.Group();
    marks.name = 'city-road-bridge:lane-markings';
    const markingSpacing = 5;
    for (let lane = 1; lane < input.laneCount; lane++) {
      const side = lane - input.laneCount / 2;
      const offset = side * ((roadHalfWidth * 2) / input.laneCount);
      for (let index = 0; index < points.length - 1; index += 2) {
        const a = points[index]!;
        const b = points[Math.min(index + 1, points.length - 1)]!;
        const normalA = routeNormals[index]!;
        const normalB = routeNormals[Math.min(index + 1, routeNormals.length - 1)]!;
        const segmentLength = Math.hypot(b.x - a.x, b.z - a.z);
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, 0.025, Math.max(0.25, Math.min(markingSpacing, segmentLength))),
          marking,
        );
        line.position.set(
          (a.x + b.x) / 2 + ((normalA.x + normalB.x) * offset) / 2,
          (a.elevation + b.elevation) / 2 + 0.04,
          (a.z + b.z) / 2 + ((normalA.z + normalB.z) * offset) / 2,
        );
        line.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        marks.add(line);
      }
    }
    bridge.add(marks);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, bridgeLength), railMaterial);
      const center = points[Math.floor(points.length / 2)]!;
      const normal = routeNormals[Math.floor(points.length / 2)]!;
      rail.position.set(
        center.x + normal.x * side * (halfWidth - 0.12),
        center.elevation + 1.1,
        center.z + normal.z * side * (halfWidth - 0.12),
      );
      rail.rotation.y = Math.atan2(points.at(-1)!.x - points[0]!.x, points.at(-1)!.z - points[0]!.z);
      rail.name = `city-road-bridge:barrier:${side}`;
      rail.castShadow = true;
      bridge.add(rail);
      const pierCount = Math.max(1, Math.floor(bridgeLength / 18));
      for (let index = 1; index <= pierCount; index++) {
        const t = index / (pierCount + 1);
        const sample = points[Math.round(t * (points.length - 1))]!;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5, 2.4), concrete);
        pier.position.set(sample.x, sample.elevation - 3.1, sample.z);
        pier.name = `city-road-bridge:pier:${side}:${index}`;
        pier.castShadow = true;
        bridge.add(pier);
      }
    }
    const first = points[0]!;
    const last = points.at(-1)!;
    bridge.addAnchor({
      id: `${bridge.metadata.id}:road-surface`,
      name: 'Bridge roadway',
      type: AnchorKind.Trail,
      description: 'Driveable and walkable multilane road deck over a river corridor.',
      position: [0, 0, 0],
      shape: {
        kind: 'box',
        size: [
          input.width,
          Math.max(...points.map((point) => point.elevation)) -
            Math.min(...points.map((point) => point.elevation)) +
            1,
          bridgeLength,
        ],
      },
      visible: false,
      tags: ['city', 'road', 'bridge', 'river-crossing', 'walkable'],
    });
    context.logger.info(
      {
        bridgeLength: Number(bridgeLength.toFixed(1)),
        width: input.width,
        laneCount: input.laneCount,
        approachElevations: [first.elevation, last.elevation],
        structuralPiersPerSide: Math.max(1, Math.floor(bridgeLength / 18)),
      },
      'City road bridge generated',
    );
    return bridge;
  },
});
