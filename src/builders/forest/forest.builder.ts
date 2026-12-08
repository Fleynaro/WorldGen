import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import { ForestBuilderInputSchema, type ForestBuilderInput } from './forest.schema';
import { landscapeHeightAt, getTerrainData } from '../landscape/landscape.builder';
import { nearCaveEntrance } from '../caves/cave-access';
import { defaultTreeInput, TreePropertiesSchema, type TreeBuilderInput } from '../trees/conifer/tree.schema';
import { ObjectKind as ObjectTypes } from '../../core/schema/common';

const ForestPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable object name.',
      schema.string('The forest name.'),
    ),
    description: schema.field(
      'Description',
      'Description of the generated forest.',
      schema.string('The forest description.'),
    ),
    treeCount: schema.field(
      'Tree count',
      'Number of instantiated trees.',
      schema.number({ description: 'Tree instance count.' }),
    ),
    treeHeight: schema.field(
      'Average tree height',
      'Average tree height in world units.',
      schema.number({ description: 'Average tree height.' }),
    ),
    trunkThickness: schema.field(
      'Trunk thickness',
      'Base trunk radius passed into the tree builder.',
      schema.number({ description: 'Tree trunk radius.' }),
    ),
    canopyDensity: schema.field(
      'Canopy density',
      'Canopy fullness passed into the tree builder.',
      schema.number({ description: 'Tree canopy density.' }),
    ),
    branchDensity: schema.field(
      'Branch density',
      'Branch tier count passed into the tree builder.',
      schema.number({ description: 'Tree branch tier count.' }),
    ),
    species: schema.field(
      'Species mix',
      'Species selection used for this forest.',
      schema.string('The forest species profile.'),
    ),
  },
  'Inspectable forest properties.',
);

type TreePlacement = { x: number; z: number; y: number; scale: number; rotation: number; species: number };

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

