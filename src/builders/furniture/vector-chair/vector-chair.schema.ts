import { BaseBuilderMetadataSchema, BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { schema, type Infer } from '../../../core/schema/schema';

// The insertion order is the versioned vector ABI. Append new coordinates, never reorder them.
const features = {
  seatWidth: ['Seat width', 'Narrow dining seat to wide lounge seat.', 0.38],
  seatDepth: ['Seat depth', 'Shallow seat to deep lounge seat.', 0.38],
  seatHeight: ['Seat height', 'Low lounge chair to tall bar chair.', 0.36],
  seatThickness: ['Seat thickness', 'Thin shell to thick structural seat.', 0.23],
  seatRoundness: ['Seat roundness', 'Square edges to generously rounded edges.', 0.48],
  seatTaper: ['Seat taper', 'Rear-narrowing seat to wide rear seat.', 0.45],
  seatDish: ['Seat dish', 'Flat seat to sculpted concave seating surface.', 0.15],
  backPresence: ['Back presence', 'Stool below 0.2; full back above 0.2.', 0.95],
  backHeight: ['Back height', 'Low lumbar support to tall throne back.', 0.48],
  backWidth: ['Back width', 'Narrow back to broad shoulders.', 0.52],
  backThickness: ['Back thickness', 'Thin shell to thick padded back.', 0.27],
  backLean: ['Back lean', 'Upright to deeply reclined.', 0.18],
  backWrap: ['Back wrap', 'Flat back to enveloping curved back.', 0.22],
  backCrown: ['Back crown', 'Straight top to arched crown.', 0.35],
  backTaper: ['Back taper', 'Narrow top to broad top.', 0.55],
  backTopology: ['Back topology', 'Panel, horizontal slats, vertical spindles, or upholstered shell.', 0.08],
  slatDensity: ['Slat density', 'Few broad slats to many narrow slats.', 0.4],
  baseTopology: ['Base topology', 'Four legs, sled, cantilever, pedestal, caster star, or plinth.', 0.04],
  legThickness: ['Leg thickness', 'Slender supports to massive supports.', 0.28],
  legTaper: ['Leg taper', 'Straight to tapered feet.', 0.45],
  legSplay: ['Leg splay', 'Vertical legs to outward flared legs.', 0.27],
  legCurve: ['Leg curve', 'Straight to bowed supports.', 0.24],
  legRoundness: ['Leg roundness', 'Square section to circular section.', 0.65],
  legTurning: ['Leg turning', 'Plain supports to turned ornamental profiles.', 0.18],
  braceStrength: ['Brace strength', 'No stretchers to substantial bracing.', 0.35],
  footDetail: ['Foot detail', 'Plain feet to prominent protective or decorative shoes.', 0.2],
  armPresence: ['Arm presence', 'No arms to substantial arms; enabled above 0.25.', 0.1],
  armHeight: ['Arm height', 'Low to high armrests.', 0.45],
  armWidth: ['Arm width', 'Thin rails to broad armrests.', 0.4],
  armCurve: ['Arm curve', 'Straight to swept armrests.', 0.25],
  armPadding: ['Arm padding', 'Bare arms to upholstered arms.', 0.25],
  seatPadding: ['Seat padding', 'Bare seat to deep upholstered cushion.', 0.45],
  backPadding: ['Back padding', 'Bare back to deep upholstered cushion.', 0.25],
  tufting: ['Tufting', 'Plain upholstery to dense button tuft detailing.', 0.12],
  piping: ['Piping', 'No upholstery piping to prominent contrasting seams.', 0.25],
  ornamentation: ['Ornamentation', 'Minimal frame to elaborate relief and trim.', 0.25],
  ornamentScale: ['Ornament scale', 'Fine relief to bold ornament.', 0.45],
  trimAmount: ['Trim amount', 'Plain edges to extensive accent rails.', 0.28],
  hardware: ['Hardware', 'Concealed joinery to exposed fasteners.', 0.15],
  illumination: ['Illumination', 'No lighting to bright emissive accent strips.', 0],
  wear: ['Wear', 'Pristine finish to weathered mottling and roughness.', 0.12],
  handmade: ['Handmade variation', 'Machined precision to subtly irregular construction.', 0.15],
  frameHue: ['Frame hue', 'Cyclic hue from red through the color wheel.', 0.075],
  frameSaturation: ['Frame saturation', 'Neutral to vivid frame finish.', 0.55],
  frameLightness: ['Frame lightness', 'Dark to pale frame finish.', 0.37],
  frameMetalness: ['Frame metalness', 'Dielectric wood or plastic to metallic finish.', 0.05],
  frameRoughness: ['Frame roughness', 'Polished to matte frame finish.', 0.58],
  frameCoat: ['Frame clearcoat', 'Uncoated to glossy protective lacquer.', 0.3],
  woodGrain: ['Wood grain', 'Smooth frame to pronounced directional grain.', 0.65],
  grainScale: ['Grain scale', 'Broad to fine grain and surface texture.', 0.48],
  cushionHue: ['Upholstery hue', 'Cyclic upholstery hue.', 0.075],
  cushionSaturation: ['Upholstery saturation', 'Neutral to vivid upholstery.', 0.38],
  cushionLightness: ['Upholstery lightness', 'Dark to pale upholstery.', 0.51],
  cushionRoughness: ['Upholstery roughness', 'Smooth leather-like to matte textile.', 0.79],
  cushionSheen: ['Upholstery sheen', 'No sheen to velvet-like grazing highlights.', 0.45],
  fabricWeave: ['Fabric weave', 'Smooth leather-like to visible woven texture.', 0.55],
  accentHue: ['Accent hue', 'Cyclic hue for trim, hardware and illumination.', 0.11],
  accentSaturation: ['Accent saturation', 'Neutral to vivid accents.', 0.6],
  accentLightness: ['Accent lightness', 'Dark to bright accents.', 0.52],
  accentMetalness: ['Accent metalness', 'Dielectric to metallic decorative parts.', 0.75],
  accentRoughness: ['Accent roughness', 'Polished to matte accents.', 0.38],
} as const;

export type ChairFeature = keyof typeof features;
export const CHAIR_VECTOR_VERSION = 1;
export const CHAIR_VECTOR_KEYS = Object.freeze(Object.keys(features) as ChairFeature[]);

function normalizedField(label: string, description: string) {
  return schema.field(label, description, schema.number({ description, minimum: 0, maximum: 1, step: 0.01 }));
}

export const ChairProfileSchema = schema.object(
  Object.fromEntries(CHAIR_VECTOR_KEYS.map((key) => {
    const [label, description] = features[key];
    return [key, normalizedField(label, description)];
  })) as Record<ChairFeature, ReturnType<typeof normalizedField>>,
  'Version 1 normalized chair feature vector, exposed as named coordinates for editing.',
);

export type ChairProfile = Infer<typeof ChairProfileSchema>;
export const defaultChairProfile: ChairProfile = ChairProfileSchema.parse(
  Object.fromEntries(CHAIR_VECTOR_KEYS.map((key) => [key, features[key][2]])),
);

export function chairProfileFromVector(vector: ArrayLike<number>): ChairProfile {
  if (vector.length !== CHAIR_VECTOR_KEYS.length)
    throw new RangeError('Unexpected chair vector length for version 1.');
  return ChairProfileSchema.parse(Object.fromEntries(CHAIR_VECTOR_KEYS.map((key, index) => [key, vector[index]])));
}

export function chairProfileToVector(profile: ChairProfile): Float32Array {
  const parsed = ChairProfileSchema.parse(profile);
  return Float32Array.from(CHAIR_VECTOR_KEYS.map((key) => parsed[key]));
}

// Presets are only example coordinates, not separate geometry implementations.
export const chairProfileExamples = {
  rustic: { ...defaultChairProfile, seatPadding: 0, backPadding: 0, backTopology: 0.35, legRoundness: 0.08, legThickness: 0.55, woodGrain: 0.95, wear: 0.72, handmade: 0.75, ornamentation: 0, trimAmount: 0, frameCoat: 0 },
  throne: { ...defaultChairProfile, seatWidth: 0.65, backHeight: 0.95, backWidth: 0.76, backCrown: 0.94, legTurning: 0.92, legCurve: 0.55, armPresence: 0.95, armPadding: 0.7, seatPadding: 0.85, backPadding: 0.8, tufting: 0.86, ornamentation: 0.95, trimAmount: 0.95, piping: 0.8, cushionHue: 0.98, cushionSaturation: 0.8, cushionLightness: 0.28, accentLightness: 0.64 },
  futuristic: { ...defaultChairProfile, baseTopology: 0.6, backTopology: 0.95, backWrap: 0.85, backLean: 0.65, seatRoundness: 0.9, seatDish: 0.72, seatThickness: 0.1, frameHue: 0.58, frameSaturation: 0.1, frameLightness: 0.28, frameMetalness: 0.8, frameCoat: 0.85, woodGrain: 0, ornamentation: 0, trimAmount: 0.7, illumination: 0.9, accentHue: 0.51, accentSaturation: 0.9, cushionHue: 0.6, cushionLightness: 0.18, fabricWeave: 0.15 },
  office: { ...defaultChairProfile, baseTopology: 0.77, backTopology: 0.95, backHeight: 0.72, armPresence: 0.85, armPadding: 0.6, backWrap: 0.62, frameSaturation: 0.04, frameLightness: 0.19, frameMetalness: 0.35, woodGrain: 0, seatPadding: 0.75, backPadding: 0.65, cushionSaturation: 0.05, cushionLightness: 0.22, ornamentation: 0, trimAmount: 0 },
} satisfies Record<string, ChairProfile>;

export const VectorChairInputSchema = BaseBuilderMetadataSchema.extend({
  profile: schema.optional('Feature vector', 'Normalized chair-specific coordinates.', ChairProfileSchema, chairProfileExamples.throne),
}, 'Seed and normalized chair feature profile.');
export type VectorChairInput = Infer<typeof VectorChairInputSchema>;

export const VectorChairPropertiesSchema = BaseObjectPropertiesSchema.extend({
  profile: schema.field('Feature vector', 'Effective normalized coordinates.', ChairProfileSchema),
  vectorVersion: schema.field('Vector version', 'Coordinate layout version.', schema.number({ description: 'Version of the vector ABI.' })),
}, 'Inspectable vector chair properties.');

export const defaultVectorChairInput: VectorChairInput = { seed: 1, profile: chairProfileExamples.throne };
