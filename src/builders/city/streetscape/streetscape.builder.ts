import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import { landscapeHeightAt } from '../../landscape/landscape.builder';
import type { CityPlan, CityRoadRoute } from '../city-plan';
import { CityStreetscapeInputSchema, type CityStreetscapeInput } from './streetscape.schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { schema } from '../../../core/schema/schema';

const StreetscapePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    lampCount: schema.field(
      'Streetlights',
      'Number of streetlights placed beside walkways.',
      schema.number({ description: 'Streetlight count.' }),
    ),
    signCount: schema.field(
      'Traffic signs',
      'Number of visible major traffic signs.',
      schema.number({ description: 'Traffic sign count.' }),
    ),
    plantedCount: schema.field(
      'Planting',
      'Number of planted medians and street planters.',
      schema.number({ description: 'Planting feature count.' }),
    ),
  },
  'City street detail counts.',
);

function routeLength(route: CityRoadRoute): number {
  return route.points.slice(1).reduce((length, point, index) => {
    const previous = route.points[index]!;
    return length + Math.hypot(point.x - previous.x, point.z - previous.z);
  }, 0);
}

export const cityStreetscapeBuilder = defineBuilder<CityStreetscapeInput, WorldObject>({
  preview: {
    mode: 'on-demand',
    reason: 'This preview builds a multi-layer city with many meshes and generated sub-builders.',
  },
  id: 'city.streetscape',
  name: 'City streetscape details',
  description:
    'Places streetlights, traffic signs, planted medians, and low-poly street trees along pedestrian edges.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.CityInfrastructure,
  inputSchema: CityStreetscapeInputSchema,
  build(rawInput, context) {
    const input = CityStreetscapeInputSchema.parse(rawInput, 'city-streetscape.input');
    const plan = input.roads.userData.cityRoadPlan as CityPlan | undefined;
    if (!plan) throw new TypeError('Streetscape placement requires a generated city road plan.');
    const result = new WorldObject({
      id: stableId(context, 'city-streetscape'),
      objectType: ObjectKind.CityInfrastructure,
      displayName: 'City Streetscape',
      description:
        'Pedestrian lighting, road signs, planted medians, and street trees arranged along the city road hierarchy.',
      builderId: 'city.streetscape',
      seed: input.seed,
      propertySchema: StreetscapePropertiesSchema,
      properties: {
        displayName: 'City Streetscape',
        description: 'Streetlights, signs, medians, planters, and trees.',
        lampCount: 0,
        signCount: 0,
        plantedCount: 0,
      },
    });
    const lampGeometry = new THREE.CylinderGeometry(0.12, 0.22, 6.2, 8);
    const lampMaterial = new THREE.MeshStandardMaterial({
      color: '#465254',
      roughness: 0.58,
      metalness: 0.52,
    });
    const lampCount = Math.max(
      1,
      Math.round(plan.roads.reduce((sum, route) => sum + routeLength(route), 0) / (34 / input.density)),
    );
    const lampInstances = new THREE.InstancedMesh(lampGeometry, lampMaterial, lampCount);
    const lampHeadGeometry = new THREE.BoxGeometry(1.1, 0.18, 0.4);
    const lampHeadMaterial = new THREE.MeshStandardMaterial({
      color: '#d9d2ad',
      emissive: '#d6c685',
      emissiveIntensity: 0.36,
      roughness: 0.45,
    });
    const lampHeads = new THREE.InstancedMesh(lampHeadGeometry, lampHeadMaterial, lampCount);
    const dummy = new THREE.Object3D();
    let lampIndex = 0;
    let signCount = 0;
    let plantedCount = 0;
    plan.roads.forEach((route, routeIndex) => {
      if (route.roadClass === 'highway') return;
      const routeSteps = Math.max(2, Math.ceil(routeLength(route) / (34 / input.density)));
      for (let step = 0; step < routeSteps && lampIndex < lampCount; step++) {
        const t = (step + (routeIndex % 2) * 0.5) / routeSteps;
        const segment = Math.min(route.points.length - 2, Math.floor(t * (route.points.length - 1)));
        const start = route.points[segment]!;
        const end = route.points[segment + 1]!;
        const tangentLength = Math.hypot(end.x - start.x, end.z - start.z) || 1;
        const tangentX = (end.x - start.x) / tangentLength;
        const tangentZ = (end.z - start.z) / tangentLength;
        const normalX = -tangentZ;
        const normalZ = tangentX;
        const side = (lampIndex + routeIndex) % 2 === 0 ? 1 : -1;
        const x =
          THREE.MathUtils.lerp(start.x, end.x, t * (route.points.length - 1) - segment) +
          normalX * side * (route.width * 0.5 + 3.1);
        const z =
          THREE.MathUtils.lerp(start.z, end.z, t * (route.points.length - 1) - segment) +
          normalZ * side * (route.width * 0.5 + 3.1);
        const y = landscapeHeightAt(input.landscape, x, z);
        dummy.position.set(x, y + 3.1, z);
        dummy.rotation.set(0, Math.atan2(tangentX, tangentZ) + side * 0.45, 0);
        dummy.updateMatrix();
        lampInstances.setMatrixAt(lampIndex, dummy.matrix);
        dummy.position.set(x + tangentX * side * 0.52, y + 6.0, z + tangentZ * side * 0.52);
        dummy.updateMatrix();
        lampHeads.setMatrixAt(lampIndex, dummy.matrix);
        lampIndex++;
      }
      if (route.roadClass === 'boulevard') {
        const medianMaterial = new THREE.MeshStandardMaterial({ color: '#667851', roughness: 0.95 });
        const point = route.points[Math.floor(route.points.length / 2)]!;
        const median = new THREE.Mesh(new THREE.BoxGeometry(11, 0.24, 5), medianMaterial);
        median.position.set(point.x, landscapeHeightAt(input.landscape, point.x, point.z) + 1.35, point.z);
        median.name = `streetscape:planted-median:${route.id}`;
        median.receiveShadow = true;
        result.add(median);
        const tree = new THREE.Mesh(
          new THREE.IcosahedronGeometry(2.5, 1),
          new THREE.MeshStandardMaterial({ color: '#6f8a60', roughness: 0.9 }),
        );
        tree.position.set(point.x, median.position.y + 2.5, point.z);
        tree.name = `streetscape:median-tree:${route.id}`;
        result.add(tree);
        plantedCount++;
      }
    });
    lampInstances.count = lampIndex;
    lampHeads.count = lampIndex;
    lampInstances.instanceMatrix.needsUpdate = true;
    lampHeads.instanceMatrix.needsUpdate = true;
    lampInstances.name = 'streetscape:streetlight-poles';
    lampHeads.name = 'streetscape:streetlight-heads';
    lampInstances.castShadow = true;
    lampHeads.castShadow = true;
    result.add(lampInstances, lampHeads);

    const signMaterial = new THREE.MeshStandardMaterial({
      color: '#d34d40',
      roughness: 0.56,
      metalness: 0.08,
    });
    const signPostMaterial = new THREE.MeshStandardMaterial({
      color: '#596465',
      roughness: 0.6,
      metalness: 0.55,
    });
    for (let index = 1; index < plan.junctions.length; index += 4) {
      const point = plan.junctions[index]!;
      const y = landscapeHeightAt(input.landscape, point.x, point.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), signPostMaterial);
      post.position.set(point.x + 10, y + 1.6, point.z + 7);
      post.name = `streetscape:traffic-sign-post:${index}`;
      post.castShadow = true;
      result.add(post);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.14), signMaterial);
      sign.position.set(point.x + 10, y + 3.1, point.z + 7);
      sign.name = `streetscape:stop-sign:${index}`;
      sign.castShadow = true;
      result.add(sign);
      result.addAnchor({
        id: `${result.metadata.id}:traffic-control:${index}`,
        name: `Traffic control ${signCount + 1}`,
        type: AnchorKind.PlacementSurface,
        description: 'Road sign placement next to a major city junction.',
        position: [point.x + 10, y + 3.1, point.z + 7],
        shape: { kind: 'box', size: [2.2, 4, 1] },
        visible: false,
        tags: ['city', 'traffic-sign', 'junction'],
      });
      signCount++;
    }
    result.addAnchor({
      id: `${result.metadata.id}:street-light-coverage`,
      name: 'Street lighting coverage',
      type: AnchorKind.PlacementSurface,
      description: 'Pedestrian lighting corridor along the non-highway street network.',
      position: [0, 0, 0],
      shape: { kind: 'box', size: [plan.footprint, 12, plan.footprint] },
      visible: false,
      tags: ['city', 'lighting', 'streetscape'],
    });
    result.properties.lampCount = lampIndex;
    result.properties.signCount = signCount;
    result.properties.plantedCount = plantedCount;
    context.logger.info(
      {
        lampCount: lampIndex,
        signCount,
        plantedMedianCount: plantedCount,
        routeCount: plan.roads.length,
        density: input.density,
      },
      'City streetscape features placed',
    );
    return result;
  },
});
