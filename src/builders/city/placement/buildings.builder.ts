import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import { createBuildContext } from '../../../core/builders/build-context';
import { getTerrainData, landscapeHeightAt } from '../../landscape/landscape.builder';
import { sampleFoundation } from '../../house-placement/foundation';
import {
  allocateCityLots,
  buildingHeightForDistance,
  lotEnvelope,
  type CityDistrict,
  type CityPlan,
  type CityLot,
} from '../city-plan';
import {
  CityBuildingsInputSchema,
  CityBuildingsPropertiesSchema,
  type CityBuildingsInput,
} from './buildings.schema';

type BuildingChoice = { readonly id: string; readonly minimumFloors: number; readonly maximumFloors: number };
const choiceSets: Record<CityDistrict, readonly BuildingChoice[]> = {
  downtown: [
    { id: 'city.skyscraper', minimumFloors: 22, maximumFloors: 52 },
    { id: 'city.office-tower', minimumFloors: 12, maximumFloors: 30 },
    { id: 'city.business-center', minimumFloors: 8, maximumFloors: 22 },
    { id: 'city.theater', minimumFloors: 3, maximumFloors: 6 },
    { id: 'city.civic-center', minimumFloors: 4, maximumFloors: 10 },
  ],
  commercial: [
    { id: 'city.office-tower', minimumFloors: 9, maximumFloors: 25 },
    { id: 'city.business-center', minimumFloors: 7, maximumFloors: 18 },
    { id: 'city.apartments', minimumFloors: 5, maximumFloors: 13 },
    { id: 'city.theater', minimumFloors: 3, maximumFloors: 6 },
    { id: 'city.civic-center', minimumFloors: 4, maximumFloors: 9 },
  ],
  'mixed-use': [
    { id: 'city.apartments', minimumFloors: 4, maximumFloors: 11 },
    { id: 'city.business-center', minimumFloors: 5, maximumFloors: 13 },
    { id: 'city.house', minimumFloors: 1, maximumFloors: 3 },
    { id: 'city.theater', minimumFloors: 3, maximumFloors: 5 },
    { id: 'city.civic-center', minimumFloors: 3, maximumFloors: 7 },
  ],
  residential: [
    { id: 'city.house', minimumFloors: 1, maximumFloors: 3 },
    { id: 'city.apartments', minimumFloors: 3, maximumFloors: 8 },
    { id: 'city.civic-center', minimumFloors: 3, maximumFloors: 6 },
  ],
  industrial: [
    { id: 'city.warehouse', minimumFloors: 1, maximumFloors: 3 },
    { id: 'city.house', minimumFloors: 1, maximumFloors: 2 },
  ],
};

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const facades = ['#b2aa98', '#9eaaa4', '#aa927c', '#77888c', '#c2b69d', '#82918d', '#998a7d'] as const;
const accents = ['#43585f', '#74604b', '#687a66', '#84624f', '#c0a56d'] as const;

