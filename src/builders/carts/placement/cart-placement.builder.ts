import * as THREE from 'three';
import { BuilderKind, ObjectKind, BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { createBuildContext, stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { schema } from '../../../core/schema/schema';
import { cartFootprint } from '../horse-drawn/cart.schema';
import { CartPlacementInputSchema, type CartPlacementInput } from './cart-placement.schema';

const properties = BaseObjectPropertiesSchema.extend(
  {
    cartCount: schema.field(
      'Cart count',
      'Number of placed carts.',
      schema.number({ description: 'Placed count.' }),
    ),
  },
  'Inspectable cart fleet properties.',
);

export const cartPlacementBuilder = defineBuilder<CartPlacementInput, WorldObject>({
  id: 'placement.trail-carts',
  name: 'Trail cart placement',
  description: 'Places registered carts along dry, sufficiently wide, gently sloping trail surfaces.',
  builderType: BuilderKind.Placement,
  outputType: ObjectKind.CartFleet,
  inputSchema: CartPlacementInputSchema,
  build(rawInput, context) {
    const input = CartPlacementInputSchema.parse(rawInput, 'cart-placement.input');
    const fleet = new WorldObject({
      id: stableId(context, 'cart-fleet'),
      objectType: ObjectKind.CartFleet,
      displayName: 'Trail Carts',
      description: 'Horse-drawn carts distributed along dry trails.',
      builderId: 'placement.trail-carts',
      seed: input.seed,
      propertySchema: properties,
      properties: {
        displayName: 'Trail Carts',
        description: 'Carts placed on trail surfaces.',
        cartCount: 0,
      },
    });
    const builder = context.registry?.resolve({ id: input.cartBuilderId, outputType: ObjectKind.Cart });
    if (!builder) throw new Error('Cart placement requires a registered cart builder.');
    const random = createBuildContext(input.seed, context.namespace).random;
    const footprint = cartFootprint(input.cart.scale);
    const candidates: { point: THREE.Vector3; direction: THREE.Vector3; slope: number; anchorId: string }[] =
      [];
    for (const anchor of input.trails.getAnchor(AnchorKind.Trail)) {
      if (anchor.shape.kind !== 'surface' || !anchor.tags.includes('dry') || !anchor.shape.centerline)
        continue;
      const width = anchor.shape.width ?? 0;
      if (width < footprint.width + 0.3) continue;
      const points = anchor.shape.centerline.map(
        ([x, y, z]) =>
          new THREE.Vector3(x + anchor.position[0], y + anchor.position[1], z + anchor.position[2]),
      );
      const distances = [0];
      for (let i = 1; i < points.length; i++)
        distances.push(
          distances[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z),
        );
      const length = distances.at(-1) ?? 0;
      const margin = footprint.length / 2 + 0.7;
      function atDistance(distance: number): THREE.Vector3 {
        const i = distances.findIndex((value) => value >= distance);
        if (i <= 0) return points[0]!.clone();
        return points[i - 1]!.clone().lerp(
          points[i]!,
          (distance - distances[i - 1]!) / Math.max(0.00001, distances[i]! - distances[i - 1]!),
        );
      }
      // Reserve the whole footprint on one dry run; reject sharp bends and steep approaches.
      for (let distance = margin; distance <= length - margin; distance += 2) {
        const point = atDistance(distance);
        const rear = atDistance(distance - footprint.length / 2);
        const front = atDistance(distance + footprint.length / 2);
        const direction = front.clone().sub(rear);
        const horizontal = Math.hypot(direction.x, direction.z);
        if (horizontal < footprint.length * 0.93) continue;
        const slope = direction.y / horizontal;
        if (Math.abs(slope) > input.maximumSlope) continue;
        const dx = direction.x / horizontal;
        const dz = direction.z / horizontal;
        let fits = true;
        for (const offset of [
          -footprint.length / 2,
          -footprint.length / 4,
          0,
          footprint.length / 4,
          footprint.length / 2,
        ]) {
          const sample = atDistance(distance + offset);
          const lateral = Math.abs((sample.x - point.x) * dz - (sample.z - point.z) * dx);
          if (
            lateral + footprint.width / 2 + 0.12 > width / 2 ||
            Math.abs(sample.y - (point.y + slope * offset)) > 0.24
          )
            fits = false;
        }
        if (fits) candidates.push({ point, direction, slope, anchorId: anchor.id });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = random.integer(0, i);
      [candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!];
    }
    const placed: THREE.Vector3[] = [];
    for (const site of candidates) {
      if (placed.length >= input.cartCount) break;
      if (
        placed.some(
          (p) =>
            Math.hypot(p.x - site.point.x, p.z - site.point.z) <
            Math.max(input.minimumSpacing, footprint.length),
        )
      )
        continue;
      const cart = builder.build(
        { ...input.cart, seed: input.seed + placed.length },
        context.child(`cart-${placed.length + 1}`),
      );
      // Local +Z follows the trail; pitch follows the sampled grade rather than tilting arbitrarily.
      cart.position.copy(site.point);
      cart.position.y += 0.035;
      cart.rotation.set(-Math.atan(site.slope), Math.atan2(site.direction.x, site.direction.z), 0, 'YXZ');
      fleet.add(cart);
      placed.push(site.point);
      fleet.addAnchor({
        id: `${fleet.metadata.id}:cart-site-${placed.length}`,
        name: `Cart site ${placed.length}`,
        type: AnchorKind.Trail,
        description: 'Selected dry trail centerline position.',
        position: [site.point.x, site.point.y, site.point.z],
        shape: { kind: 'point' },
        visible: false,
        tags: ['trail', 'cart', 'placement'],
      });
      context.logger.debug(
        { anchorId: site.anchorId, slope: site.slope },
        'Cart placed on dry trail surface',
      );
    }
    fleet.setProperty('cartCount', placed.length);
    input.trails.add(fleet);
    context.logger.info(
      { requested: input.cartCount, placed: placed.length, candidates: candidates.length },
      'Trail cart placement completed',
    );
    return fleet;
  },
});
