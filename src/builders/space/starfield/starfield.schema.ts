import { BaseBuilderMetadataSchema } from '../../../core/schema/common';
import type { Infer } from '../../../core/schema/schema';
import { setting } from '../space-common';

export const StarfieldInputSchema = BaseBuilderMetadataSchema.extend(
  {
    density: setting(
      'Star density',
      'Relative density of distant stars and bright stellar clusters.',
      0.05,
      1,
      0.05,
      0.75,
    ),
    nebulaIntensity: setting(
      'Nebula intensity',
      'Brightness of subtle interstellar dust and colored gas.',
      0,
      1,
      0.05,
      0.35,
    ),
  },
  'Seeded deep-space backdrop settings.',
);
export type StarfieldInput = Infer<typeof StarfieldInputSchema>;
export const defaultStarfieldInput: StarfieldInput = { seed: 1987, density: 0.75, nebulaIntensity: 0.35 };
