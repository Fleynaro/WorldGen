import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { createBuildContext, stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { landscapeHeightAt, landscapeWaterLevel } from '../../landscape/landscape.builder';
import { BoatPlacementBuilderInputSchema, type BoatPlacementBuilderInput } from './boat-placement.schema';
import { schema } from '../../../core/schema/schema';

const propertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable name of this boat group.',
      schema.string('Object display name.'),
    ),
    description: schema.field(
      'Description',
      'Summary of boats placed on the river.',
      schema.string('Object description.'),
    ),
    boatCount: schema.field(
      'Boat count',
      'Number of rowboats placed on river routes.',
      schema.number({ description: 'Placed boats.' }),
    ),
    boatBuilderId: schema.field(
      'Boat builder',
      'Builder selected for each rowboat.',
      schema.string('Boat builder ID.'),
    ),
  },
  'Inspectable river-boat placement properties.',
);

export const boatPlacementBuilder = defineBuilder<BoatPlacementBuilderInput, WorldObject>({
  id: 'placement.river-boats',
  name: 'River boat placement',
  description: 'Samples generated river centerlines and composes registered boat builders at water level.',
  builderType: BuilderKind.Placement,
  outputType: ObjectKind.BoatFleet,
  inputSchema: BoatPlacementBuilderInputSchema,
  build(rawInput, context) {
    const input = BoatPlacementBuilderInputSchema.parse(rawInput, 'boat-placement.input');
    const landscape = input.landscape;
    const displayName = 'River Boats';
    const fleet = new WorldObject({
      id: stableId(context, 'boat-fleet'),
      objectType: ObjectKind.BoatFleet,
      displayName,
      description: `${input.boatCount} rowboats placed along generated rivers.`,
      builderId: 'placement.river-boats',
      seed: input.seed,
      propertySchema: propertiesSchema,
      properties: {
        displayName,
        description: `${input.boatCount} rowboats placed along generated rivers.`,
        boatCount: 0,
        boatBuilderId: input.boatBuilderId,
      },
    });
    const builder = context.registry?.require(input.boatBuilderId);
    if (!builder || builder.outputType !== ObjectKind.Boat)
      throw new RangeError(`Builder "${input.boatBuilderId}" must return a boat object.`);
    const riverRoutes = landscape.getAnchor(AnchorKind.River).flatMap((anchor) => {
      if (anchor.shape.kind !== 'surface' || !anchor.shape.centerline) return [];
      if ((anchor.shape.width ?? 0) < input.boat.width) return [];
      return [
        anchor.shape.centerline.map(([x, y, z]) => ({
          x: x + anchor.position[0],
          y: y + anchor.position[1],
          z: z + anchor.position[2],
        })),
      ];
    });
    const random = createBuildContext(input.seed, context.namespace).random;
    const candidates = riverRoutes.flatMap((route) =>
      route.slice(1, -1).map((point, index) => ({ route, point, pointIndex: index + 1 })),
    );
    // Shuffle once rather than stepping through a modular cycle that can skip valid sites.
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = random.integer(0, i);
      [candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!];
    }
    const placed: { x: number; z: number }[] = [];
    let candidateCursor = 0;
    let rejectedSpacing = 0;
    while (placed.length < input.boatCount && candidateCursor < candidates.length) {
      const candidate = candidates[candidateCursor++];
      if (!candidate) continue;
      if (
        placed.some(
          (position) =>
            Math.hypot(position.x - candidate.point.x, position.z - candidate.point.z) < input.minimumSpacing,
        )
      ) {
        rejectedSpacing++;
        continue;
      }
      // Reserve half the spacing on both sides of a chunk boundary, so adjacent
      // fleets cannot independently place overlapping boats on the same river.
      if (context.chunk && Math.abs(candidate.point.x) + Math.max(input.minimumSpacing / 2, input.boat.length / 2) > Number(landscape.properties.width) / 2) continue;
      const route = candidate.route;
      const previous = route[candidate.pointIndex - 1]!;
      const next = route[candidate.pointIndex + 1]!;
      const yaw = Math.atan2(next.x - previous.x, next.z - previous.z);
      const waterLevel = candidate.point.y;
      // Verify that the entire hull footprint is over submerged ground, not a hidden bank edge.
      const halfLength = input.boat.length / 2;
      const halfWidth = input.boat.width / 2;
      let afloat = true;
      for (const lx of [-halfWidth, 0, halfWidth]) {
        for (const lz of [-halfLength, 0, halfLength]) {
          const x = candidate.point.x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
          const z = candidate.point.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
          if (landscapeHeightAt(landscape, x, z) > waterLevel - 0.45) afloat = false;
        }
      }
      if (!afloat) continue;
      const boat = builder.build(
        { ...input.boat, seed: input.seed + placed.length + 1 },
        context.child(`boat-${placed.length + 1}`),
      );
      // Align the boat's own semantic waterline to the selected surface.
      const waterline = boat.getAnchor(AnchorKind.River).find((anchor) => anchor.tags.includes('waterline'));
      boat.position.set(candidate.point.x, waterLevel - (waterline?.position[1] ?? 0), candidate.point.z);
      boat.rotation.y = yaw;
      boat.name = `River Boat ${placed.length + 1}`;
      fleet.add(boat);
      placed.push({ x: candidate.point.x, z: candidate.point.z });
      fleet.addAnchor({
        id: `${fleet.metadata.id}:boat-site:${placed.length}`,
        name: `Boat ${placed.length} site`,
        type: AnchorKind.River,
        description: 'Selected position along the river centerline for a placed boat.',
        position: [candidate.point.x, waterLevel, candidate.point.z],
        shape: { kind: 'point' },
        visible: false,
        tags: ['river', 'boat', 'placement'],
      });
    }
    context.logger.info(
      {
        requestedBoatCount: input.boatCount,
        placedBoatCount: placed.length,
        riverRouteCount: riverRoutes.length,
        candidateCount: candidates.length,
        candidateChecks: candidateCursor,
        rejectedByMinimumSpacing: rejectedSpacing,
        minimumSpacing: input.minimumSpacing,
        boatBuilderId: input.boatBuilderId,
        waterLevel: landscapeWaterLevel(landscape),
        selectedSites: placed,
      },
      'River boat placement search completed',
    );
    if (placed.length < input.boatCount)
      context.logger.warn(
        {
          requestedBoatCount: input.boatCount,
          placedBoatCount: placed.length,
          riverRouteCount: riverRoutes.length,
        },
        'Boat placement could not satisfy the requested boat count',
      );
    fleet.setProperty('boatCount', placed.length);
    fleet.userData.boatSites = placed;
    landscape.add(fleet);
    return fleet;
  },
});
