import type { LandscapeComposerInput } from '../builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../builders/landscape/landscape.schema';
import { defaultCaveSettings } from '../builders/caves/cave.schema';
import { defaultForestSettings } from '../builders/forest/forest.schema';
import { defaultGrassSettings } from '../builders/grass/grass.schema';
import { defaultCartPlacementSettings } from '../builders/carts/placement/cart-placement.schema';
import { defaultBoatPlacementSettings } from '../builders/boats/placement/boat-placement.schema';
import { defaultTrailSettings } from '../builders/trails/trail.schema';
import { defaultHousePlacementSettings } from '../builders/house-placement/house-placement.schema';
import { defaultCitySettings } from '../builders/city/city.schema';
import type { LandscapeProfile } from './world-profile';

export function createDefaultWorldInput(
  seed: number,
  season: LandscapeComposerInput['season'] = 'summer',
  profile: LandscapeProfile = 'woodland-retreat',
): LandscapeComposerInput {
  const cityProfile = profile === 'small-town' || profile === 'city';
  const citySettings =
    profile === 'small-town'
      ? {
          ...defaultCitySettings,
          footprint: 240,
          buildingDensity: 0.64,
          roadComplexity: 2,
          urbanScale: 'town' as const,
        }
      : defaultCitySettings;
  return {
    ...defaultLandscapeInput,
    seed,
    season,
    profile,
    ...(profile === 'open-meadow' || cityProfile
      ? {
          mountainHeight: 4,
          mountainCount: 1,
          clearingCount: 2,
          riverCount: profile === 'city' ? 2 : profile === 'small-town' ? 1 : 0,
          hillAmplitude: profile === 'open-meadow' ? 1.2 : 0.8,
          detailAmplitude: 0.22,
        }
      : {}),
    composition: {
      ...(profile === 'woodland-retreat'
        ? {
            trails: { builderId: 'trail.network', settings: defaultTrailSettings },
            boats: { builderId: 'placement.river-boats', settings: defaultBoatPlacementSettings },
            carts: { builderId: 'placement.trail-carts', settings: defaultCartPlacementSettings },
            houses: { builderId: 'placement.houses', settings: defaultHousePlacementSettings },
            caves: { builderId: 'caves.network', settings: defaultCaveSettings },
            forest: { builderId: 'forest.distribution', settings: defaultForestSettings },
            grass: { builderId: 'grass.biome-aware', settings: defaultGrassSettings },
          }
        : {}),
      ...(profile === 'open-meadow'
        ? { grass: { builderId: 'grass.biome-aware', settings: defaultGrassSettings } }
        : {}),
      ...(cityProfile ? { city: { builderId: 'city.metropolis', settings: citySettings } } : {}),
    },
  };
}
