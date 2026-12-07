import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

export const TrailSettingsSchema = schema.object(
  {
    enabled: schema.field(
      'Enabled',
      'Generate footpaths before placing buildings and vegetation.',
      schema.boolean('Whether trails are generated.'),
    ),
    trailCount: schema.field(
      'Trail count',
      'Number of winding routes connecting clearings.',
      schema.number({ description: 'Number of generated trails.', minimum: 1, maximum: 12, step: 1 }),
    ),
    width: schema.field(
      'Path width',
      'Width of each walkable trail in world units.',
      schema.number({ description: 'Trail width.', minimum: 1, maximum: 9, step: 0.25 }),
    ),
    segments: schema.field(
      'Route detail',
      'Number of segments used to shape each route.',
      schema.number({ description: 'Trail path sample count.', minimum: 8, maximum: 64, step: 4 }),
    ),
    material: schema.field(
      'Trail material',
      'Surface treatment used along the trail.',
      schema.enum(['packed-earth', 'stone', 'woodland'] as const, 'Surface treatment used along the trail.'),
    ),
    bridgeBuilderId: schema.field(
      'Bridge builder',
      'Registered bridge builder used when a generated trail crosses a river.',
      schema.builderReference({
        description: 'A builder that creates a bridge object.',
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.Bridge,
      }),
    ),
  },
  'Configuration for the trail builder. Trails are created before vegetation and building placement.',
);

export const TrailBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Existing landscape object that receives the trail geometry and anchors.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used when routing trails.',
      schema.number({ description: 'Trail routing seed.', step: 1 }),
    ),
    ...TrailSettingsSchema.fields,
  },
  'Input for building trails on an existing landscape.',
);

export type TrailSettings = import('../../core/schema/schema').Infer<typeof TrailSettingsSchema>;
export type TrailBuilderInput = import('../../core/schema/schema').Infer<typeof TrailBuilderInputSchema>;

export const defaultTrailSettings: TrailSettings = {
  enabled: true,
  trailCount: 4,
  width: 4.8,
  segments: 36,
  material: 'packed-earth',
  bridgeBuilderId: 'bridge.wooden',
};
