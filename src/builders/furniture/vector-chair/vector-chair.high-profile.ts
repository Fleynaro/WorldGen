import {
  CHAIR_HIGH_KEYS, CHAIR_VECTOR_KEYS, ChairHighProfileSchema, ChairProfileSchema,
  defaultChairHighProfile, defaultChairProfile, type ChairFeature, type ChairHighFeature,
  type ChairHighProfile, type ChairProfile, type VectorChairInput,
} from './vector-chair.schema';

type Targets = Partial<Record<ChairFeature, number>>;

// Each axis contributes only to the features it semantically owns. Axes are not
// exclusive presets: royal + sci-fi, antique + luxury, and rustic + industrial mix.
const neutral: ChairProfile = {
  ...defaultChairProfile, seatPadding: 0.08, backPadding: 0, armPresence: 0,
  ornamentation: 0.02, trimAmount: 0.02, wear: 0.06, legTurning: 0.05, apron: 0.12,
  backTopology: 0.35, slatDensity: 0.3, frameCoat: 0.1,
};
const effects: Record<ChairHighFeature, Targets> = {
  sciFi: {
    seatOutline: 0.85, seatRoundness: 0.9, seatDish: 0.85, seatThickness: 0.28,
    backOutline: 0.95, backWrap: 0.85, backWing: 0.85, backSplit: 0.9, backLean: 0.45,
    backHeight: 0.75, backWidth: 0.8, armPresence: 0.9, armEnclosure: 0.75, armCurve: 0.85,
    panelDetail: 0.95, illumination: 0.85, trimAmount: 0.55, frameMetalness: 0.8,
    frameCoat: 0.85, woodGrain: 0, frameSaturation: 0.08, frameLightness: 0.25,
    cushionHue: 0.6, cushionLightness: 0.2, accentHue: 0.52, accentSaturation: 0.9,
    seatPadding: 0.45, backPadding: 0.52, hardware: 0.55, carving: 0, legTurning: 0,
  },
  royalty: {
    seatWidth: 0.7, seatDepth: 0.6, seatHeight: 0.44, seatThickness: 0.6, apron: 0.85,
    backPresence: 1, backHeight: 1, backWidth: 0.87, backCrown: 0.95, backOutline: 0.6,
    crest: 1, carving: 1, ornamentation: 1, ornamentScale: 0.8, trimAmount: 0.95,
    legThickness: 0.72, legCurve: 0.8, legTurning: 0.95, footDetail: 0.9,
    armPresence: 1, armWidth: 0.75, armHeight: 0.62, armCurve: 0.7, armEnclosure: 0.55,
    seatPadding: 0.8, backPadding: 0.75, tufting: 0.9, piping: 0.85, cushionSheen: 0.85,
    cushionHue: 0.98, cushionSaturation: 0.9, cushionLightness: 0.29,
    frameHue: 0.085, frameLightness: 0.29, frameCoat: 0.55, accentHue: 0.12,
    accentSaturation: 0.85, accentLightness: 0.58, accentMetalness: 0.9,
  },
  poverty: {
    seatWidth: 0.15, seatDepth: 0.2, seatHeight: 0.22, seatThickness: 0.28, seatRoundness: 0.05,
    seatSlats: 0.8, backPresence: 0.08, backHeight: 0.2, armPresence: 0, seatPadding: 0, backPadding: 0,
    apron: 0.05, ornamentation: 0, crest: 0, carving: 0, trimAmount: 0, legRoundness: 0,
    legThickness: 0.45, braceStrength: 0.85, legTurning: 0, handmade: 0.9, wear: 0.75,
    woodGrain: 0.95, frameCoat: 0, frameRoughness: 0.95, frameMetalness: 0,
    frameSaturation: 0.28, frameLightness: 0.37, hardware: 0.25, illumination: 0,
  },
  antiquity: {
    seatThickness: 0.75, seatWidth: 0.65, seatDepth: 0.5, seatPadding: 0, backPadding: 0,
    apron: 0.8, legThickness: 0.9, backPresence: 0.9, backHeight: 0.7, backWidth: 0.8,
    armPresence: 0.85, armEnclosure: 0.9, carving: 0.7, crest: 0.45, ornamentation: 0.65,
    frameHue: 0.12, frameLightness: 0.65, frameSaturation: 0.14, frameMetalness: 0,
    woodGrain: 0.08, frameRoughness: 0.9, frameCoat: 0, accentMetalness: 0.15,
  },
  rustic: {
    seatSlats: 0.85, seatPadding: 0, backPadding: 0, seatRoundness: 0.1, apron: 0.35,
    backHeight: 0.48, legRoundness: 0.08, legThickness: 0.55, legSplay: 0.45, braceStrength: 0.8,
    woodGrain: 0.95, handmade: 0.75, frameRoughness: 0.88, frameCoat: 0, frameMetalness: 0,
    frameHue: 0.09, frameSaturation: 0.48, frameLightness: 0.38, ornamentation: 0.05,
  },
  industrial: {
    seatThickness: 0.15, seatPadding: 0.05, backPadding: 0, legThickness: 0.25,
    legRoundness: 0.75, legSplay: 0.6, braceStrength: 0.85, panelDetail: 0.55,
    hardware: 0.95, frameMetalness: 0.88, frameRoughness: 0.55, woodGrain: 0,
    frameSaturation: 0.08, frameLightness: 0.35, armPresence: 0.1, trimAmount: 0.1,
  },
  minimalism: {
    seatThickness: 0.1, seatRoundness: 0.45, legThickness: 0.12, apron: 0,
    backThickness: 0.12, ornamentation: 0, carving: 0, crest: 0, trimAmount: 0,
    tufting: 0, piping: 0, hardware: 0, illumination: 0, panelDetail: 0,
    armEnclosure: 0, seatSlats: 0, frameSaturation: 0.08, cushionSaturation: 0.12,
  },
  luxury: {
    seatPadding: 0.75, backPadding: 0.75, cushionSheen: 0.85, piping: 0.8, tufting: 0.6,
    frameCoat: 0.85, frameRoughness: 0.22, accentMetalness: 0.95, accentRoughness: 0.2,
    trimAmount: 0.65, carving: 0.55, ornamentation: 0.5, wear: 0, handmade: 0.03,
  },
  comfort: {
    seatWidth: 0.85, seatDepth: 0.85, seatHeight: 0.16, seatPadding: 1, backPadding: 1,
    seatDish: 0.5, backPresence: 1, backHeight: 0.82, backLean: 0.67, backWrap: 0.75,
    backWing: 0.9, armPresence: 1, armWidth: 0.8, armEnclosure: 1, armPadding: 0.95,
    seatRoundness: 0.9, backOutline: 0.7, apron: 0.7, cushionRoughness: 0.85,
  },
  organic: {
    seatOutline: 1, seatRoundness: 1, seatDish: 0.8, backOutline: 1, backWrap: 0.8,
    backWing: 0.6, backCrown: 0.85, legCurve: 0.8, legSplay: 0.65, armCurve: 1,
    backThickness: 0.22, seatThickness: 0.15, ornamentation: 0.1,
  },
  office: {
    seatWidth: 0.55, seatDepth: 0.5, seatDish: 0.45, seatHeight: 0.4, seatPadding: 0.7,
    backPresence: 1, backHeight: 0.72, backLean: 0.25, backSplit: 0.65, backOutline: 0.55,
    backWrap: 0.5, backPadding: 0.65, armPresence: 0.9, armPadding: 0.6, armEnclosure: 0.1,
    frameLightness: 0.18, frameSaturation: 0.05, cushionLightness: 0.22, cushionSaturation: 0.07,
    woodGrain: 0, frameMetalness: 0.35, hardware: 0.5, ornamentation: 0,
  },
  portability: {
    seatWidth: 0.12, seatDepth: 0.14, seatThickness: 0.08, seatPadding: 0.05, backPadding: 0,
    backHeight: 0.25, armPresence: 0, legThickness: 0.12, legRoundness: 0.6,
    apron: 0, seatSlats: 0.6, ornamentation: 0, crest: 0, carving: 0, trimAmount: 0,
  },
  monumentality: {
    seatWidth: 0.95, seatDepth: 0.75, seatThickness: 0.9, backPresence: 1, backHeight: 1,
    backWidth: 0.95, legThickness: 1, apron: 1, armPresence: 1, armEnclosure: 0.85,
    armWidth: 0.9, backThickness: 0.85, footDetail: 0.8, legSplay: 0.15,
  },
  age: { wear: 1, frameCoat: 0, frameRoughness: 1, cushionRoughness: 0.98, frameSaturation: 0.18,
    cushionSaturation: 0.25, accentRoughness: 0.85, illumination: 0.05 },
  playfulness: { seatOutline: 0.8, seatRoundness: 1, seatWidth: 0.55, backOutline: 0.95,
    backCrown: 0.9, backWidth: 0.85, frameHue: 0.12, frameSaturation: 0.95, frameLightness: 0.65,
    cushionHue: 0.54, cushionSaturation: 0.9, cushionLightness: 0.6, accentHue: 0.93,
    accentSaturation: 0.9, frameCoat: 0.6, woodGrain: 0, seatPadding: 0.5 },
};

