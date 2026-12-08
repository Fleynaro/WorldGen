import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import { GrassBuilderInputSchema, type GrassBuilderInput } from './grass.schema';
import { landscapeHeightAt, getTerrainData } from '../landscape/landscape.builder';
import { nearCaveEntrance } from '../caves/cave-access';

const GrassPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable name of the grass layer.',
      schema.string('The grass layer name.'),
    ),
    description: schema.field(
      'Description',
      'Description of grass distribution.',
      schema.string('The grass description.'),
    ),
    density: schema.field(
      'Density',
      'Density setting used for grass placement.',
      schema.number({ description: 'Grass density setting.' }),
    ),
    bladeHeight: schema.field(
      'Blade height',
      'Average blade height.',
      schema.number({ description: 'Blade height.' }),
    ),
    clumpSize: schema.field(
      'Clump size',
      'Horizontal scale of each grass clump.',
      schema.number({ description: 'Grass clump size.' }),
    ),
    flowerDensity: schema.field(
      'Wildflowers',
      'Probability of adding a flower accent.',
      schema.number({ description: 'Wildflower probability.' }),
    ),
  },
  'Inspectable grass-layer properties.',
);

function bladeGeometry(): THREE.BufferGeometry {
  const positions = [
    -0.07, 0, 0, 0.07, 0, 0, 0, 0.72, 0.035, 0, 0, -0.07, 0, 0, 0.07, 0.035, 0.7, 0, -0.045, 0, 0.01, 0.045,
    0, -0.01, -0.12, 0.54, 0.025,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export const grassBuilder = defineBuilder<GrassBuilderInput, WorldObject>({
  id: 'grass.biome-aware',
  name: 'Biome-aware grass',
  description:
    'Scatters meadow and forest-floor grass from terrain anchors while respecting paths, rivers, and house footprints.',
  builderType: BuilderKind.Vegetation,
  outputType: ObjectKind.Grass,
  inputSchema: GrassBuilderInputSchema,
  build(rawInput, context) {
    const input = GrassBuilderInputSchema.parse(rawInput, 'grass.input');
    const landscape = input.landscape;
    const data = getTerrainData(landscape);
    const width = Number(landscape.properties.width);
    const random = createBuildContext(input.seed, context.namespace).random;
    const extent = landscape.userData.streamCoordinates ? width / 2 - 0.25 : width * 0.48;
    const displayName = 'Grass Layer';
    const grass = new WorldObject({
      id: stableId(context, 'grass'),
      objectType: ObjectKind.Grass,
      displayName,
      description: 'Seeded grass clumps and wildflower accents distributed across meadows and forest floors.',
      builderId: 'grass.biome-aware',
      seed: input.seed,
      propertySchema: GrassPropertiesSchema,
      properties: {
        displayName,
        description: 'Procedural grass clumps with biome-aware palette and placement exclusions.',
        density: input.density,
        bladeHeight: input.bladeHeight,
        clumpSize: input.clumpSize,
        flowerDensity: input.flowerDensity,
      },
    });
    const count = Math.min(9000, Math.round(((width * width) / 22) * input.density));
    const treePositions = landscape.children
      .filter((child) => child instanceof WorldObject && child.metadata.objectType === ObjectKind.Forest)
      .flatMap(
        (forest) =>
          (forest.userData.treePositions as { x: number; z: number; y: number }[] | undefined) ?? [],
      );
    const trailRoutes = landscape.userData.trailRoutes as { x: number; z: number }[][] | undefined;
    const occupiedHouses = landscape.anchors.filter(
      (anchor) => anchor.type === AnchorKind.BuildingSite && anchor.tags.includes('occupied'),
    );
    const meadowMatrices: THREE.Matrix4[] = [];
    const forestMatrices: THREE.Matrix4[] = [];
    const flowerMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    let candidateAttempts = 0;
    let rejectedByRiver = 0;
    let rejectedByTrail = 0;
    let rejectedByHouse = 0;
    for (
      let attempt = 0;
      attempt < count * 5 && meadowMatrices.length + forestMatrices.length < count;
      attempt++
    ) {
      candidateAttempts++;
      const x = random.range(-extent, extent);
      const z = random.range(-extent, extent);
      if (nearCaveEntrance(landscape, x, z, input.clumpSize + 1)) continue;
      const y = landscapeHeightAt(landscape, x, z);
      if (
        data.rivers.some((river) =>
          river.points.some(
            (point, index) =>
              index > 0 &&
              pointSegmentDistance(x, z, river.points[index - 1]!, point) <
                river.width * 1.35 + input.clumpSize,
          ),
        )
      ) {
        rejectedByRiver++;
        continue;
      }
      if (
        input.keepClearOfPaths &&
        trailRoutes?.some((route) =>
          route.some(
            (point, index) =>
              index > 0 &&
              index % 3 === 0 &&
              pointSegmentDistance(x, z, route[index - 1]!, point) < input.clumpSize + 3,
          ),
        )
      ) {
        rejectedByTrail++;
        continue;
      }
      if (
        occupiedHouses.some(
          (anchor) =>
            Math.hypot(x - anchor.position[0], z - anchor.position[2]) <
            Math.max(anchor.shape.kind === 'box' ? anchor.shape.size[0] : 10, 10) * 0.5,
        )
      ) {
        rejectedByHouse++;
        continue;
      }
      const forestNearby = treePositions.some((tree) => Math.hypot(x - tree.x, z - tree.z) < 23);
      dummy.position.set(x, y + 0.32, z);
      dummy.rotation.set(0, random.range(0, Math.PI * 2), random.range(-0.08, 0.08));
      const variation = random.range(0.72, 1.55);
      dummy.scale.set(
        input.clumpSize * variation,
        input.bladeHeight * 2.35 * variation,
        input.clumpSize * variation,
      );
      dummy.updateMatrix();
      (forestNearby ? forestMatrices : meadowMatrices).push(dummy.matrix.clone());
      if (random.next() < input.flowerDensity) {
        dummy.position.y += input.bladeHeight * 0.4;
        dummy.scale.setScalar(0.36 + random.next() * 0.2);
        dummy.rotation.set(0, random.range(0, Math.PI * 2), 0);
        dummy.updateMatrix();
        flowerMatrices.push(dummy.matrix.clone());
      }
    }
    context.logger.info(
      {
        requestedGrassClumps: count,
        placedMeadowClumps: meadowMatrices.length,
        placedForestFloorClumps: forestMatrices.length,
        placedFlowers: flowerMatrices.length,
        candidateAttempts,
        rejectedByRiver,
        rejectedByTrail,
        rejectedByHouse,
        riverExclusionRadius: 'river width × 1.35 + clump size',
        terrainLift: 0.32,
        samplePlacements: [...meadowMatrices, ...forestMatrices].slice(0, 60).map((matrix) => {
          const position = new THREE.Vector3().setFromMatrixPosition(matrix);
          return {
            x: Number(position.x.toFixed(2)),
            y: Number(position.y.toFixed(2)),
            z: Number(position.z.toFixed(2)),
          };
        }),
        omittedPlacementSampleCount: Math.max(0, meadowMatrices.length + forestMatrices.length - 60),
      },
      'Grass placement search completed',
    );
    if (meadowMatrices.length + forestMatrices.length < count)
      context.logger.warn(
        { requestedGrassClumps: count, placedClumps: meadowMatrices.length + forestMatrices.length },
        'Grass placement stopped before reaching the requested density',
      );
    const geometry = bladeGeometry();
    const createInstanced = (name: string, color: string, matrices: THREE.Matrix4[]) => {
      if (matrices.length === 0) return;
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }),
        matrices.length,
      );
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      grass.add(mesh);
    };
    createInstanced('grass:meadow', input.meadowColor, meadowMatrices);
    createInstanced('grass:forest-floor', input.forestColor, forestMatrices);
    if (flowerMatrices.length > 0) {
      const flowerGeometry = new THREE.IcosahedronGeometry(0.13, 0);
      const flowers = new THREE.InstancedMesh(
        flowerGeometry,
        new THREE.MeshStandardMaterial({
          color: '#e7cb83',
          emissive: '#6d5226',
          emissiveIntensity: 0.12,
          roughness: 0.72,
        }),
        flowerMatrices.length,
      );
      flowers.name = 'grass:wildflowers';
      flowerMatrices.forEach((matrix, index) => flowers.setMatrixAt(index, matrix));
      flowers.instanceMatrix.needsUpdate = true;
      grass.add(flowers);
    }
    grass.addAnchor({
      id: `${grass.metadata.id}:meadow-grass`,
      name: 'Meadow grass region',
      type: AnchorKind.Meadow,
      description: 'Grass distribution across open meadow terrain.',
      position: [0, 0, 0],
      shape: { kind: 'box', size: [width * 0.88, 2, width * 0.88] },
      visible: false,
      tags: ['grass', 'meadow', 'vegetation'],
    });
    grass.addAnchor({
      id: `${grass.metadata.id}:forest-floor`,
      name: 'Forest-floor grass',
      type: AnchorKind.Forest,
      description: 'Biome-tinted grass beneath and near forest canopy regions.',
      position: [0, 0.1, 0],
      shape: { kind: 'box', size: [width * 0.78, 2, width * 0.78] },
      visible: false,
      tags: ['grass', 'forest-floor', 'vegetation'],
    });
    grass.userData.instanceCount = meadowMatrices.length + forestMatrices.length;
    landscape.add(grass);
    return grass;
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
