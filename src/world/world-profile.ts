import { schema } from '../core/schema/schema';

export const WorldProfileSchema = schema.enum(
  ['open-meadow', 'woodland-retreat', 'small-town', 'city'] as const,
  'Starting world-generation profile selected in the editor.',
);

export type WorldProfile = import('../core/schema/schema').Infer<typeof WorldProfileSchema>;

export const worldProfileLabels: Record<WorldProfile, string> = {
  'open-meadow': 'Open meadow',
  'woodland-retreat': 'Woodland retreat',
  'small-town': 'Small town',
  city: 'City',
};
