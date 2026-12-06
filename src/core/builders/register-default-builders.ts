import { BuilderRegistry } from './builder-registry';
import { landscapeBuilder, landscapeComposerBuilder } from '../../builders/landscape/landscape.builder';
import { trailBuilder } from '../../builders/trails/trail.builder';
import { forestBuilder } from '../../builders/forest/forest.builder';
import { grassBuilder } from '../../builders/grass/grass.builder';
import { treeBuilder } from '../../builders/trees/conifer/tree.builder';
import { houseBuilder } from '../../builders/house/house.builder';
import { housePlacementBuilder } from '../../builders/house-placement/house-placement.builder';
import { tableBuilder } from '../../builders/table/table.builder';
import { interiorLayoutBuilder } from '../../builders/interior-layout/interior-layout.builder';
import { skyBuilder } from '../../builders/sky/sky.builder';
import { cloudsBuilder } from '../../builders/clouds/clouds.builder';
import { rowboatBuilder } from '../../builders/boats/rowboat/rowboat.builder';
import { boatPlacementBuilder } from '../../builders/boats/placement/boat-placement.builder';
import { chairBuilder } from '../../builders/furniture/chair/chair.builder';
import { bedBuilder } from '../../builders/furniture/bed/bed.builder';
import { cabinetBuilder } from '../../builders/furniture/cabinet/cabinet.builder';

export function createDefaultBuilderRegistry(): BuilderRegistry {
  const registry = new BuilderRegistry();
  registry.register(landscapeBuilder);
  registry.register(landscapeComposerBuilder);
  registry.register(trailBuilder);
  registry.register(treeBuilder);
  registry.register(forestBuilder);
  registry.register(grassBuilder);
  registry.register(houseBuilder);
  registry.register(tableBuilder);
  registry.register(interiorLayoutBuilder);
  registry.register(housePlacementBuilder);
  registry.register(skyBuilder);
  registry.register(cloudsBuilder);
  registry.register(rowboatBuilder);
  registry.register(boatPlacementBuilder);
  registry.register(chairBuilder);
  registry.register(bedBuilder);
  registry.register(cabinetBuilder);
  return registry;
}
