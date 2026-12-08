import { BaseBuilderMetadataSchema } from '../../../../core/schema/common';
import type { Infer } from '../../../../core/schema/schema';
import { setting } from '../../space-common';

export const EndorInputSchema = BaseBuilderMetadataSchema.extend(
  {
    radius: setting('Radius', 'Radius of the forest moon in scene units.', 20, 1200, 10, 260),
    forestCoverage: setting(
      'Forest coverage',
      'Fraction of lowland terrain covered by vegetation.',
      0.2,
      1,
      0.05,
      0.84,
    ),
    cloudCoverage: setting('Cloud coverage', 'Amount of layered atmospheric cloud cover.', 0, 1, 0.05, 0.46),
    atmosphere: setting('Atmosphere', 'Intensity of the blue atmospheric limb.', 0, 1, 0.05, 0.7),
  },
  'Procedural forest moon appearance.',
);
export type EndorInput = Infer<typeof EndorInputSchema>;
export const defaultEndorInput: EndorInput = {
  seed: 1987,
  radius: 260,
  forestCoverage: 0.84,
  cloudCoverage: 0.46,
  atmosphere: 0.7,
};
