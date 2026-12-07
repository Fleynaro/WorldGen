import {
  SHIP_HIGH_KEYS, SHIP_VECTOR_KEYS, ShipHighProfileSchema, ShipProfileSchema, defaultShipProfile,
  sampleShipHighProfile, type ShipFeature, type ShipHighFeature, type ShipHighProfile, type ShipProfile,
  type VectorShipInput,
} from './vector-ship.schema';

const neutral: ShipProfile = {
  ...defaultShipProfile, armor: 0.12, armorSteps: 0.15, turretDensity: 0, weaponPods: 0,
  spinalEmitter: 0, engineCount: 0.18, engineSize: 0.35, engineGlow: 0.45,
  hangar: 0, wingSpan: 0.08, bridgeHeight: 0.15, panelDensity: 0.35, greebleDensity: 0.2,
};
type Targets = Partial<Record<ShipFeature, number>>;
const effects: Record<ShipHighFeature, Targets> = {
  capital: { length: 0.95, beam: 0.72, thickness: 0.4, armor: 0.85, armorSteps: 0.9, bridgeHeight: 0.95, bridgeSize: 0.65, bridgePosition: 0.8, bridgeWidth: 0.75, keel: 0.55, windowDensity: 0.8, panelDensity: 0.85, greebleDensity: 0.8, sternWidth: 0.95 },
  fighter: { length: 0.04, beam: 0.45, thickness: 0.15, bowSharpness: 0.95, wingSpan: 0.85, wingSweep: 0.8, wingChord: 0.55, fins: 0.55, bridgePosition: 0.22, bridgeSize: 0.65, bridgeHeight: 0.1, canopy: 0.95, armor: 0.2, engineLength: 0.65, maneuveringThrusters: 0.55 },
  military: { armor: 0.9, armorSteps: 0.7, chine: 0.75, hullFaceting: 0.22, panelDepth: 0.8, turretDensity: 0.65, turretSize: 0.55, weaponPods: 0.55, hullSaturation: 0.05, hullLightness: 0.37, hullRoughness: 0.78, accentLights: 0.15, canopy: 0.12 },
  armament: { turretDensity: 1, turretSize: 0.85, turretBarrels: 0.8, weaponPods: 0.85, spinalEmitter: 0.75 },
  enginePower: { engineCount: 0.95, engineSize: 1, engineLength: 0.8, engineSpread: 0.9, engineBell: 0.85, engineGlow: 1, enginePlume: 0.75, maneuveringThrusters: 0.8 },
  cargo: { length: 0.68, beam: 0.55, thickness: 0.8, bowSharpness: 0.12, crossSection: 0.9, twinHull: 0.8, hullSeparation: 0.55, cargo: 1, cargoCount: 0.9, bridgePosition: 0.12, bridgeHeight: 0.5, pipes: 0.65, radiators: 0.65, hangar: 0.45, armor: 0.15, sternWidth: 0.75 },
  carrier: { length: 0.92, beam: 0.85, thickness: 0.68, bowSharpness: 0.25, hangar: 1, bridgeHeight: 0.8, bridgePosition: 0.75, armor: 0.68, armorSteps: 0.6, windowDensity: 0.6, keel: 0.4, panelDensity: 0.75 },
  exploration: { length: 0.5, sensors: 1, antennae: 1, solarPanels: 0.75, habitat: 0.65, radiators: 0.75, nacelles: 0.7, nacelleSpacing: 0.65, bridgePosition: 0.25, windowDensity: 0.55, ring: 0.5 },
  passenger: { length: 0.65, beam: 0.6, thickness: 0.7, habitat: 1, windowDensity: 1, canopy: 0.85, hullFaceting: 0.95, crossSection: 0.1, bridgePosition: 0.12, armor: 0.08, accentLights: 0.65 },
  luxury: { hullLightness: 0.85, hullMetalness: 0.65, hullRoughness: 0.16, hullCoat: 0.95, accentHue: 0.12, accentSaturation: 0.8, accentLightness: 0.7, stripeWidth: 0.85, canopy: 0.85, hullFaceting: 0.95, greebleDensity: 0.05, wear: 0 },
  industrial: { crossSection: 1, chine: 0.15, hullFaceting: 0.2, thickness: 0.75, pipes: 1, radiators: 0.9, greebleDensity: 0.95, panelDensity: 0.8, panelDepth: 0.75, hullRoughness: 0.85, hullMetalness: 0.55, accentHue: 0.11, accentSaturation: 0.85, stripeWidth: 0.65 },
  retro: { length: 0.25, beam: 0.12, thickness: 0.68, bowSharpness: 0.8, crossSection: 0, fins: 0.9, wingSpan: 0.3, engineCount: 0.08, engineBell: 0.95, engineLength: 0.65, solarPanels: 0.9, hullMetalness: 0.85, hullLightness: 0.8, hullRoughness: 0.25, antennae: 0.7, engineHue: 0.1 },
  advanced: { hullFaceting: 0.95, crossSection: 0.15, nacelles: 0.95, nacelleSpacing: 0.75, ring: 0.65, ringThickness: 0.3, accentLights: 0.95, engineGlow: 0.9, hullRoughness: 0.25, hullCoat: 0.7, hullMetalness: 0.7, panelDepth: 0.15, engineHue: 0.52 },
  alien: { beam: 0.85, thickness: 0.45, hullFaceting: 1, crossSection: 0, bowSharpness: 0.35, sternWidth: 0.3, wingSpan: 0.7, wingSweep: 0.2, wingDihedral: 0.85, ring: 0.8, ringThickness: 0.6, nacelles: 0.35, bridgeHeight: 0.02, hullHue: 0.77, hullSaturation: 0.65, hullLightness: 0.28, accentHue: 0.28, accentLights: 1, engineHue: 0.78 },
  stealth: { thickness: 0.08, bowSharpness: 0.9, chine: 0.85, hullFaceting: 0.15, wingSpan: 0.75, wingSweep: 0.85, bridgeHeight: 0.03, hullLightness: 0.12, hullSaturation: 0.05, hullMetalness: 0.15, hullRoughness: 0.9, accentLights: 0, windowDensity: 0.05, engineGlow: 0.2, stripeWidth: 0 },
  improvised: { armor: 0.22, crossSection: 0.85, cargo: 0.55, pipes: 0.9, greebleDensity: 1, panelDepth: 0.9, hullRoughness: 0.95, hullCoat: 0, wear: 0.85, accentSaturation: 0.25, hullSaturation: 0.2, hullLightness: 0.4 },
  age: { wear: 1, hullRoughness: 0.95, hullCoat: 0, hullSaturation: 0.1 },
  minimalism: { armor: 0.05, armorSteps: 0, pipes: 0, greebleDensity: 0, panelDensity: 0.08, panelDepth: 0.08, antennae: 0, stripeWidth: 0.1, hullFaceting: 0.9, hullSaturation: 0.05 },
};
const hues = new Set<ShipFeature>(['hullHue', 'accentHue', 'engineHue', 'lightHue']);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function deriveShipProfile(raw: ShipHighProfile): ShipProfile {
  const h = ShipHighProfileSchema.parse(raw);
  const p = { ...neutral };
  for (const key of SHIP_VECTOR_KEYS) {
    let weight = 0, delta = 0;
    for (const axis of SHIP_HIGH_KEYS) {
      const target = effects[axis][key];
      if (target === undefined || h[axis] === 0) continue;
      const diff = hues.has(key) ? ((target - neutral[key] + 1.5) % 1) - 0.5 : target - neutral[key];
      weight += h[axis];
      delta += h[axis] * diff;
    }
    const value = neutral[key] + delta / Math.max(1, weight);
    p[key] = Math.round(clamp(hues.has(key) ? (value + 1) % 1 : value) * 100) / 100;
  }
  // Discrete silhouettes are scored, not interpolated as arbitrary category numbers.
  const shapes = [
    [0.3 + h.capital * 1.2 + h.stealth * 0.7 + h.military * 0.25, 0.08],
    [h.fighter * 1.1 + h.luxury * 0.3, 0.25],
    [h.cargo * 1.2 + h.carrier * 0.9 + h.industrial * 0.65 + h.improvised * 0.45, 0.42],
    [h.passenger * 0.65 + h.advanced * 0.8 + h.exploration * 0.5, 0.58],
    [h.alien * 1.5 + h.luxury * 0.6, 0.75],
    [h.retro * 1.5, 0.92],
  ] as const;
  p.hullShape = shapes.reduce((a, b) => b[0] > a[0] ? b : a)[1];
  // Explicit armament and power controls are independent of aesthetic conflicts.
  p.turretDensity = Math.max(p.turretDensity, h.armament);
  p.engineSize = Math.max(p.engineSize, h.enginePower);
  return ShipProfileSchema.parse(p);
}
export function resolveShipProfile(input: VectorShipInput): ShipProfile {
  return input.useHighProfile === false
    ? ShipProfileSchema.parse(input.profile ?? defaultShipProfile)
    : deriveShipProfile(input.highProfile ?? sampleShipHighProfile);
}
