import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { BaseObjectPropertiesSchema } from '../../core/schema/common';
import { schema } from '../../core/schema/schema';
import { CityBuilderInputSchema, type CityBuilderInput } from './city.schema';
import type { CityPlan } from './city-plan';

const CityPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    footprint: schema.field(
      'Footprint',
      'Approximate urban layout diameter.',
      schema.number({ description: 'City footprint.' }),
    ),
    districtCount: schema.field(
      'Districts',
      'Number of named urban districts.',
      schema.number({ description: 'District count.' }),
    ),
    roadCount: schema.field(
      'Roads',
      'Number of routes in the street graph.',
      schema.number({ description: 'Road route count.' }),
    ),
    buildingCount: schema.field(
      'Buildings',
      'Number of occupied frontage lots.',
      schema.number({ description: 'Generated building count.' }),
    ),
  },
  'Inspectable city scale and generated content counts.',
);

export const cityBuilder = defineBuilder<CityBuilderInput, WorldObject>({
  preview: {
    mode: 'on-demand',
    reason: 'This preview builds a multi-layer city with many meshes and generated sub-builders.',
  },
  id: 'city.metropolis',
  name: 'Layered city composition',
  description:
    'Builds a deterministic downtown, connected road network, varied buildings, and detailed streetscape on low-relief terrain.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.City,
  inputSchema: CityBuilderInputSchema,
  build(rawInput, context) {
    const input = CityBuilderInputSchema.parse(rawInput, 'city.input');
    const registry = context.registry;
    if (!registry) throw new Error('City generation requires a builder registry to resolve its city layers.');

    const roads = registry
      .resolve({ id: input.roadsBuilderId, builderType: BuilderKind.City, outputType: ObjectKind.CityRoads })
      .build(
        {
          landscape: input.landscape,
          seed: input.seed,
          footprint: input.footprint,
          roadComplexity: input.roadComplexity,
          bridgeBuilderId: input.roadBridgeBuilderId,
        },
        context.child('roads'),
      );
    // All layers consume the plan produced by the selected road builder, not a second independent plan.
    const plan = roads.userData.cityRoadPlan as CityPlan | undefined;
    if (!plan) throw new TypeError('The selected city road builder did not publish its street plan.');
    const city = new WorldObject({
      id: stableId(context, 'city'),
      objectType: ObjectKind.City,
      displayName: 'Generated City',
      description:
        'A layered city with a downtown core, mixed-use districts, connected streets, river crossings, and neighborhood architecture.',
      builderId: 'city.metropolis',
      seed: input.seed,
      propertySchema: CityPropertiesSchema,
      properties: {
        displayName: 'Generated City',
        description: 'Inspectable urban layout, infrastructure, districts, and building collection.',
        footprint: plan.footprint,
        districtCount: 5,
        roadCount: plan.roads.length,
        buildingCount: 0,
      },
    });
    city.userData.cityPlan = plan;
    city.userData.districts = [
      { id: 'downtown', name: 'Downtown', radius: plan.downtownRadius },
      { id: 'commercial', name: 'Commercial Core', radius: plan.downtownRadius * 1.55 },
      { id: 'mixed-use', name: 'Mixed Use', radius: plan.downtownRadius * 2.1 },
      { id: 'residential', name: 'Residential', radius: plan.downtownRadius * 2.65 },
      { id: 'industrial', name: 'Outer District', radius: plan.footprint * 0.49 * Math.SQRT2 },
    ];
    city.add(roads);
    const buildings = registry
      .resolve({
        id: input.buildingsBuilderId,
        builderType: BuilderKind.Placement,
        outputType: ObjectKind.CityBuildings,
      })
      .build(
        {
          landscape: input.landscape,
          roads,
          seed: input.seed,
          density: input.buildingDensity,
          urbanScale: input.urbanScale,
        },
        context.child('buildings'),
      );
    city.add(buildings);
    const streetscape = registry
      .resolve({
        id: input.streetscapeBuilderId,
        builderType: BuilderKind.City,
        outputType: ObjectKind.CityInfrastructure,
      })
      .build(
        { landscape: input.landscape, roads, buildings, seed: input.seed, density: input.buildingDensity },
        context.child('streetscape'),
      );
    city.add(streetscape);
    city.properties.buildingCount = buildings.children.filter((child) => child instanceof WorldObject).length;
    // The shared urban lattice has downtown centers every two chunks, not one per district.
    if (!plan.districtPeriod || (context.chunk && context.chunk.x % 2 === 0 && context.chunk.z % 2 === 0)) city.addAnchor({
      id: `${city.metadata.id}:downtown`,
      name: 'Downtown district',
      type: AnchorKind.BuildingSite,
      description:
        'Central business district with the greatest concentration of tall buildings and major junctions.',
      position: [0, 0, 0],
      shape: { kind: 'box', size: [plan.downtownRadius * 2, 20, plan.downtownRadius * 2] },
      visible: false,
      tags: ['city', 'district', 'downtown', 'high-density'],
    });
    input.landscape.add(city);
    context.logger.info(
      {
        footprint: plan.footprint,
        roadCount: plan.roads.length,
        junctionCount: plan.junctions.length,
        buildingCount: city.properties.buildingCount,
        districtCount: 5,
      },
      'Layered city generated and attached to the landscape',
    );
    return city;
  },
});
