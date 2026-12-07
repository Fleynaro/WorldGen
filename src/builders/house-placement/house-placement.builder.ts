import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import * as THREE from 'three';
import { HousePlacementBuilderInputSchema, type HousePlacementBuilderInput } from './house-placement.schema';
import { sampleFoundation } from './foundation';
import { landscapeHeightAt, getTerrainData } from '../landscape/landscape.builder';

const PlacementGroupPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable name for the house group.',
      schema.string('The object name.'),
    ),
    description: schema.field(
      'Description',
      'Description of placed houses.',
      schema.string('The object description.'),
    ),
    houseCount: schema.field(
      'House count',
      'Number of houses successfully placed.',
      schema.number({ description: 'Placed house count.' }),
    ),
    houseBuilderId: schema.field(
      'House builder',
      'Builder identifier used to generate each house.',
      schema.string('The selected house builder identifier.'),
    ),
  },
  'Inspectable house-placement properties.',
);

export const housePlacementBuilder = defineBuilder<HousePlacementBuilderInput, WorldObject>({
  id: 'placement.houses',
  name: 'Landscape house placement',
  description: 'Finds flat, open landscape building-site anchors and composes a registered house builder.',
  builderType: BuilderKind.Placement,
  outputType: ObjectKind.House,
  inputSchema: HousePlacementBuilderInputSchema,
  build(rawInput, context) {
    const input = HousePlacementBuilderInputSchema.parse(rawInput, 'house-placement.input');
    const landscape = input.landscape;
    const data = getTerrainData(landscape);
    const builder = context.registry?.require(input.houseBuilderId);
    if (!builder || builder.outputType !== ObjectKind.House)
      throw new RangeError(`Builder "${input.houseBuilderId}" must be registered and return a house object.`);
    const groupName = 'Placed Houses';
    const houseGroup = new WorldObject({
      id: stableId(context, 'house-group'),
      objectType: ObjectKind.House,
      displayName: groupName,
      description: `Placed ${input.houseCount} house${input.houseCount === 1 ? '' : 's'} using ${input.houseBuilderId}.`,
      builderId: 'placement.houses',
      seed: input.seed,
      propertySchema: PlacementGroupPropertiesSchema,
      properties: {
        displayName: groupName,
        description: 'Container for houses placed at low-slope landscape anchors.',
        houseCount: 0,
        houseBuilderId: input.houseBuilderId,
      },
    });
    const sites = [...data.clearings].sort((a, b) => b.radius - a.radius);
    const trailRoutes = landscape.userData.trailRoutes as { x: number; z: number }[][] | undefined;
    const placements: { x: number; z: number; y: number; rotation: number; foundationDepth: number }[] = [];
    const buildingWidth = Number(input.house.width);
    const buildingDepth = Number(input.house.depth);
    const footprintRadius = Math.hypot(buildingWidth, buildingDepth) * 0.5;
    const trailClearance = footprintRadius + 2.5;
    let candidateAttempts = 0;
    const rejectedCandidates = { slope: 0, occupied: 0, trail: 0, river: 0 };
    const rejectedSamples: { x: number; z: number; reason: string; value?: number; limit?: number }[] = [];
    for (const site of sites) {
      const maxOffset = Math.max(0, site.radius - footprintRadius - 1);
      for (let attempt = 0; attempt < 48 && placements.length < input.houseCount; attempt++) {
        candidateAttempts++;
        const angle = attempt * 2.399963229728653 + site.x * 0.03;
        const radius = attempt === 0 ? 0 : maxOffset * ((attempt % 8) / 7);
        const x = site.x + Math.cos(angle) * radius;
        const z = site.z + Math.sin(angle) * radius;
        const rotation = Math.atan2(-Math.sin(angle), Math.cos(angle));
        // Evaluate the complete rotated foundation footprint, not just the center gradient.
        const support = sampleFoundation(
          (px, pz) => landscapeHeightAt(landscape, px, pz),
          x,
          z,
          rotation,
          buildingWidth + 0.5,
          buildingDepth + 0.5,
        );
        const slope = support.slope;
        if (slope > input.maximumSlope) {
          rejectedCandidates.slope++;
          if (rejectedSamples.length < 24)
            rejectedSamples.push({
              x,
              z,
              reason: 'maximum terrain slope',
              value: slope,
              limit: input.maximumSlope,
            });
          continue;
        }
        if (placements.some((placed) => Math.hypot(x - placed.x, z - placed.z) < input.minimumSpacing)) {
          rejectedCandidates.occupied++;
          if (rejectedSamples.length < 24)
            rejectedSamples.push({ x, z, reason: 'house minimum spacing', limit: input.minimumSpacing });
          continue;
        }
        if (
          trailRoutes?.some((route) =>
            route.some(
              (point, pointIndex) =>
                pointIndex > 0 && pointSegmentDistance(x, z, route[pointIndex - 1]!, point) < trailClearance,
            ),
          )
        ) {
          rejectedCandidates.trail++;
          if (rejectedSamples.length < 24)
            rejectedSamples.push({ x, z, reason: 'trail clearance', limit: trailClearance });
          continue;
        }
        if (
          data.rivers.some((river) =>
            river.points.some(
              (point, pointIndex) =>
                pointIndex > 0 &&
                pointSegmentDistance(x, z, river.points[pointIndex - 1]!, point) <
                  river.width + footprintRadius,
            ),
          )
        ) {
          rejectedCandidates.river++;
          if (rejectedSamples.length < 24)
            rejectedSamples.push({ x, z, reason: 'river clearance', limit: footprintRadius });
          continue;
        }
        placements.push({
          x,
          z,
          rotation,
          y: support.datum,
          foundationDepth: Math.max(input.house.foundationDepth ?? 0.17, support.depth),
        });
      }
      if (placements.length >= input.houseCount) break;
    }
    context.logger.info(
      {
        requestedHouseCount: input.houseCount,
        placedHouseCount: placements.length,
        candidateAttempts,
        clearingCount: sites.length,
        footprint: { width: buildingWidth, depth: buildingDepth, conservativeRadius: footprintRadius },
        trailClearance,
        minimumHouseSpacing: input.minimumSpacing,
        maximumSlope: input.maximumSlope,
        rejectionCounts: rejectedCandidates,
        rejectedCandidateSamples: rejectedSamples,
        selectedSites: placements,
      },
      'House placement search completed',
    );
    if (placements.length < input.houseCount)
      context.logger.warn(
        { requestedHouseCount: input.houseCount, placedHouseCount: placements.length },
        'House placement could not satisfy the requested house count',
      );
    placements.forEach((site, index) => {
      const house = builder.build(
        { ...input.house, seed: input.seed + index + 1, foundationDepth: site.foundationDepth },
        context.child(`house-${index + 1}`),
      );
      house.position.set(site.x, site.y, site.z);
      house.rotation.y = site.rotation;
      house.name = `Cabin ${index + 1}`;
      houseGroup.add(house);
      const width = Number(house.properties.width);
      const depth = Number(house.properties.depth);
      const anchor = {
        id: `${houseGroup.metadata.id}:placed-house:${index}`,
        name: `House site ${index + 1}`,
        type: AnchorKind.BuildingSite,
        description: 'Occupied building footprint and safety clearance around a generated house.',
        position: [site.x, site.y, site.z] as const,
        rotation: [0, site.rotation, 0] as const,
        shape: { kind: 'box' as const, size: [width + 8, 3, depth + 8] as const },
        visible: false,
        tags: ['building-site', 'occupied', 'avoid-vegetation'],
      };
      houseGroup.addAnchor(anchor);
      landscape.addAnchor(anchor);
    });
    houseGroup.setProperty('houseCount', placements.length);
    houseGroup.userData.placementSites = placements;
    landscape.add(houseGroup);
    return houseGroup;
  },
});

function pointSegmentDistance(
  x: number,
  z: number,
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const t =
    lengthSquared === 0 ? 0 : THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lengthSquared, 0, 1);
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}
