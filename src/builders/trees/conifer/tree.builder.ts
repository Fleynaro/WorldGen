import * as THREE from 'three';
import { ObjectKind, BuilderKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { TreeBuilderInputSchema, TreePropertiesSchema, type TreeBuilderInput } from './tree.schema';

const kindToName: Record<TreeBuilderInput['species'], string> = {
  pine: 'Pine',
  spruce: 'Spruce',
  birch: 'Birch',
};

export const treeBuilder = defineBuilder<TreeBuilderInput, WorldObject>({
  id: 'tree.conifer.procedural',
  name: 'Procedural tree',
  description: 'Builds a standalone parameterized tree with a trunk and editable branch tiers.',
  builderType: BuilderKind.Vegetation,
  outputType: ObjectKind.Tree,
  inputSchema: TreeBuilderInputSchema,
  build(rawInput, context) {
    const input = TreeBuilderInputSchema.parse(rawInput, 'tree.input');
    const displayName = `${kindToName[input.species]} Tree`;
    const tree = new WorldObject({
      id: stableId(context, 'tree'),
      objectType: ObjectKind.Tree,
      displayName,
      description: `${displayName} with ${input.branchDensity} branch tiers and a ${input.trunkThickness.toFixed(2)} unit trunk.`,
      builderId: 'tree.conifer.procedural',
      seed: input.seed,
      propertySchema: TreePropertiesSchema,
      properties: {
        displayName,
        description: `${displayName} generated from reusable tree parameters.`,
        species: input.species,
        height: input.height,
        trunkThickness: input.trunkThickness,
        canopyDensity: input.canopyDensity,
        branchDensity: input.branchDensity,
        branchSpread: input.branchSpread,
        foliageColor: input.foliageColor,
        barkColor: input.barkColor,
      },
    });

    const bark = new THREE.MeshStandardMaterial({ color: input.barkColor, roughness: 0.96 });
    const foliage = new THREE.MeshStandardMaterial({
      color: input.foliageColor,
      roughness: 0.92,
      flatShading: true,
    });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(input.trunkThickness * 0.42, input.trunkThickness, input.height, 7),
      bark,
    );
    trunk.position.y = input.height / 2;
    trunk.name = 'tree:trunk';
    trunk.castShadow = true;
    tree.add(trunk);

    const tierCount = Math.round(input.branchDensity);
    for (let tier = 0; tier < tierCount; tier++) {
      const progress = tier / Math.max(1, tierCount - 1);
      const radius = input.height * input.branchSpread * (1 - progress * 0.76) * input.canopyDensity;
      const tierHeight = input.height * (0.28 + (1 - progress) * 0.1);
      const crownStart = input.species === 'birch' ? 0.46 : 0.24;
      const y = input.height * crownStart + progress * input.height * 0.55;
      const geometry =
        input.species === 'birch'
          ? new THREE.SphereGeometry(radius, 8, 6)
          : new THREE.ConeGeometry(radius, tierHeight, input.species === 'pine' ? 7 : 8);
      const branch = new THREE.Mesh(geometry, foliage.clone());
      branch.position.y = input.species === 'birch' ? y : y + tierHeight * 0.42;
      branch.scale.set(1, input.species === 'birch' ? 1.25 : 1, 1);
      branch.rotation.y = tier * 0.41;
      branch.name = `tree:branch:${tier}`;
      branch.castShadow = true;
      tree.add(branch);
    }

    tree.addAnchor({
      id: `${tree.metadata.id}:canopy`,
      name: 'Canopy volume',
      type: 'forest',
      description: 'Approximate crown volume used by foliage and overhead clearance queries.',
      position: [0, input.height * 0.72, 0],
      shape: {
        kind: 'box',
        size: [
          input.height * input.branchSpread * 2,
          input.height * 0.55,
          input.height * input.branchSpread * 2,
        ],
      },
      visible: false,
      tags: ['canopy', 'clearance'],
    });
    context.logger.debug(
      {
        species: input.species,
        height: input.height,
        trunkThickness: input.trunkThickness,
        generatedBranchTiers: tierCount,
        canopySize: [
          input.height * input.branchSpread * 2,
          input.height * 0.55,
          input.height * input.branchSpread * 2,
        ],
        canopyAnchorVisible: false,
      },
      'Tree trunk, canopy tiers, and clearance anchor created',
    );
    return tree;
  },
});
