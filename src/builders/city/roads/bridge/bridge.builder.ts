import * as THREE from 'three';
import { BuilderKind, ObjectKind, BaseObjectPropertiesSchema } from '../../../../core/schema/common';
import { stableId } from '../../../../core/builders/build-context';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { AnchorKind, meshSurface } from '../../../../core/world/anchor';
import { WorldObject } from '../../../../core/world/world-object';
import { schema } from '../../../../core/schema/schema';
import { SIDEWALK_WIDTH, polylineLengths } from '../../city-geometry';
import {
  addLaneMarkings,
  addRoadSurface,
  crossPoint,
  makeMesh,
  roadMaterials,
  SIDEWALK_RISE,
  type RoadSample,
} from '../road-surface';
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
    'Curved concrete crossing with matching carriageway, sidewalks, guardrails and structural piers.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.Bridge,
  inputSchema: CityRoadBridgeInputSchema,
  build(rawInput, context) {
    const input = CityRoadBridgeInputSchema.parse(rawInput, 'city-road-bridge.input');
    const points: CityRoadBridgeInput['points'] =
      input.points.length > 1
        ? input.points
        : [
            { x: -8, z: 0, elevation: 1 },
            { x: 8, z: 0, elevation: 1 },
          ];
    const samples: RoadSample[] = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(points.length - 1, i + 1)]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return {
        ...p,
        normalX: p.normalX ?? -(b.z - a.z) / length,
        normalZ: p.normalZ ?? (b.x - a.x) / length,
        sidewalkOffset: p.sidewalkOffset ?? SIDEWALK_RISE,
        groundElevation: p.groundElevation ?? p.elevation - 4,
      };
    });
    const lengths = polylineLengths(samples);
    const length = lengths.at(-1)!;
    const bridge = new WorldObject({
      id: stableId(context, 'city-road-bridge'),
      objectType: ObjectKind.Bridge,
      displayName: 'City Road Bridge',
      description: 'A fitted concrete river crossing.',
      builderId: 'city.road-bridge',
      seed: input.seed,
      propertySchema: properties,
      properties: {
        displayName: 'City Road Bridge',
        description: 'Curved supported bridge deck.',
        width: input.width,
        laneCount: input.laneCount,
        length,
      },
    });
    const materials = roadMaterials();
    const carriageway = input.width - SIDEWALK_WIDTH * 2;
    const deck = addRoadSurface(bridge, samples, carriageway, 'city-road-bridge', materials);
    addLaneMarkings(
      bridge,
      samples,
      carriageway,
      input.laneCount,
      materials,
      'city-road-bridge',
      input.markingOffset,
    );
    const half = input.width / 2;
    const slab = 0.55;
    // Build solid edge fascia and underside from the very same cross-sections as the road deck.
    for (const side of [-1, 1]) {
      const positions: number[] = [];
      const indices: number[] = [];
      samples.forEach((row, i) => {
        positions.push(
          ...crossPoint(row, side * half, row.sidewalkOffset).toArray(),
          ...crossPoint(row, side * half, -slab).toArray(),
        );
        if (i + 1 < samples.length) {
          const a = i * 2;
          // Outward-facing fascia: the positive offset is on the left of travel.
          if (side > 0) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      });
      bridge.add(makeMesh('bridge:fascia:' + side, positions, indices, materials.concrete));
      // Segmented rails follow curvature and grade; a single straight chord is never used.
      for (let i = 1; i < samples.length; i++) {
        const a = crossPoint(samples[i - 1]!, side * (half - 0.15), samples[i - 1]!.sidewalkOffset + 0.55);
        const b = crossPoint(samples[i]!, side * (half - 0.15), samples[i]!.sidewalkOffset + 0.55);
        const vector = b.clone().sub(a);
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.85, vector.length() + 0.035),
          materials.rail,
        );
        rail.position.copy(a).add(b).multiplyScalar(0.5);
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vector.normalize());
        rail.name = 'city-road-bridge:rail:' + side + ':' + i;
        rail.castShadow = true;
        bridge.add(rail);
      }
    }
    const bottomPositions: number[] = [];
    const bottomIndices: number[] = [];
    samples.forEach((row, i) => {
      bottomPositions.push(
        ...crossPoint(row, half, -slab).toArray(),
        ...crossPoint(row, -half, -slab).toArray(),
      );
      if (i + 1 < samples.length) {
        const a = i * 2;
        bottomIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    bridge.add(makeMesh('bridge:underside', bottomPositions, bottomIndices, materials.concrete));
    const pierCount = Math.max(1, Math.floor(length / 20));
    for (let i = 1; i <= pierCount; i++) {
      const distance = (length * i) / (pierCount + 1);
      const index = Math.max(
        1,
        lengths.findIndex((d) => d >= distance),
      );
      const a = samples[index - 1]!;
      const b = samples[index]!;
      const t = (distance - lengths[index - 1]!) / Math.max(0.001, lengths[index]! - lengths[index - 1]!);
      const top = THREE.MathUtils.lerp(a.elevation, b.elevation, t) - slab + 0.02;
      const bottom = Math.min(top - 0.1, THREE.MathUtils.lerp(a.groundElevation, b.groundElevation, t) - 0.5);
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(half, 3.5), top - bottom, 2.1),
        materials.concrete,
      );
      pier.position.set(
        THREE.MathUtils.lerp(a.x, b.x, t),
        (top + bottom) / 2,
        THREE.MathUtils.lerp(a.z, b.z, t),
      );
      pier.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      pier.name = 'city-road-bridge:pier:' + i;
      pier.castShadow = true;
      pier.receiveShadow = true;
      bridge.add(pier);
    }
    bridge.addAnchor({
      id: bridge.metadata.id + ':road-surface',
      name: 'Bridge roadway',
      type: AnchorKind.Trail,
      description: 'Actual indexed bridge carriageway and centerline.',
      position: [0, 0, 0],
      shape: meshSurface(
        deck,
        samples.map((s) => [s.x, s.elevation, s.z] as const),
        carriageway,
      ),
      visible: true,
      tags: ['city', 'road', 'bridge', 'river-crossing', 'placement-surface'],
    });
    context.logger.info({ length, width: input.width, pierCount }, 'Fitted city bridge generated');
    return bridge;
  },
});
