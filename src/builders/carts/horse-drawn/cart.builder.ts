import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { CartInputSchema, CartPropertiesSchema, cartFootprint, type CartInput } from './cart.schema';

export const horseCartBuilder = defineBuilder<CartInput, WorldObject>({
  id: 'cart.horse-drawn',
  name: 'Horse-drawn cart',
  description:
    'A wooden two-wheel cart drawn by a low-poly horse, with spoked wheels, harness and optional cargo.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Cart,
  inputSchema: CartInputSchema,
  build(rawInput, context) {
    const input = CartInputSchema.parse(rawInput, 'cart.input');
    const footprint = cartFootprint(input.scale);
    const cart = new WorldObject({
      id: stableId(context, 'horse-cart'),
      objectType: ObjectKind.Cart,
      displayName: 'Horse-drawn Cart',
      description: 'A harnessed horse and wooden cart with spoked wheels.',
      builderId: 'cart.horse-drawn',
      seed: input.seed,
      propertySchema: CartPropertiesSchema,
      properties: {
        displayName: 'Horse-drawn Cart',
        description: 'Horse, cart and optional cargo.',
        ...footprint,
        loaded: input.loaded,
      },
    });
    const model = new THREE.Group();
    model.scale.setScalar(input.scale);
    cart.add(model);
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.94 });
    const iron = new THREE.MeshStandardMaterial({ color: '#353332', roughness: 0.7, metalness: 0.35 });
    const coat = new THREE.MeshStandardMaterial({ color: input.horseColor, roughness: 1, flatShading: true });
    const mane = new THREE.MeshStandardMaterial({ color: '#38271d', roughness: 1 });
    const leather = new THREE.MeshStandardMaterial({ color: '#4d3525', roughness: 0.95 });
    const eye = new THREE.MeshStandardMaterial({ color: '#161412' });
    function mesh(
      name: string,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) {
      const part = new THREE.Mesh(geometry, material);
      part.name = name;
      part.position.set(x, y, z);
      part.castShadow = true;
      part.receiveShadow = true;
      model.add(part);
      return part;
    }
    function box(
      name: string,
      size: [number, number, number],
      at: [number, number, number],
      material = wood,
    ) {
      return mesh(name, new THREE.BoxGeometry(...size), material, ...at);
    }
    function oval(
      name: string,
      size: [number, number, number],
      at: [number, number, number],
      material = coat,
    ) {
      const part = mesh(name, new THREE.SphereGeometry(1, 10, 8), material, ...at);
      part.scale.set(...size);
      return part;
    }
    function beam(
      name: string,
      from: THREE.Vector3,
      to: THREE.Vector3,
      radius: number,
      material: THREE.Material,
    ) {
      const delta = to.clone().sub(from);
      const midpoint = from.clone().add(to).multiplyScalar(0.5);
      const part = mesh(
        name,
        new THREE.CylinderGeometry(radius * 0.85, radius, delta.length(), 8),
        material,
        midpoint.x,
        midpoint.y,
        midpoint.z,
      );
      part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      return part;
    }

    // The cart bed and axle occupy the rear half; the horse faces local +Z.
    const axleZ = -1.62;
    const wheelRadius = 0.69;
    box('cart:bed', [1.48, 0.16, 2.35], [0, 0.94, axleZ]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        box('cart:side-board', [0.09, 0.17, 2.35], [side * 0.74, 1.1 + i * 0.19, axleZ]);
      for (const z of [-2.73, -0.51]) box('cart:corner-post', [0.11, 0.68, 0.11], [side * 0.74, 1.22, z]);
      const x = side * 0.9;
      const rim = mesh(
        'cart:wheel-rim',
        new THREE.TorusGeometry(wheelRadius - 0.045, 0.045, 8, 24),
        iron,
        x,
        wheelRadius,
        axleZ,
      );
      rim.rotation.y = Math.PI / 2;
      const hub = mesh(
        'cart:wheel-hub',
        new THREE.CylinderGeometry(0.13, 0.13, 0.2, 12),
        wood,
        x,
        wheelRadius,
        axleZ,
      );
      hub.rotation.z = Math.PI / 2;
      for (let spoke = 0; spoke < 12; spoke++) {
        const angle = (spoke / 12) * Math.PI * 2;
        beam(
          'cart:wheel-spoke',
          new THREE.Vector3(x, wheelRadius, axleZ),
          new THREE.Vector3(x, wheelRadius + Math.cos(angle) * 0.61, axleZ + Math.sin(angle) * 0.61),
          0.035,
          wood,
        );
      }
      beam(
        'cart:shaft',
        new THREE.Vector3(side * 0.62, 0.83, -0.5),
        new THREE.Vector3(side * 0.42, 1.12, 1.74),
        0.065,
        wood,
      );
    }
    beam(
      'cart:axle',
      new THREE.Vector3(-0.9, wheelRadius, axleZ),
      new THREE.Vector3(0.9, wheelRadius, axleZ),
      0.09,
      iron,
    );
    for (const z of [-2.78, -0.47]) box('cart:end-board', [1.47, 0.52, 0.09], [0, 1.24, z]);
    box('cart:driver-seat', [1.45, 0.12, 0.37], [0, 1.53, -0.72]);
    if (input.loaded) {
      for (let i = 0; i < 3; i++) {
        const x = i === 2 ? 0 : (i - 0.5) * 0.61;
        const z = i === 2 ? -2.25 : -1.58;
        box('cart:cargo-crate', [0.53, 0.48, 0.55], [x, 1.26, z]);
        for (const side of [-1, 1])
          box('cart:crate-brace', [0.06, 0.5, 0.57], [x + side * 0.2, 1.26, z], leather);
      }
    }

    // Overlapping faceted volumes form the anatomy, with jointed legs and distinct hooves.
    oval('horse:barrel', [0.37, 0.43, 0.91], [0, 1.22, 1.12]);
    oval('horse:chest', [0.34, 0.49, 0.42], [0, 1.21, 1.77]);
    oval('horse:hindquarters', [0.38, 0.45, 0.43], [0, 1.25, 0.48]);
    const neck = oval('horse:neck', [0.24, 0.61, 0.28], [0, 1.73, 1.98]);
    neck.rotation.x = 0.56;
    const head = oval('horse:head', [0.22, 0.26, 0.43], [0, 2.06, 2.49]);
    head.rotation.x = 0.37;
    oval('horse:muzzle', [0.21, 0.18, 0.24], [0, 1.86, 2.78], mane);
    for (const side of [-1, 1]) {
      const ear = oval('horse:ear', [0.065, 0.19, 0.085], [side * 0.13, 2.39, 2.3]);
      ear.rotation.z = -side * 0.18;
      oval('horse:eye', [0.035, 0.045, 0.045], [side * 0.205, 2.13, 2.53], eye);
      for (const z of [0.53, 1.74]) {
        const x = side * 0.24;
        const kneeZ = z + (z < 1 ? -0.11 : 0.06);
        beam(
          'horse:upper-leg',
          new THREE.Vector3(x, 1.18, z),
          new THREE.Vector3(x, 0.55, kneeZ),
          0.115,
          coat,
        );
        beam(
          'horse:lower-leg',
          new THREE.Vector3(x, 0.55, kneeZ),
          new THREE.Vector3(x, 0.13, z),
          0.065,
          coat,
        );
        box('horse:hoof', [0.17, 0.14, 0.22], [x, 0.07, z], mane);
      }
      beam(
        'horse:harness-trace',
        new THREE.Vector3(side * 0.42, 1.12, 1.74),
        new THREE.Vector3(side * 0.3, 1.31, 0.65),
        0.035,
        leather,
      );
    }
    const collar = mesh('horse:collar', new THREE.TorusGeometry(0.33, 0.065, 8, 20), leather, 0, 1.57, 1.86);
    collar.scale.y = 1.4;
    const crest = oval('horse:mane', [0.12, 0.51, 0.22], [0, 1.92, 1.83], mane);
    crest.rotation.x = 0.55;
    beam('horse:tail', new THREE.Vector3(0, 1.48, 0.28), new THREE.Vector3(0, 0.69, -0.09), 0.105, mane);

    cart.addAnchor({
      id: `${cart.metadata.id}:ground-contact`,
      name: 'Ground contact',
      type: AnchorKind.PlacementSurface,
      description: 'Local ground datum between the wheel and hoof contacts.',
      position: [0, 0, 0],
      shape: { kind: 'point' },
      visible: false,
      tags: ['ground', 'placement'],
    });
    const scale = input.scale;
    cart.addAnchor({
      id: `${cart.metadata.id}:cargo-bed`,
      name: 'Cargo bed',
      type: AnchorKind.PlacementSurface,
      description: 'Interior cargo floor of the wooden cart.',
      position: [0, 1.02 * scale, axleZ * scale],
      shape: {
        kind: 'surface',
        vertices: [
          [-0.65 * scale, 0, -1.1 * scale],
          [0.65 * scale, 0, -1.1 * scale],
          [0.65 * scale, 0, 1.1 * scale],
          [-0.65 * scale, 0, 1.1 * scale],
        ],
      },
      visible: true,
      tags: ['cargo', 'placement-surface'],
    });
    return cart;
  },
});