const hues = new Set<ChairFeature>(['frameHue', 'cushionHue', 'accentHue']);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const quantize = (x: number) => Math.round(clamp(x) * 100) / 100;

export function deriveChairProfile(raw: ChairHighProfile): ChairProfile {
  const h = ChairHighProfileSchema.parse(raw);
  const p = { ...neutral };
  for (const key of CHAIR_VECTOR_KEYS) {
    let delta = 0;
    let weight = 0;
    for (const axis of CHAIR_HIGH_KEYS) {
      const target = effects[axis][key];
      if (target === undefined || h[axis] === 0) continue;
      const difference = hues.has(key) ? ((target - neutral[key] + 1.5) % 1) - 0.5 : target - neutral[key];
      delta += difference * h[axis];
      weight += h[axis];
    }
    const mixed = neutral[key] + delta / Math.max(1, weight);
    p[key] = quantize(hues.has(key) ? (mixed + 1) % 1 : mixed);
  }

  // Discrete constructions compete by suitability, not by averaging unrelated IDs.
  const baseChoices = [
    { score: 0.3 + h.royalty * 0.6 + h.rustic * 0.5 + h.comfort * 0.45, base: 0.04, extra: 0 },
    { score: h.industrial * 0.95 + h.minimalism * 0.25, base: 0.25, extra: 0 },
    { score: h.minimalism * 0.75 + h.industrial * 0.15, base: 0.42, extra: 0 },
    { score: h.sciFi * 0.95 + h.organic * 0.65, base: 0.58, extra: 0 },
    { score: h.office * 1.4, base: 0.75, extra: 0 },
    { score: h.monumentality + h.antiquity * 0.7, base: 0.92, extra: 0 },
    { score: h.poverty * 0.9 + h.portability * 0.15, base: 0.04, extra: 0.3 },
    { score: h.comfort * h.rustic * 1.4 + h.comfort * 0.2, base: 0.04, extra: 0.5 },
    { score: h.portability * 1.25 + h.industrial * 0.2, base: 0.04, extra: 0.7 },
    { score: h.antiquity * 1.1 + h.monumentality * 0.4, base: 0.04, extra: 0.9 },
  ];
  const best = baseChoices.reduce((a, b) => b.score > a.score ? b : a);
  p.baseTopology = best.base;
  p.supportExtension = best.extra;
  const backs = [
    { score: h.royalty + h.antiquity * 0.9 + h.monumentality * 0.3 + h.luxury * 0.7, value: 0.08 },
    { score: 0.3 + h.rustic * 0.9 + h.poverty * 0.45 + h.industrial * 0.3, value: 0.35 },
    { score: h.portability * 0.7 + h.organic * 0.25, value: 0.62 },
    { score: h.sciFi + h.office + h.comfort + h.organic * 0.75 + h.minimalism * 0.6, value: 0.95 },
  ];
  p.backTopology = backs.reduce((a, b) => b.score > a.score ? b : a).value;
  return ChairProfileSchema.parse(p);
}

// The toggle is the sole source-of-truth switch, including non-GUI callers.
export function resolveChairProfile(input: VectorChairInput): ChairProfile {
  return input.useHighProfile
    ? deriveChairProfile(input.highProfile ?? defaultChairHighProfile)
    : ChairProfileSchema.parse(input.profile ?? defaultChairProfile);
}