export const cityBuildingPlacementBuilder = defineBuilder<CityBuildingsInput, WorldObject>({
  preview: {
    mode: 'on-demand',
    reason: 'This preview builds a multi-layer city with many meshes and generated sub-builders.',
  },
  id: 'city.buildings',
  name: 'Roadside city building placement',
  description:
    'Fills dry street-frontage lots with varied architecture and a high-to-low downtown skyline gradient.',
  builderType: BuilderKind.Placement,
  outputType: ObjectKind.CityBuildings,
  inputSchema: CityBuildingsInputSchema,
  build(rawInput, context) {
    const input = CityBuildingsInputSchema.parse(rawInput, 'city-buildings.input');
    const plan = input.roads.userData.cityRoadPlan as CityPlan | undefined;
    if (!plan) throw new TypeError('The supplied road network does not contain a city road plan.');
    const riverData = getTerrainData(input.landscape).rivers;
    const lots = allocateCityLots(plan, { density: input.density, rivers: riverData });
    const buildings = new WorldObject({
      id: stableId(context, 'city-buildings'),
      objectType: ObjectKind.CityBuildings,
      displayName: 'City Buildings',
      description: `${lots.length} frontage lots are filled from the downtown tower core out through mixed-use and residential districts.`,
      builderId: 'city.buildings',
      seed: input.seed,
      propertySchema: CityBuildingsPropertiesSchema,
      properties: {
        displayName: 'City Buildings',
        description: 'Seeded varied architecture placed beside streets and away from rivers.',
        acceptedLots: 0,
        rejectedLots: 0,
      },
    });
    const registry = context.registry;
    if (!registry) throw new Error('City building placement requires a builder registry.');
    const occupiedLots: CityLot[] = [];
    let acceptedLots = 0;
    let rejectedLots = 0;
    const styleCounts = new Map<string, number>();
    // Reserve the nearest suitable downtown site for a landmark before choosing surrounding styles.
    const orderedLots = [...lots].sort((a, b) => a.distanceToDowntown - b.distanceToDowntown);
    orderedLots.forEach((lot, index) => {
      // Assess the whole reserved oriented envelope, including facade projections.
      const support = sampleFoundation(
        (x, z) => landscapeHeightAt(input.landscape, x, z),
        lot.x,
        lot.z,
        lot.yaw,
        lot.envelopeWidth,
        lot.envelopeDepth,
      );
      if (support.slope > 0.3 || support.depth > 4.5) {
        rejectedLots++;
        context.logger.debug(
          { lotIndex: index, district: lot.district, slope: support.slope, foundationDepth: support.depth },
          'City lot rejected due to terrain',
        );
        return;
      }
      const random = seededRandom(input.seed + index * 7919);
      const candidates =
        input.urbanScale === 'town'
          ? choiceSets[lot.district].filter(
              (candidate) => candidate.id !== 'city.skyscraper' && candidate.id !== 'city.office-tower',
            )
          : choiceSets[lot.district];
      const availableChoices = candidates.length > 0 ? candidates : choiceSets.residential;
      const choice =
        input.urbanScale === 'city' && lot.district === 'downtown' && !styleCounts.has('city.skyscraper')
          ? choiceSets.downtown[0]!
          : availableChoices[Math.floor(random() * availableChoices.length)]!;
      const maximumFloors =
        input.urbanScale === 'town' ? Math.min(choice.maximumFloors, 8) : choice.maximumFloors;
      const minimumFloors = Math.min(choice.minimumFloors, maximumFloors);
      let floorCount = minimumFloors + Math.floor(random() * (maximumFloors - minimumFloors + 1));
      const gradient = buildingHeightForDistance(lot.distanceToDowntown, plan);
      if (choice.id === 'city.skyscraper' && input.urbanScale === 'city')
        floorCount = Math.max(floorCount, gradient + Math.round(random() * 7));
      // Cap the skyline by distance, including office towers in the commercial belt.
      const heightLimit =
        input.urbanScale === 'town'
          ? Math.min(8, gradient)
          : Math.max(3, gradient + (lot.district === 'downtown' ? 10 : 0));
      floorCount = Math.max(1, Math.min(floorCount, heightLimit, 60));
      const builder = registry.resolve({
        id: choice.id,
        builderType: BuilderKind.City,
        outputType: ObjectKind.CityBuilding,
      });
      const building = builder.build(
        {
          seed: input.seed + index * 17,
          width: lot.width,
          depth: lot.depth,
          floorCount,
          foundationDepth: Math.max(0.2, support.depth + 0.1),
          facadeColor: facades[Math.floor(random() * facades.length)]!,
          accentColor: accents[Math.floor(random() * accents.length)]!,
        },
        createBuildContext(input.seed + index * 17, `${context.namespace}/building-${index}`, registry),
      );
      // Builder geometry can exceed nominal width/depth. Validate the actual local bounds
      // before publishing the object; this also protects against future custom builders.
      building.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(building);
      const radiusX = Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x));
      const radiusZ = Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z));
      if (
        bounds.isEmpty() ||
        radiusX > lot.envelopeWidth / 2 + 0.001 ||
        radiusZ > lot.envelopeDepth / 2 + 0.001
      ) {
        rejectedLots++;
        context.logger.warn(
          { lotIndex: index, builderId: choice.id, radiusX, radiusZ, envelope: lotEnvelope(lot) },
          'Building geometry exceeds reserved lot',
        );
        // An unplaced object owns its generated geometry and materials.
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        building.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          geometries.add(node.geometry);
          for (const material of Array.isArray(node.material) ? node.material : [node.material])
            materials.add(material);
        });
        geometries.forEach((geometry) => geometry.dispose());
        materials.forEach((material) => material.dispose());
        return;
      }
      building.position.set(lot.x, support.datum + 0.12, lot.z);
      building.rotation.y = lot.yaw;
      buildings.add(building);
      occupiedLots.push(lot);
      buildings.addAnchor({
        id: `${buildings.metadata.id}:lot-${index}`,
        name: `Occupied lot ${index + 1}`,
        type: AnchorKind.BuildingSite,
        description: 'Reserved oriented building footprint, including facade projections and setbacks.',
        position: [lot.x, support.datum, lot.z],
        rotation: [0, lot.yaw, 0],
        shape: { kind: 'box', size: [lot.envelopeWidth, 0.3, lot.envelopeDepth] },
        visible: false,
        tags: ['city', 'building-site', 'occupied', lot.district],
      });
      styleCounts.set(choice.id, (styleCounts.get(choice.id) ?? 0) + 1);
      acceptedLots++;
      if (index % 25 === 0)
        context.logger.debug(
          {
            lotIndex: index,
            architecture: choice.id,
            district: lot.district,
            floors: floorCount,
            distanceToDowntown: Number(lot.distanceToDowntown.toFixed(1)),
          },
          'City building placed on frontage lot',
        );
    });
    buildings.properties.acceptedLots = acceptedLots;
    buildings.properties.rejectedLots = rejectedLots;
    buildings.userData.occupiedLots = occupiedLots;
    buildings.userData.architectureMix = Object.fromEntries(styleCounts);
    buildings.addAnchor({
      id: `${buildings.metadata.id}:building-collection`,
      name: 'Building collection',
      type: AnchorKind.BuildingSite,
      description:
        'Collection of residential, commercial, civic, and industrial structures arranged along the city street graph.',
      position: [0, 0, 0],
      shape: { kind: 'box', size: [plan.footprint, 80, plan.footprint] },
      visible: false,
      tags: ['city', 'building', 'districts', 'frontage'],
    });
    context.logger.info(
      {
        candidateLots: lots.length,
        acceptedLots,
        rejectedLots: buildings.properties.rejectedLots,
        architectureMix: Object.fromEntries(styleCounts),
        density: input.density,
      },
      'City frontage placement completed',
    );
    return buildings;
  },
});
