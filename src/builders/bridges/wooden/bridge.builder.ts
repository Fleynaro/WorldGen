import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { BridgeBuilderInputSchema, BridgePropertiesSchema, type BridgeBuilderInput } from './bridge.schema';

export const bridgeBuilder = defineBuilder<BridgeBuilderInput, WorldObject>({
  id: 'bridge.wooden',
  name: 'Wooden footbridge',
  description:
    'Builds a selectable wooden footbridge with a bank-to-bank deck, side rails, and a walkable surface anchor.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.Bridge,
  inputSchema: BridgeBuilderInputSchema,
  build(rawInput, context) {
    const input = BridgeBuilderInputSchema.parse(rawInput, 'bridge.input');
    const displayName = 'Wooden Footbridge';
    const bridge = new WorldObject({
      id: stableId(context, 'wooden-bridge'),
      objectType: ObjectKind.Bridge,
      displayName,
      description: `${input.length.toFixed(1)} unit footbridge with a ${input.width.toFixed(1)} unit walking deck.`,
      builderId: 'bridge.wooden',
      seed: input.seed,
      propertySchema: BridgePropertiesSchema,
      properties: {
        displayName,
        description: 'Wooden crossing deck with raised safety rails and a walkable anchor.',
        length: input.length,
        width: input.width,
        railHeight: input.railHeight,
        woodColor: input.woodColor,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.86 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#543a28', roughness: 0.92 });
    const halfLength = input.length / 2;
    const boardStep = Math.max(0.22, input.width * 0.12 + input.boardSpacing);
    const boardCount = Math.max(3, Math.floor(input.length / boardStep));
    const deckProfile = (z: number): number => {
      const t = Math.min(1, Math.abs(z) / Math.max(halfLength, 0.001));
      const bankHeight = z < 0 ? input.startBankHeight : input.endBankHeight;
      return THREE.MathUtils.lerp(input.centerHeight, bankHeight, t);
    };

    for (let index = 0; index <= boardCount; index++) {
      const z = -halfLength + (index / boardCount) * input.length;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(input.width, input.deckThickness, boardStep - input.boardSpacing * 0.45),
        index % 5 === 0 ? darkWood : wood,
      );
      plank.position.set(0, deckProfile(z) - input.deckThickness / 2, z);
      plank.name = `bridge:deck-board:${index + 1}`;
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }

    const sideOffset = input.width * 0.46;
    const postCount = Math.max(2, Math.ceil(input.length / 2.4));
    for (const side of [-1, 1]) {
      for (let index = 0; index <= postCount; index++) {
        const z = -halfLength + (index / postCount) * input.length;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, input.railHeight, 0.16), darkWood);
        post.position.set(side * sideOffset, deckProfile(z) + input.railHeight / 2, z);
        post.name = `bridge:rail-post:${side}:${index + 1}`;
        post.castShadow = true;
        bridge.add(post);
      }
      if (input.railHeight > 0) {
        const railSegments = Math.max(1, Math.ceil(input.length / 2));
        for (let index = 0; index < railSegments; index++) {
          const fromZ = -halfLength + (index / railSegments) * input.length;
          const toZ = -halfLength + ((index + 1) / railSegments) * input.length;
          const middleZ = (fromZ + toZ) / 2;
          const slope = (deckProfile(toZ) - deckProfile(fromZ)) / (toZ - fromZ);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, toZ - fromZ + 0.06), darkWood);
          rail.position.set(side * sideOffset, deckProfile(middleZ) + input.railHeight, middleZ);
          rail.rotation.x = -Math.atan(slope);
          rail.name = `bridge:handrail:${side}:${index + 1}`;
          rail.castShadow = true;
          bridge.add(rail);
        }
      }
    }

    bridge.addAnchor({
      id: `${bridge.metadata.id}:deck`,
      name: 'Bridge deck',
      type: AnchorKind.PlacementSurface,
      description: 'Walkable wooden deck surface across the river channel.',
      position: [0, input.centerHeight, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-sideOffset, deckProfile(-halfLength) - input.deckThickness, -halfLength],
          [sideOffset, deckProfile(-halfLength) - input.deckThickness, -halfLength],
          [sideOffset, deckProfile(halfLength) - input.deckThickness, halfLength],
          [-sideOffset, deckProfile(halfLength) - input.deckThickness, halfLength],
        ],
      },
      visible: false,
      tags: ['bridge', 'walkable', 'placement-surface'],
    });
    context.logger.info(
      {
        length: input.length,
        width: input.width,
        centerHeight: input.centerHeight,
        startBankHeight: input.startBankHeight,
        endBankHeight: input.endBankHeight,
        boardCount: boardCount + 1,
        railHeight: input.railHeight,
      },
      'Wooden footbridge geometry generated',
    );
    return bridge;
  },
});
