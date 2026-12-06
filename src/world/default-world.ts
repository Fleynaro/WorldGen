import type { LandscapeComposerInput } from '../builders/landscape/landscape.builder';
import { defaultLandscapeInput } from '../builders/landscape/landscape.schema';
import { defaultForestSettings } from '../builders/forest/forest.schema';
import { defaultGrassSettings } from '../builders/grass/grass.schema';
import { defaultTrailSettings } from '../builders/trails/trail.schema';
import { defaultHousePlacementSettings } from '../builders/house-placement/house-placement.schema';

export function createDefaultWorldInput(
  seed: number,
  season: LandscapeComposerInput['season'] = 'summer',
): LandscapeComposerInput {
  return {
    ...defaultLandscapeInput,
    seed,
    season,
    composition: {
      trails: { builderId: 'trail.network', settings: defaultTrailSettings },
      houses: { builderId: 'placement.houses', settings: defaultHousePlacementSettings },
      forest: { builderId: 'forest.distribution', settings: defaultForestSettings },
      grass: { builderId: 'grass.biome-aware', settings: defaultGrassSettings },
    },
  };
}
