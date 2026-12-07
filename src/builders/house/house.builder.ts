import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject, type ObjectMethodSchema } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import {
  HouseBuilderInputSchema,
  HousePropertiesSchema,
  type HouseBuilderInput,
  defaultHouseInput,
} from './house.schema';
import {
  defaultInteriorLayout,
  type InteriorLayoutSettings,
} from '../interior-layout/interior-layout.schema';

const doorArguments = schema.object(
  {
    opening: schema.field(
      'Opening amount',
      'Normalized door position where 0 is closed and 1 is fully open.',
      schema.number({ description: 'Door opening amount.', minimum: 0, maximum: 1, step: 0.01 }),
    ),
  },
  'Arguments for setting the animated front door opening amount.',
);
const doorResultSchema = schema.number({
  description: 'The normalized opening after the door has been updated.',
  minimum: 0,
  maximum: 1,
  step: 0.01,
});
const doorMethod: ObjectMethodSchema = {
  id: 'house.setDoorOpening',
  name: 'Set door opening',
  description: 'Animates the front door from fully closed to fully open.',
  arguments: doorArguments,
  resultDescription: 'The current normalized opening amount.',
  resultSchema: doorResultSchema,
  control: { kind: 'normalized-number', field: 'opening' },
};

function addBox(
  parent: THREE.Object3D,
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export const houseBuilder = defineBuilder<HouseBuilderInput, WorldObject>({
  id: 'house.cabin',
  name: 'Timber cabin',
  description:
    'Builds a standalone house with detailed structural anchors, portal, windows, floor, and an interactive door method.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.House,
  inputSchema: HouseBuilderInputSchema,
  build(rawInput, context) {
    const input = HouseBuilderInputSchema.parse(rawInput, 'house.input');
    const displayName = 'Timber Cabin';
    const house = new WorldObject({
      id: stableId(context, 'house'),
      objectType: ObjectKind.House,
      displayName,
      description: `A ${input.width.toFixed(1)} by ${input.depth.toFixed(1)} timber cabin with ${input.windowCount * 2} windows and an interactive front door.`,
      builderId: 'house.cabin',
      seed: input.seed,
      propertySchema: HousePropertiesSchema,
      properties: {
        displayName,
        description: 'Standalone timber house with a parameterized door and interior placement surface.',
        width: input.width,
        depth: input.depth,
        foundationDepth: input.foundationDepth ?? 0.17,
        wallHeight: input.wallHeight,
        doorOpen: 0,
        windowCount: input.windowCount,
        wallColor: input.wallColor,
        roofColor: input.roofColor,
      },
    });
    const wall = new THREE.MeshStandardMaterial({ color: input.wallColor, roughness: 0.88 });
    const floorMaterial = new THREE.MeshStandardMaterial({ color: input.floorColor, roughness: 0.92 });
    const roof = new THREE.MeshStandardMaterial({
      color: input.roofColor,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
    const trim = new THREE.MeshStandardMaterial({ color: '#e0d0b0', roughness: 0.78 });
    const darkTrim = new THREE.MeshStandardMaterial({ color: '#574b3d', roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({
      color: '#efca84',
      emissive: '#a97135',
      emissiveIntensity: 0.27,
      roughness: 0.28,
    });
    const width = input.width;
    const depth = input.depth;
    const wallY = input.wallHeight / 2 + 0.38;
    const halfW = width / 2;
    const halfD = depth / 2;
    const doorWidth = Math.min(input.doorWidth, width * 0.22);
    const doorHeight = Math.min(input.doorHeight, input.wallHeight * 0.86);
    // Extend only the foundation downward; keep the interior floor and doorway level.
    const foundationDepth = input.foundationDepth ?? 0.17;
    const foundationTop = 0.38;
    addBox(
      house,
      'house:foundation',
      [width + 0.5, foundationTop + foundationDepth, depth + 0.5],
      [0, (foundationTop - foundationDepth) / 2, 0],
      darkTrim,
    );
    addBox(
      house,
      'house:floor',
      [width - input.wallThickness * 2, 0.18, depth - input.wallThickness * 2],
      [0, 0.32, 0],
      floorMaterial,
    );
    // The front wall is split around the door, making the opening a real architectural void.
    const sideWidth = (width - doorWidth) / 2;
    addBox(
      house,
      'house:wall:front-left',
      [sideWidth, input.wallHeight, input.wallThickness],
      [-(doorWidth / 2 + sideWidth / 2), wallY, halfD],
      wall,
    );
    addBox(
      house,
      'house:wall:front-right',
      [sideWidth, input.wallHeight, input.wallThickness],
      [doorWidth / 2 + sideWidth / 2, wallY, halfD],
      wall,
    );
    addBox(
      house,
      'house:wall:front-header',
      [doorWidth, input.wallHeight - doorHeight, input.wallThickness],
      [0, 0.38 + doorHeight + (input.wallHeight - doorHeight) / 2, halfD],
      wall,
    );
    addBox(
      house,
      'house:wall:back',
      [width, input.wallHeight, input.wallThickness],
      [0, wallY, -halfD],
      wall,
    );
    addBox(
      house,
      'house:wall:left',
      [input.wallThickness, input.wallHeight, depth],
      [-halfW, wallY, 0],
      wall,
    );
    addBox(
      house,
      'house:wall:right',
      [input.wallThickness, input.wallHeight, depth],
      [halfW, wallY, 0],
      wall,
    );

    for (const side of [-1, 1]) {
      const eavesY = 0.38 + input.wallHeight;
      const ridgeY = eavesY + input.roofRise;
      const outerX = halfW + input.roofOverhang;
      const outerZ = halfD + input.roofOverhang;
      const outer = side < 0 ? -outerX : outerX;
      const positions =
        side < 0
          ? [outer, eavesY, -outerZ, 0, ridgeY, -outerZ, 0, ridgeY, outerZ, outer, eavesY, outerZ]
          : [0, ridgeY, -outerZ, outer, eavesY, -outerZ, outer, eavesY, outerZ, 0, ridgeY, outerZ];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex([0, 1, 2, 0, 2, 3]);
      geometry.computeVertexNormals();
      const roofPanel = new THREE.Mesh(geometry, roof);
      roofPanel.name = `house:roof:${side}`;
      roofPanel.castShadow = true;
      roofPanel.receiveShadow = true;
      house.add(roofPanel);
    }
    // Gable panels close the triangular end gaps beneath the sloped roof.
    for (const side of [-1, 1]) {
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-halfW, 0);
      gableShape.lineTo(halfW, 0);
      gableShape.lineTo(0, input.roofRise);
      gableShape.closePath();
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), wall);
      gable.position.set(0, 0.38 + input.wallHeight, side * (halfD - input.wallThickness * 0.45));
      if (side < 0) gable.rotation.y = Math.PI;
      gable.name = `house:gable:${side}`;
      gable.castShadow = true;
      house.add(gable);
    }

    // The door hinge is a named pivot so method definitions remain reusable after deep copy.
    const hinge = new THREE.Group();
    hinge.name = 'house:door-hinge';
    hinge.position.set(-doorWidth / 2, 0.38 + doorHeight / 2, halfD + input.wallThickness * 0.57);
    house.add(hinge);
    addBox(hinge, 'house:door', [doorWidth, doorHeight, 0.13], [doorWidth / 2, 0, 0], darkTrim);
    const doorInset = addBox(
      hinge,
      'house:door-inset',
      [doorWidth * 0.68, doorHeight * 0.72, 0.035],
      [doorWidth / 2, 0, 0.08],
      wall,
    );
    doorInset.castShadow = false;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#d3b26d', metalness: 0.55, roughness: 0.28 }),
    );
    knob.position.set(doorWidth * 0.82, 0, 0.13);
    hinge.add(knob);
    house.addMethod({
      schema: doorMethod,
      run(owner, args) {
        const { opening } = args as { opening: number };
        const pivot = owner.getObjectByName('house:door-hinge');
        if (pivot) pivot.rotation.y = opening * Math.PI * 0.64;
        owner.setProperty('doorOpen', opening);
        return opening;
      },
    });

    for (let index = 0; index < input.windowCount; index++) {
      const z = -halfD + (depth * (index + 1)) / (input.windowCount + 1);
      for (const side of [-1, 1]) {
        const frame = addBox(
          house,
          `house:window-frame:${side}:${index}`,
          [input.wallThickness * 1.1, input.windowHeight + 0.35, input.windowWidth + 0.35],
          [side * (halfW + input.wallThickness * 0.53), input.wallHeight * 0.57, z],
          trim,
        );
        const pane = addBox(
          house,
          `house:window-glass:${side}:${index}`,
          [input.wallThickness * 0.45, input.windowHeight, input.windowWidth],
          [side * (halfW + input.wallThickness * 1.03), input.wallHeight * 0.57, z],
          glass,
        );
        frame.castShadow = true;
        pane.castShadow = false;
        house.addAnchor({
          id: `${house.metadata.id}:window:${side}:${index}`,
          name: `Window ${side < 0 ? 'west' : 'east'} ${index + 1}`,
          type: AnchorKind.Window,
          description: 'Glazed wall opening with a framed visible surface.',
          position: [side * (halfW + input.wallThickness * 0.58), input.wallHeight * 0.57, z],
          shape: {
            kind: 'box',
            size: [input.wallThickness * 1.8, input.windowHeight + 0.4, input.windowWidth + 0.4],
          },
          visible: true,
          tags: ['window', 'glass', 'wall-opening'],
        });
      }
    }
    const chimney = addBox(
      house,
      'house:chimney',
      [0.85, input.roofRise + 0.8, 0.9],
      [-halfW * 0.55, input.wallHeight + input.roofRise * 0.55, -depth * 0.2],
      new THREE.MeshStandardMaterial({ color: '#8c6454', roughness: 0.98 }),
    );
    chimney.castShadow = true;

    const floorY = 0.42;
    house.addAnchor({
      id: `${house.metadata.id}:interior-floor`,
      name: 'Interior floor',
      type: AnchorKind.InteriorFloor,
      description: 'Walkable interior polygon used by the furniture placement builder.',
      position: [0, floorY, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-halfW + input.wallThickness, 0, -halfD + input.wallThickness],
          [halfW - input.wallThickness, 0, -halfD + input.wallThickness],
          [halfW - input.wallThickness, 0, halfD - input.wallThickness],
          [-halfW + input.wallThickness, 0, halfD - input.wallThickness],
        ],
        visibleMeshId: 'house:floor',
      },
      visible: true,
      tags: ['inside', 'walkable', 'furniture-placement'],
    });
    house.addAnchor({
      id: `${house.metadata.id}:interior-volume`,
      name: 'Interior volume',
      type: AnchorKind.InteriorFloor,
      description: 'Invisible volume describing the space enclosed by the house walls.',
      position: [0, input.wallHeight / 2 + 0.4, 0],
      shape: {
        kind: 'box',
        size: [width - input.wallThickness * 2, input.wallHeight - 0.2, depth - input.wallThickness * 2],
      },
      visible: false,
      tags: ['inside', 'volume', 'placement'],
    });
    house.addAnchor({
      id: `${house.metadata.id}:front-portal`,
      name: 'Front doorway portal',
      type: AnchorKind.Portal,
      description: 'Invisible doorway aperture reserved for navigation and room-to-world connectivity.',
      position: [0, 0.38 + doorHeight / 2, halfD],
      shape: { kind: 'box', size: [doorWidth + 0.18, doorHeight + 0.1, input.wallThickness * 2] },
      visible: false,
      tags: ['portal', 'doorway', 'navigation'],
    });
    house.addAnchor({
      id: `${house.metadata.id}:door-surface`,
      name: 'Front door',
      type: AnchorKind.Door,
      description: 'Animated hinged door surface and swing clearance.',
      position: [-doorWidth / 2, 0.38 + doorHeight / 2, halfD + input.wallThickness],
      shape: { kind: 'box', size: [doorWidth, doorHeight, input.wallThickness * 0.6] },
      visible: true,
      tags: ['door', 'animated', 'interaction'],
    });
    for (const [name, x] of [
      ['West wall', -halfW],
      ['East wall', halfW],
    ] as const) {
      house.addAnchor({
        id: `${house.metadata.id}:wall:${name}`,
        name,
        type: AnchorKind.Wall,
        description: 'Structural wall surface with window openings.',
        position: [x, wallY, 0],
        shape: { kind: 'box', size: [input.wallThickness * 2, input.wallHeight, depth] },
        visible: false,
        tags: ['wall', 'structure', 'window-bearing'],
      });
    }
    house.addAnchor({
      id: `${house.metadata.id}:placement-surface`,
      name: 'Interior placement area',
      type: AnchorKind.PlacementSurface,
      description: 'General floor surface reserved for reusable object-placement builders.',
      position: [0, floorY + 0.02, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-halfW + 1, 0, -halfD + 1],
          [halfW - 1, 0, -halfD + 1],
          [halfW - 1, 0, halfD - 1],
          [-halfW + 1, 0, halfD - 1],
        ],
      },
      visible: false,
      tags: ['placement', 'surface', 'interior'],
    });

    const selectedLayout: InteriorLayoutSettings = input.interiorLayout ?? defaultInteriorLayout;
    const registry = context.registry;
    const requestedFurnitureCount =
      selectedLayout.tableCount +
      selectedLayout.chairCount +
      selectedLayout.bedCount +
      selectedLayout.cabinetCount;
    if (requestedFurnitureCount > 0 && registry) {
      const layoutBuilder = registry.resolve({
        id: selectedLayout.builderId,
        builderType: BuilderKind.Placement,
        outputType: ObjectKind.FurnitureLayout,
      });
      const layout = layoutBuilder.build(
        { ...selectedLayout, house, seed: input.seed },
        context.child('interior-layout'),
      );
      context.logger.info(
        {
          layoutBuilderId: layoutBuilder.id,
          requestedFurnitureCount,
          generatedLayoutId: layout.metadata.id,
          generatedFurnitureObjects: layout.children.length,
        },
        'House interior layout builder completed',
      );
    } else if (requestedFurnitureCount > 0) {
      context.logger.warn(
        { requestedFurnitureCount, layoutBuilderId: selectedLayout.builderId },
        'Interior furniture was requested but the build context has no builder registry',
      );
    }
    context.logger.info(
      {
        dimensions: { width, depth, wallHeight: input.wallHeight },
        roof: { rise: input.roofRise, overhang: input.roofOverhang, panelCount: 2 },
        door: { width: doorWidth, height: doorHeight, methodId: doorMethod.id },
        generatedWindowCount: input.windowCount * 2,
        anchorNames: house.anchors.map((anchor) => anchor.name),
        requestedFurnitureCount,
      },
      'House structure, door method, windows, and placement anchors created',
    );
    return house;
  },
});

export { defaultHouseInput };
