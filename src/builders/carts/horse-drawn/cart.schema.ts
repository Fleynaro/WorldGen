import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const CartInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Deterministic cart details.',
      schema.number({ description: 'Cart seed.', step: 1 }),
    ),
    scale: schema.field(
      'Scale',
      'Uniform scale of the horse and cart.',
      schema.number({ description: 'Model scale.', minimum: 0.6, maximum: 1.5, step: 0.05 }),
    ),
    woodColor: schema.field(
      'Wood color',
      'Color of the cart boards.',
      schema.string('Hexadecimal wood color.'),
    ),
    horseColor: schema.field(
      'Horse color',
      'Color of the horse coat.',
      schema.string('Hexadecimal coat color.'),
    ),
    loaded: schema.field(
      'Cargo',
      'Add a stack of wooden crates to the cart.',
      schema.boolean('Whether cargo is present.'),
    ),
  },
  'Standalone horse-drawn cart with a harness, spoked wheels and optional cargo.',
);
export type CartInput = import('../../../core/schema/schema').Infer<typeof CartInputSchema>;

export const defaultCartInput: CartInput = {
  seed: 1,
  scale: 1,
  woodColor: '#8b6037',
  horseColor: '#80502e',
  loaded: true,
};

export const CartPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    length: schema.field(
      'Length',
      'Overall horse and cart length.',
      schema.number({ description: 'Length in world units.' }),
    ),
    width: schema.field(
      'Width',
      'Overall width including wheels.',
      schema.number({ description: 'Width in world units.' }),
    ),
    loaded: schema.field('Cargo', 'Whether the cart carries crates.', schema.boolean('Cargo state.')),
  },
  'Inspectable cart properties.',
);

// Nominal footprint is centered on the placement origin and aligned to local +Z.
export function cartFootprint(scale: number): { length: number; width: number } {
  return { length: 6.4 * scale, width: 1.95 * scale };
}