export const forestBuilder = defineBuilder<ForestBuilderInput, WorldObject>({
  id: 'forest.distribution',
  name: 'Terrain-aware forest',
  description:
    'Selects suitable terrain using elevation, slope, river, clearing, building, and trail anchors, then instances registered tree builders.',
  builderType: BuilderKind.Vegetation,
  outputType: ObjectKind.Forest,
  inputSchema: ForestBuilderInputSchema,
  build(rawInput, context) {
    const input = ForestBuilderInputSchema.parse(rawInput, 'forest.input');
    const landscape = input.landscape;
    const terrain = getTerrainData(landscape);
    const random = createBuildContext(input.seed, context.namespace).random;
    const width = Number(landscape.properties.width);
    const spacing = input.minimumSpacing;
    // Half a spacing on either side of a seam preserves cross-tile tree clearance.
    const placementExtent = landscape.userData.streamCoordinates ? width / 2 - spacing / 2 : width * 0.46;
    const cellSize = spacing * 0.78;
    const occupied = new Map<string, [number, number][]>();
    const placements: TreePlacement[] = [];
    const speciesCount = input.species === 'mixed' ? 2 : 1;
    const species =
      input.species === 'birch' ? ['birch'] : input.species === 'pine' ? ['pine'] : ['pine', 'birch'];

    const treeBuilderDefinition = context.registry?.resolve({
      builderType: BuilderKind.Vegetation,
      outputType: ObjectTypes.Tree,
      where: (builder) => builder.id.startsWith('tree.'),
    });
    if (!treeBuilderDefinition)
      throw new RangeError(
        'The forest builder requires a registered tree builder that returns a tree object.',
      );
    const treeInputs: TreeBuilderInput[] = species.map((treeSpecies, index) => ({
      ...defaultTreeInput,
      seed: input.seed + index,
      species: treeSpecies as TreeBuilderInput['species'],
      height: input.treeHeight,
      trunkThickness: input.trunkThickness,
      canopyDensity: input.canopyDensity,
      branchDensity: input.branchDensity,
    }));
    const prototypes = treeInputs.map((treeInput, index) =>
      treeBuilderDefinition.build(treeInput, context.child(`tree-prototype-${index}`)),
    );

    const trailRoutes = landscape.userData.trailRoutes as { x: number; z: number }[][] | undefined;
    const buildingAnchors = landscape.anchors.filter((anchor) => anchor.type === AnchorKind.BuildingSite);
    const clearings = terrain.clearings;
    const forbidden = (x: number, z: number): boolean => {
      if (Math.max(Math.abs(x), Math.abs(z)) > placementExtent) return true;
      if (nearCaveEntrance(landscape, x, z, Math.max(3, input.clearingRadius))) return true;
      if (
        clearings.some(
          (clearing) => Math.hypot(x - clearing.x, z - clearing.z) < clearing.radius + input.clearingRadius,
        )
      )
        return true;
      if (
        buildingAnchors.some(
          (anchor) =>
            Math.hypot(x - anchor.position[0], z - anchor.position[2]) <
            Number(landscape.properties.width) * 0.01 + input.clearingRadius,
        )
      )
        return true;
      if (
        terrain.rivers.some((river) =>
          river.points.some(
            (point, index) =>
              index > 0 &&
              pointSegmentDistance(x, z, river.points[index - 1]!, point) < river.width * 1.45 + 2,
          ),
        )
      )
        return true;
      if (
        trailRoutes?.some((route) =>
          route.some(
            (point, index) =>
              index > 0 &&
              index % 3 === 0 &&
              pointSegmentDistance(x, z, route[index - 1]!, point) < input.clearingRadius + 3,
          ),
        )
      )
        return true;
      return false;
    };
    const maxAttempts = input.treeCount * 36;
    let candidateAttempts = 0;
    const rejectedCandidates = { forbiddenZone: 0, snowLine: 0, slope: 0, spacing: 0 };
    const rejectedSamples: { x: number; z: number; reason: string; value?: number; limit?: number }[] = [];
    for (let attempt = 0; attempt < maxAttempts && placements.length < input.treeCount; attempt++) {
      candidateAttempts++;
      const x = random.range(-placementExtent, placementExtent);
      const z = random.range(-placementExtent, placementExtent);
      const y = landscapeHeightAt(landscape, x, z);
      if (forbidden(x, z)) {
        rejectedCandidates.forbiddenZone++;
        if (rejectedSamples.length < 20)
          rejectedSamples.push({ x, z, reason: 'river, path, house, clearing, or world edge' });
        continue;
      }
      if (y > Number(landscape.properties.snowLine) * 1.08) {
        rejectedCandidates.snowLine++;
        if (rejectedSamples.length < 20)
          rejectedSamples.push({
            x,
            z,
            reason: 'snow line',
            value: y,
            limit: Number(landscape.properties.snowLine) * 1.08,
          });
        continue;
      }
      const slope =
        Math.hypot(
          landscapeHeightAt(landscape, x + 1.5, z) - landscapeHeightAt(landscape, x - 1.5, z),
          landscapeHeightAt(landscape, x, z + 1.5) - landscapeHeightAt(landscape, x, z - 1.5),
        ) / 3;
      if (slope > input.maximumSlope) {
        rejectedCandidates.slope++;
        if (rejectedSamples.length < 20)
          rejectedSamples.push({ x, z, reason: 'maximum slope', value: slope, limit: input.maximumSlope });
        continue;
      }
      const gx = Math.floor(x / cellSize);
      const gz = Math.floor(z / cellSize);
      let tooClose = false;
      for (let ox = -1; ox <= 1; ox++)
        for (let oz = -1; oz <= 1; oz++) {
          for (const [otherX, otherZ] of occupied.get(`${gx + ox}:${gz + oz}`) ?? [])
            if (Math.hypot(x - otherX, z - otherZ) < spacing) tooClose = true;
        }
      if (tooClose) {
        rejectedCandidates.spacing++;
        if (rejectedSamples.length < 20)
          rejectedSamples.push({ x, z, reason: 'minimum tree spacing', limit: spacing });
        continue;
      }
      const cell = occupied.get(`${gx}:${gz}`) ?? [];
      cell.push([x, z]);
      occupied.set(`${gx}:${gz}`, cell);
      const speciesIndex = Math.floor(random.next() * speciesCount);
      placements.push({
        x,
        z,
        y,
        scale:
          (input.treeHeight / defaultTreeInput.height) *
          random.range(1 - input.heightVariation, 1 + input.heightVariation),
        rotation: random.range(0, Math.PI * 2),
        species: speciesIndex,
      });
    }
    context.logger.info(
      {
        requestedTreeCount: input.treeCount,
        placedTreeCount: placements.length,
        candidateAttempts,
        maxCandidateAttempts: maxAttempts,
        rejectionCounts: rejectedCandidates,
        rejectedCandidateSamples: rejectedSamples,
        riverCount: terrain.rivers.length,
        clearingCount: terrain.clearings.length,
        trailCount: trailRoutes?.length ?? 0,
        buildingSiteCount: buildingAnchors.length,
        placedTreeSamples: placements.slice(0, 60).map(({ x, y, z, scale, species: speciesIndex }) => ({
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          z: Number(z.toFixed(2)),
          scale: Number(scale.toFixed(3)),
          species: species[speciesIndex],
        })),
        omittedPlacementSampleCount: Math.max(0, placements.length - 60),
      },
      'Forest distribution search completed',
    );
    if (placements.length < input.treeCount)
      context.logger.warn(
        { requestedTreeCount: input.treeCount, placedTreeCount: placements.length },
        'Forest placement could not satisfy the requested tree count',
      );

    const displayName = 'Generated Forest';
    const forest = new WorldObject({
      id: stableId(context, 'forest'),
      objectType: ObjectKind.Forest,
      displayName,
      description: `A ${input.species} forest with ${placements.length} trees placed outside roads, rivers, buildings, and open clearings.`,
      builderId: 'forest.distribution',
      seed: input.seed,
      propertySchema: ForestPropertiesSchema,
      properties: {
        displayName,
        description: 'Terrain-aware tree distribution with documented forest-zone anchors.',
        treeCount: placements.length,
        treeHeight: input.treeHeight,
        trunkThickness: input.trunkThickness,
        canopyDensity: input.canopyDensity,
        branchDensity: input.branchDensity,
        species: input.species,
      },
    });
    forest.userData.treePositions = placements.map(({ x, z, y }) => ({ x, z, y }));
    forest.userData.selectionBounds = [width * 0.9, 48, width * 0.9];
    const treeObjects = placements.map((placement, index) => {
      const selectedSpecies = species[placement.species] as string;
      const inputForTree = treeInputs[placement.species]!;
      const displayName = `${selectedSpecies[0]!.toUpperCase()}${selectedSpecies.slice(1)} Tree ${index + 1}`;
      const tree = new WorldObject({
        id: stableId(context.child(`tree-instance-${index}`), 'tree'),
        objectType: ObjectKind.Tree,
        displayName,
        description: `A ${selectedSpecies} tree placed in this generated forest.`,
        builderId: treeBuilderDefinition.id,
        seed: input.seed + index,
        propertySchema: TreePropertiesSchema,
        properties: {
          displayName,
          description: `A ${selectedSpecies} tree placed in this generated forest.`,
          species: selectedSpecies,
          height: inputForTree.height,
          trunkThickness: inputForTree.trunkThickness,
          canopyDensity: inputForTree.canopyDensity,
          branchDensity: inputForTree.branchDensity,
          branchSpread: inputForTree.branchSpread,
          foliageColor: inputForTree.foliageColor,
          barkColor: inputForTree.barkColor,
        },
      });
      tree.position.set(placement.x, placement.y, placement.z);
      tree.rotation.y = placement.rotation;
      tree.scale.setScalar(placement.scale);
      tree.userData.selectionBounds = [
        inputForTree.height * inputForTree.branchSpread * inputForTree.canopyDensity * 2,
        inputForTree.height,
        inputForTree.height * inputForTree.branchSpread * inputForTree.canopyDensity * 2,
      ];
      tree.addAnchor({
        id: `${tree.metadata.id}:canopy`,
        name: 'Canopy volume',
        type: AnchorKind.Forest,
        description: 'Approximate tree crown volume used for foliage and clearance queries.',
        position: [0, inputForTree.height * 0.72, 0],
        shape: {
          kind: 'box',
          size: [
            inputForTree.height * inputForTree.branchSpread * 2,
            inputForTree.height * 0.55,
            inputForTree.height * inputForTree.branchSpread * 2,
          ],
        },
        visible: false,
        tags: ['tree', 'canopy', 'clearance'],
      });
      forest.add(tree);
      return tree;
    });
    prototypes.forEach((prototype, speciesIndex) => {
      const instances = placements.filter((placement) => placement.species === speciesIndex);
      const sourceMeshes: THREE.Mesh[] = [];
      prototype.traverse((node) => {
        if (node instanceof THREE.Mesh) sourceMeshes.push(node);
      });
      for (const [partIndex, source] of sourceMeshes.entries()) {
        const instanceMesh = new THREE.InstancedMesh(
          source.geometry,
          source.material,
          Math.max(1, instances.length),
        );
        instanceMesh.name = `forest:${species[speciesIndex]}:${source.name || partIndex}`;
        instanceMesh.userData.treeObjectIds = instances.map(
          (placement) => treeObjects[placements.indexOf(placement)]!.metadata.id,
        );
        instanceMesh.castShadow = true;
        instanceMesh.receiveShadow = true;
        const prototypeMatrix = new THREE.Matrix4();
        const treeTransform = new THREE.Matrix4();
        const rotation = new THREE.Quaternion();
        const position = new THREE.Vector3();
        const scale = new THREE.Vector3();
        const euler = new THREE.Euler();
        const matrix = new THREE.Matrix4();
        source.updateMatrix();
        prototypeMatrix.copy(source.matrix);
        instances.forEach((placement, instanceIndex) => {
          position.set(placement.x, placement.y, placement.z);
          euler.set(0, placement.rotation, 0);
          rotation.setFromEuler(euler);
          scale.set(placement.scale, placement.scale, placement.scale);
          treeTransform.compose(position, rotation, scale);
          matrix.multiplyMatrices(treeTransform, prototypeMatrix);
          instanceMesh.setMatrixAt(instanceIndex, matrix);
        });
        instanceMesh.instanceMatrix.needsUpdate = true;
        forest.add(instanceMesh);
      }
    });
    const sampleTree = placements.slice(0, 5);
    sampleTree.forEach((tree, index) => {
      forest.addAnchor({
        id: `${forest.metadata.id}:tree-sample:${index}`,
        name: `Tree sample ${index + 1}`,
        type: AnchorKind.Forest,
        description: 'Representative tree placement point used to inspect forest distribution.',
        position: [tree.x, tree.y, tree.z],
        shape: { kind: 'point' },
        visible: false,
        tags: ['tree', 'distribution'],
      });
    });
    forest.addAnchor({
      id: `${forest.metadata.id}:forest-zone`,
      name: 'Forest distribution',
      type: AnchorKind.Forest,
      description:
        'Instanced tree distribution area. Existing trails, rivers, clearings, and house sites are excluded.',
      position: [0, 0, 0],
      shape: { kind: 'box', size: [width * 0.9, 3, width * 0.9] },
      visible: false,
      tags: ['forest', 'distribution'],
    });
    landscape.add(forest);
    return forest;
  },
});
