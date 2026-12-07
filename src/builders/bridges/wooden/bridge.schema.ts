import { BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { schema } from '../../../core/schema/schema';

export const BridgeBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed used for deterministic bridge details.',
      schema.number({ description: 'Bridge generation seed.', step: 1 }),
    ),
    length: schema.field(
      'Length',
      'Length of the bridge deck along the crossing.',
      schema.number({ description: 'Overall deck length.', minimum: 2, maximum: 1300, step: 0.5 }),
    ),
    width: schema.field(
      'Width',
      'Width of the walking surface.',
      schema.number({ description: 'Deck width.', minimum: 1.5, maximum: 14, step: 0.25 }),
    ),
    centerHeight: schema.field(
      'Center height',
      'Deck elevation over the middle of the water.',
      schema.number({ description: 'Deck center world elevation.' }),
    ),
    startBankHeight: schema.field(
      'Start bank height',
      'Deck elevation where the bridge meets the first river bank.',
      schema.number({ description: 'Deck start world elevation.' }),
    ),
    endBankHeight: schema.field(
      'End bank height',
      'Deck elevation where the bridge meets the opposite river bank.',
      schema.number({ description: 'Deck end world elevation.' }),
    ),
    deckThickness: schema.field(
      'Deck thickness',
      'Thickness of each wooden deck board.',
      schema.number({ description: 'Deck board thickness.', minimum: 0.08, maximum: 0.8, step: 0.02 }),
    ),
    railHeight: schema.field(
      'Rail height',
      'Height of the side rails above the deck.',
      schema.number({ description: 'Side rail height.', minimum: 0, maximum: 2, step: 0.05 }),
    ),
    boardSpacing: schema.field(
      'Board spacing',
      'Gap between adjacent walking boards.',
      schema.number({ description: 'Board gap.', minimum: 0.04, maximum: 0.8, step: 0.02 }),
    ),
    woodColor: schema.field(
      'Wood color',
      'Main color used for bridge boards and rails.',
      schema.string('Hexadecimal bridge wood color.'),
    ),
  },
  'Parameters for a reusable wooden footbridge builder.',
);

export type BridgeBuilderInput = import('../../../core/schema/schema').Infer<typeof BridgeBuilderInputSchema>;

export const BridgePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    length: schema.field('Length', 'Overall bridge length.', schema.number({ description: 'Deck length.' })),
    width: schema.field('Width', 'Walkable deck width.', schema.number({ description: 'Deck width.' })),
    railHeight: schema.field(
      'Rail height',
      'Side rail height above the deck.',
      schema.number({ description: 'Rail height.' }),
    ),
    woodColor: schema.field('Wood color', 'Main bridge finish.', schema.string('Hexadecimal bridge color.')),
  },
  'Inspectable bridge dimensions and finish.',
);

export const defaultBridgeInput: BridgeBuilderInput = {
  seed: 1,
  length: 12,
  width: 5.5,
  centerHeight: 2,
  startBankHeight: 1,
  endBankHeight: 1,
  deckThickness: 0.24,
  railHeight: 0.8,
  boardSpacing: 0.12,
  woodColor: '#8b603b',
};
