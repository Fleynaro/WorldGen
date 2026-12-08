import * as THREE from 'three';
import { type BuildContext, stableId } from '../../core/builders/build-context';
import { BaseObjectPropertiesSchema, type ObjectKind } from '../../core/schema/common';
import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';

/** Schema-backed numeric setting shared by the independent space builders. */
export function setting(
  label: string,
  description: string,
  minimum: number,
  maximum: number,
  step: number,
  initial: number,
) {
  return schema.optional(label, description, schema.number({ description, minimum, maximum, step }), initial);
}

export function spaceObject(
  context: BuildContext,
  seed: number,
  builderId: string,
  objectType: ObjectKind,
  displayName: string,
  description: string,
  extent: number,
): WorldObject {
  const propertySchema = BaseObjectPropertiesSchema.extend(
    {
      extent: schema.field(
        'Extent',
        'Nominal diameter or length in scene units.',
        schema.number({ description: 'Nominal extent.' }),
      ),
    },
    'Inspectable space object properties.',
  );
  return new WorldObject({
    id: stableId(context, builderId),
    seed,
    builderId,
    objectType,
    displayName,
    description,
    propertySchema,
    properties: { displayName, description, extent },
  });
}

/** A point anchor is in object-local coordinates, not baked into a scene composition. */
export function pointAnchor(
  owner: WorldObject,
  key: string,
  name: string,
  description: string,
  position: [number, number, number],
  tags: string[],
): void {
  owner.addAnchor({
    id: owner.metadata.id + ':' + key,
    name,
    description,
    type: AnchorKind.SpaceReference,
    position,
    shape: { kind: 'point' },
    visible: false,
    tags,
  });
}

export function box(
  parent: THREE.Object3D,
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

export function texture(data: Uint8Array, width: number, height: number, color = true): THREE.DataTexture {
  const result = new THREE.DataTexture(data, width, height);
  if (color) result.colorSpace = THREE.SRGBColorSpace;
  result.wrapS = THREE.RepeatWrapping;
  result.wrapT = THREE.ClampToEdgeWrapping;
  result.minFilter = THREE.LinearMipmapLinearFilter;
  result.magFilter = THREE.LinearFilter;
  result.generateMipmaps = true;
  result.needsUpdate = true;
  return result;
}

function hash(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Continuous seeded noise in 3D avoids longitude seams and polar stretching in planetary maps. */
export function noise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const fade = (t: number) => t * t * (3 - 2 * t);
  const u = fade(x - ix),
    v = fade(y - iy),
    w = fade(z - iz);
  const mix = THREE.MathUtils.lerp;
  const plane = (dz: number) =>
    mix(
      mix(hash(ix, iy, iz + dz, seed), hash(ix + 1, iy, iz + dz, seed), u),
      mix(hash(ix, iy + 1, iz + dz, seed), hash(ix + 1, iy + 1, iz + dz, seed), u),
      v,
    );
  return mix(plane(0), plane(1), w);
}

export function fbm(x: number, y: number, z: number, seed: number, octaves = 5): number {
  let sum = 0,
    weight = 0,
    amplitude = 1;
  for (let octave = 0; octave < octaves; octave++) {
    sum += amplitude * noise(x, y, z, seed + octave * 7919);
    weight += amplitude;
    x = x * 2.07 + 11.2;
    y = y * 2.07 - 7.9;
    z = z * 2.07 + 3.5;
    amplitude *= 0.5;
  }
  return sum / weight;
}

/** Three.js sphere UV convention, including the DataTexture bottom-to-top row order. */
export function sphereDirection(u: number, v: number, target: THREE.Vector3): THREE.Vector3 {
  const phi = u * Math.PI * 2;
  const theta = (1 - v) * Math.PI;
  return target.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
}

export function instancedBoxes(
  parent: THREE.Object3D,
  name: string,
  transforms: THREE.Matrix4[],
  material: THREE.Material,
  colors?: THREE.Color[],
): void {
  if (!transforms.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, transforms.length);
  mesh.name = name;
  transforms.forEach((transform, index) => {
    mesh.setMatrixAt(index, transform);
    if (colors?.[index]) mesh.setColorAt(index, colors[index]!);
  });
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  parent.add(mesh);
}
