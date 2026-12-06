import * as THREE from 'three';
import { schema } from '../schema/schema';

export const AnchorKind = {
  Terrain: 'terrain',
  Mountain: 'mountain',
  Clearing: 'clearing',
  River: 'river',
  Trail: 'trail',
  Forest: 'forest',
  Meadow: 'meadow',
  BuildingSite: 'building-site',
  InteriorFloor: 'interior-floor',
  PlacementSurface: 'placement-surface',
  Door: 'door',
  Window: 'window',
  Wall: 'wall',
  Portal: 'portal',
} as const;
export type AnchorKind = (typeof AnchorKind)[keyof typeof AnchorKind];
export const AnchorKindValues = [
  'terrain',
  'mountain',
  'clearing',
  'river',
  'trail',
  'forest',
  'meadow',
  'building-site',
  'interior-floor',
  'placement-surface',
  'door',
  'window',
  'wall',
  'portal',
] as const;
export const AnchorKindSchema = schema.enum(AnchorKindValues, 'Known spatial anchor types.');

export type AnchorShape =
  | { readonly kind: 'point' }
  | { readonly kind: 'box'; readonly size: readonly [number, number, number] }
  | { readonly kind: 'polygon'; readonly vertices: readonly (readonly [number, number, number])[] }
  | {
      readonly kind: 'surface';
      readonly vertices: readonly (readonly [number, number, number])[];
      readonly visibleMeshId?: string;
    };

export type ObjectAnchor = {
  readonly id: string;
  readonly name: string;
  readonly type: AnchorKind;
  readonly description: string;
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly shape: AnchorShape;
  readonly visible: boolean;
  readonly tags: readonly string[];
};

const coordinateSchema = schema.number({ description: 'A coordinate in local world units.' });
const point3Schema = schema.tuple(
  [coordinateSchema, coordinateSchema, coordinateSchema],
  'Three-dimensional local coordinates.',
);
const AnchorPointShapeSchema = schema.object(
  {
    kind: schema.field(
      'Shape',
      'The point anchor representation.',
      schema.enum(['point'] as const, 'A single point.'),
    ),
  },
  'A point anchor shape.',
);
const AnchorBoxShapeSchema = schema.object(
  {
    kind: schema.field(
      'Shape',
      'The axis-aligned box anchor representation.',
      schema.enum(['box'] as const, 'An axis-aligned 3D box.'),
    ),
    size: schema.field('Size', 'Box width, height, and depth.', point3Schema),
  },
  'A box-volume anchor shape.',
);
const AnchorPolygonShapeSchema = schema.object(
  {
    kind: schema.field(
      'Shape',
      'The polygon anchor representation.',
      schema.enum(['polygon'] as const, 'A 3D polygon.'),
    ),
    vertices: schema.field(
      'Vertices',
      'Ordered polygon vertices in local coordinates.',
      schema.array(point3Schema, 'Polygon vertex coordinates.'),
    ),
  },
  'A polygon anchor shape.',
);
const AnchorSurfaceShapeSchema = schema.object(
  {
    kind: schema.field(
      'Shape',
      'The surface anchor representation.',
      schema.enum(['surface'] as const, 'A 2D placement surface.'),
    ),
    vertices: schema.field(
      'Vertices',
      'Ordered surface vertices in local coordinates.',
      schema.array(point3Schema, 'Surface vertex coordinates.'),
    ),
    visibleMeshId: schema.optional(
      'Visible mesh reference',
      'Optional mesh identifier that represents the same placement surface.',
      schema.string('A visible geometry identifier.'),
    ),
  },
  'A surface anchor shape with an optional visible-mesh reference.',
);
export const AnchorShapeSchema = schema.union(
  [AnchorPointShapeSchema, AnchorBoxShapeSchema, AnchorPolygonShapeSchema, AnchorSurfaceShapeSchema],
  'Point, volume, polygon, or visible-surface anchor geometry.',
);
export const ObjectAnchorSchema = schema.object(
  {
    id: schema.field(
      'Anchor ID',
      'Stable identifier for this anchor.',
      schema.string('A stable anchor identifier.'),
    ),
    name: schema.field('Name', 'Human-readable anchor name.', schema.string('The anchor name.')),
    type: schema.field('Type', 'Spatial anchor category.', AnchorKindSchema),
    description: schema.field(
      'Description',
      'English description of the spatial meaning and intended use.',
      schema.string('The anchor description.'),
    ),
    position: schema.field(
      'Position',
      'Anchor origin in the parent object local coordinate frame.',
      point3Schema,
    ),
    rotation: schema.optional('Rotation', 'Optional local Euler rotation in radians.', point3Schema),
    shape: schema.field('Geometry', 'Point, volume, polygon, or surface representation.', AnchorShapeSchema),
    visible: schema.field(
      'Visible surface',
      'Whether the anchor corresponds to a visible model surface in normal scene view.',
      schema.boolean('Whether this anchor references visible geometry.'),
    ),
    tags: schema.field(
      'Tags',
      'Searchable anchor labels.',
      schema.array(schema.string('An anchor search tag.'), 'Searchable anchor tags.'),
    ),
  },
  'Runtime schema for documented spatial anchors.',
);

export type AnchorDebugColor = '#f4c95d' | '#4fd1c5' | '#f28c78' | '#c0a0f5' | '#8ddb84';

export function anchorMesh(anchor: ObjectAnchor, color: AnchorDebugColor): THREE.Object3D {
  const material = new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  let mesh: THREE.Object3D;
  if (anchor.shape.kind === 'point') {
    mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshBasicMaterial({ color, wireframe: true, depthTest: false }),
    );
  } else if (anchor.shape.kind === 'box') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(...anchor.shape.size), material);
  } else {
    const positions = anchor.shape.vertices.flatMap((point) => [...point]);
    const indices: number[] = [];
    for (let i = 1; i < anchor.shape.vertices.length - 1; i++) indices.push(0, i, i + 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh = new THREE.Mesh(geometry, material);
  }
  mesh.name = `anchor-debug:${anchor.id}`;
  mesh.position.set(...anchor.position);
  if (anchor.rotation) mesh.rotation.set(...anchor.rotation);
  mesh.renderOrder = 900;
  mesh.userData.anchorId = anchor.id;
  mesh.userData.isAnchorDebug = true;
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 512;
  labelCanvas.height = 96;
  const context = labelCanvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    context.font = '600 42px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 9;
    context.strokeStyle = 'rgba(20, 28, 23, 0.84)';
    context.strokeText(anchor.name, 256, 48, 480);
    context.fillStyle = color;
    context.fillText(anchor.name, 256, 48, 480);
  }
  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  const labelMaterial = new THREE.SpriteMaterial({
    map: labelTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const label = new THREE.Sprite(labelMaterial);
  label.name = `anchor-label:${anchor.id}`;
  label.position.set(0, anchor.shape.kind === 'box' ? anchor.shape.size[1] * 0.5 + 1.1 : 1.1, 0);
  label.scale.set(7, 1.32, 1);
  label.renderOrder = 901;
  label.userData.isAnchorDebug = true;
  mesh.add(label);
  return mesh;
}
