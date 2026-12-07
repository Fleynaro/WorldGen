import { schema } from '../../../core/schema/schema';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { WorldObject } from '../../../core/world/world-object';
import { CartInputSchema, defaultCartInput } from '../horse-drawn/cart.schema';

export const CartPlacementSettingsSchema = schema.object(
  {
    enabled: schema.field('Enabled', 'Place carts on dry trails.', schema.boolean('Enable carts.')),
    cartCount: schema.field(
      'Cart count',
      'Requested number of carts.',
      schema.number({ description: 'Cart count.', minimum: 0, maximum: 20, step: 1 }),
    ),
    minimumSpacing: schema.field(
      'Spacing',
      'Minimum distance between carts.',
      schema.number({ description: 'Cart spacing.', minimum: 8, maximum: 160, step: 1 }),
    ),
    maximumSlope: schema.field(
      'Maximum slope',
      'Maximum longitudinal rise over run.',
      schema.number({ description: 'Maximum slope.', minimum: 0.05, maximum: 0.5, step: 0.05 }),
    ),
    cartBuilderId: schema.field(
      'Cart builder',
      'Registered cart model builder.',
      schema.builderReference({
        description: 'Cart decoration builder.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Cart,
      }),
    ),
    cart: schema.field('Cart settings', 'Nested model parameters.', CartInputSchema),
  },
  'Configuration for placing carts along dry trail surfaces.',
);

export const CartPlacementInputSchema = schema.object(
  {
    trails: schema.field(
      'Trails',
      'Generated trail object containing dry surface anchors.',
      schema.instance(WorldObject, 'A generated trail object.'),
    ),
    seed: schema.field(
      'Seed',
      'Deterministic placement seed.',
      schema.number({ description: 'Placement seed.', step: 1 }),
    ),
    ...CartPlacementSettingsSchema.fields,
  },
  'Place carts on a generated trail network.',
);
export type CartPlacementInput = import('../../../core/schema/schema').Infer<typeof CartPlacementInputSchema>;
export type CartPlacementSettings = import('../../../core/schema/schema').Infer<
  typeof CartPlacementSettingsSchema
>;
export const defaultCartPlacementSettings: CartPlacementSettings = {
  enabled: true,
  cartCount: 3,
  minimumSpacing: 35,
  maximumSlope: 0.25,
  cartBuilderId: 'cart.horse-drawn',
  cart: defaultCartInput,
};
