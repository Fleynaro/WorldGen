import * as THREE from 'three';
import type { ObjectSchema, FieldMap, AnySchema } from '../schema/schema';
import type { ObjectKind } from '../schema/common';
import { ObjectAnchorSchema, type ObjectAnchor } from './anchor';

export type ObjectMethodSchema = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly arguments: ObjectSchema<FieldMap>;
  readonly resultDescription: string;
  readonly resultSchema?: AnySchema;
  readonly control?: { readonly kind: 'normalized-number'; readonly field: string };
};

export type MethodImplementation = (owner: WorldObject, input: unknown) => unknown;
export type BoundObjectMethod = { readonly schema: ObjectMethodSchema; readonly run: MethodImplementation };

export type WorldObjectMetadata = {
  readonly id: string;
  readonly objectType: ObjectKind;
  readonly displayName: string;
  readonly description: string;
  builderId: string;
  readonly seed: number;
};

export type WorldObjectInit = WorldObjectMetadata & {
  readonly propertySchema: ObjectSchema<FieldMap>;
  readonly properties: Record<string, unknown>;
};

export class WorldObject extends THREE.Group {
  readonly metadata: WorldObjectMetadata;
  readonly propertySchema: ObjectSchema<FieldMap>;
  readonly properties: Record<string, unknown>;
  readonly anchors: ObjectAnchor[] = [];
  readonly methods = new Map<string, BoundObjectMethod>();

  constructor(init: WorldObjectInit) {
    super();
    this.name = init.displayName;
    this.metadata = {
      id: init.id,
      objectType: init.objectType,
      displayName: init.displayName,
      description: init.description,
      builderId: init.builderId,
      seed: init.seed,
    };
    this.propertySchema = init.propertySchema;
    this.properties = init.propertySchema.parse(init.properties, 'object.properties') as Record<
      string,
      unknown
    >;
    this.userData.worldObjectId = init.id;
    this.userData.objectType = init.objectType;
    this.userData.isWorldObject = true;
  }

  addAnchor(anchor: ObjectAnchor): this {
    const parsed = ObjectAnchorSchema.parse(anchor, 'object.anchor') as ObjectAnchor;
    const existing = this.anchors.findIndex((entry) => entry.id === parsed.id);
    if (existing >= 0) this.anchors[existing] = parsed;
    else this.anchors.push(parsed);
    return this;
  }

  addMethod(method: BoundObjectMethod): this {
    this.methods.set(method.schema.id, method);
    return this;
  }

  invokeMethod(methodId: string, input: unknown): unknown {
    const method = this.methods.get(methodId);
    if (!method)
      throw new RangeError(`Object ${this.metadata.displayName} does not expose method "${methodId}".`);
    const parsed = method.schema.arguments.parse(input, `${methodId}.arguments`);
    const result = method.run(this, parsed);
    return method.schema.resultSchema?.parse(result, `${methodId}.result`) ?? result;
  }

  getAnchor(type: ObjectAnchor['type']): ObjectAnchor[] {
    return this.anchors.filter((anchor) => anchor.type === type);
  }

  setProperty(key: string, value: unknown): void {
    const parsed = this.propertySchema.parse({ ...this.properties, [key]: value }, 'object.properties');
    Object.assign(this.properties, parsed);
  }

  deepCopy(idSuffix = 'copy'): WorldObject {
    const copiedName = `${this.metadata.displayName} Copy`;
    const copied = new WorldObject({
      ...this.metadata,
      id: `${this.metadata.id}-${idSuffix}`,
      displayName: copiedName,
      propertySchema: this.propertySchema,
      properties: { ...structuredClone(this.properties), displayName: copiedName },
    });
    copied.anchors.push(
      ...this.anchors.map((anchor) => ({
        ...structuredClone(anchor),
        id: `${copied.metadata.id}:${anchor.id.split(':').at(-1) ?? anchor.id}`,
      })),
    );
    copied.position.copy(this.position);
    copied.quaternion.copy(this.quaternion);
    copied.scale.copy(this.scale);
    copied.visible = this.visible;
    copied.userData = structuredClone(this.userData);
    copied.userData.worldObjectId = copied.metadata.id;
    for (const method of this.methods.values()) copied.addMethod(method);
    this.children.forEach((child) => copied.add(cloneSubtree(child, idSuffix)));
    return copied;
  }
}

function cloneSubtree(source: THREE.Object3D, idSuffix: string): THREE.Object3D {
  if (source instanceof WorldObject) return source.deepCopy(idSuffix);
  const clone = source.clone(false);
  if (source instanceof THREE.Mesh && clone instanceof THREE.Mesh) {
    clone.geometry = source.geometry.clone();
    clone.material = Array.isArray(source.material)
      ? source.material.map(cloneMaterial)
      : cloneMaterial(source.material);
  }
  clone.userData = structuredClone(source.userData);
  source.children.forEach((child) => clone.add(cloneSubtree(child, idSuffix)));
  return clone;
}

function cloneMaterial(source: THREE.Material): THREE.Material {
  const clone = source.clone();
  const cloneRecord = clone as unknown as Record<string, unknown>;
  Object.entries(source).forEach(([key, value]) => {
    if (value instanceof THREE.Texture) {
      const texture = value.clone();
      texture.needsUpdate = true;
      cloneRecord[key] = texture;
    }
  });
  return clone;
}
