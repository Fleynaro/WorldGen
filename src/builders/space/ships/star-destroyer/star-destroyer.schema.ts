import { BaseBuilderMetadataSchema } from '../../../../core/schema/common';
import type { Infer } from '../../../../core/schema/schema';
import { setting } from '../../space-common';

export const StarDestroyerInputSchema = BaseBuilderMetadataSchema.extend(
  {
    length: setting('Hull length', 'Length of the Imperial wedge hull in scene units.', 20, 300, 5, 85),
    beamRatio: setting(
      'Beam ratio',
      'Maximum hull width relative to the overall length.',
      0.4,
      0.7,
      0.01,
      0.56,
    ),
    detail: setting(
      'Hull detail',
      'Density of armor panels, ribs and mechanical equipment.',
      0.1,
      1,
      0.05,
      0.9,
    ),
    engineGlow: setting('Engine glow', 'Brightness of the ion drive exhaust cores.', 0, 2, 0.1, 1.2),
  },
  'Imperial Star Destroyer hull and surface parameters.',
);
export type StarDestroyerInput = Infer<typeof StarDestroyerInputSchema>;
export const defaultStarDestroyerInput: StarDestroyerInput = {
  seed: 1987,
  length: 85,
  beamRatio: 0.56,
  detail: 0.9,
  engineGlow: 1.2,
};
