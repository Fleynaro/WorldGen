import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { createBuildContext, stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { getTerrainData, landscapeHeightAt } from '../../landscape/landscape.builder';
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
    const riverRoutes = getTerrainData(landscape).rivers;
    const random = createBuildContext(input.seed, context.namespace).random;
    const candidates = riverRoutes.flatMap((river, routeIndex) =>
      river.points
        .slice(3, -3)
        .map((point, pointIndex) => ({ river, routeIndex, point, pointIndex: pointIndex + 3 })),
    );
    const placed: { x: number; z: number }[] = [];
    let candidateCursor = 0;
    let rejectedSpacing = 0;
    while (placed.length < input.boatCount && candidateCursor < candidates.length * 2) {
      const candidate =
        candidates.length > 0
          ? candidates[
              (candidateCursor * Math.max(1, Math.floor(candidates.length / Math.max(1, input.boatCount)))) %
                candidates.length
            ]
          : undefined;
      candidateCursor++;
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
      const route = candidate.river.points;
      const previous = route[candidate.pointIndex - 1]!;
      const next = route[candidate.pointIndex + 1]!;
      const boat = builder.build(
        { ...input.boat, seed: input.seed + placed.length + 1 },
        context.child(`boat-${placed.length + 1}`),
      );
      const waterLevel = landscapeHeightAt(landscape, candidate.point.x, candidate.point.z) + 5.5;
      boat.position.set(candidate.point.x, waterLevel - 0.3, candidate.point.z);
      boat.rotation.y = Math.atan2(next.x - previous.x, next.z - previous.z) + random.range(-0.08, 0.08);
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
        waterLevelOffset: 5.5,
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
