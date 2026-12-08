import { BaseBuilderMetadataSchema } from '../../../../core/schema/common';
import type { Infer } from '../../../../core/schema/schema';
import { setting } from '../../space-common';

export const DeathStarInputSchema = BaseBuilderMetadataSchema.extend(
  {
    radius: setting('Radius', 'Outer radius of the orbital battle station.', 15, 500, 5, 110),
    dishAngle: setting(
      'Dish aperture',
      'Angular radius of the recessed superlaser dish in radians.',
      0.18,
      0.38,
      0.01,
      0.29,
    ),
    trenchWidth: setting(
      'Trench width',
      'Equatorial trench half-width as a fraction of the station radius.',
      0.015,
      0.075,
      0.005,
      0.035,
    ),
    detail: setting(
      'Surface detail',
      'Density of raised hull plating and mechanical surface details.',
      0.1,
      1,
      0.05,
      0.85,
    ),
    lights: setting(
      'Window lights',
      'Relative number of illuminated ports on the station.',
      0,
      1,
      0.05,
      0.65,
    ),
  },
  'Procedural Death Star battle station parameters.',
);
export type DeathStarInput = Infer<typeof DeathStarInputSchema>;
export const defaultDeathStarInput: DeathStarInput = {
  seed: 1987,
  radius: 110,
  dishAngle: 0.29,
  trenchWidth: 0.035,
  detail: 0.85,
  lights: 0.65,
};
