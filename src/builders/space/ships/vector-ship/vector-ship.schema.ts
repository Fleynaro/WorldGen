import { BaseBuilderMetadataSchema, BaseObjectPropertiesSchema } from '../../../../core/schema/common';
import { schema, type Infer } from '../../../../core/schema/schema';

// Coordinate order is the persistent vector ABI. Append rather than reorder.
const features = {
  length: ['Length', 'Small shuttle to enormous capital vessel, logarithmic scene scale.', 0.45],
  beam: ['Beam', 'Narrow fuselage to wide hull.', 0.45],
  thickness: ['Thickness', 'Thin flying wing to deep volumetric hull.', 0.35],
  hullShape: ['Hull shape', 'Wedge, needle, block, saucer, hourglass, or rocket hull.', 0.08],
  bowSharpness: ['Bow sharpness', 'Blunt forward end to pointed nose.', 0.7],
  sternWidth: ['Stern width', 'Tapered rear to wide engine deck.', 0.7],
  shoulderPosition: ['Shoulder position', 'Forward to aft maximum beam.', 0.65],
  crossSection: ['Cross section', 'Elliptical to box-like section.', 0.45],
  chine: ['Chine', 'Smooth to diamond-like armor ridges.', 0.3],
  hullFaceting: ['Hull faceting', 'Low-poly angular to smooth shell.', 0.5],
  twinHull: ['Twin hull', 'Single hull to separated parallel hulls above 0.35.', 0],
  hullSeparation: ['Hull separation', 'Closely coupled to widely separated twin hulls.', 0.4],
  armor: ['Armor layering', 'Bare shell to thick overlapping armored decks.', 0.5],
  armorSteps: ['Armor steps', 'Few to several stepped armor levels.', 0.45],
  keel: ['Ventral keel', 'No keel to pronounced ventral spine.', 0.25],
  wingSpan: ['Wing span', 'No wings to wide outriggers.', 0.2],
  wingSweep: ['Wing sweep', 'Forward-swept to rearward-swept wings.', 0.6],
  wingChord: ['Wing chord', 'Narrow to broad wings.', 0.5],
  wingThickness: ['Wing thickness', 'Thin blades to thick armored wings.', 0.25],
  wingDihedral: ['Wing dihedral', 'Downward to upward wing cant.', 0.5],
  fins: ['Fins', 'No fins to prominent vertical stabilizers.', 0.1],
  nacelles: ['Nacelles', 'No detached nacelles to large lateral engine pods.', 0.1],
  nacelleSpacing: ['Nacelle spacing', 'Close to hull to distant outriggers.', 0.4],
  ring: ['Ring structure', 'No ring to large annular habitat or drive structure.', 0],
  ringThickness: ['Ring thickness', 'Thin ring to thick ring cross section.', 0.35],
  bridgeSize: ['Bridge size', 'Small cockpit to broad command structure.', 0.45],
  bridgeHeight: ['Bridge height', 'Flush canopy to tall tower.', 0.35],
  bridgePosition: ['Bridge position', 'Forward to rear command location.', 0.65],
  bridgeWidth: ['Bridge width', 'Narrow cockpit to wide command deck.', 0.45],
  canopy: ['Canopy', 'Armored slit windows to glazed cockpit.', 0.35],
  engineCount: ['Engine count', 'One to twelve main exhausts.', 0.45],
  engineSize: ['Engine size', 'Small thrusters to huge drive housings.', 0.65],
  engineLength: ['Engine length', 'Shallow outlets to long drive cylinders.', 0.35],
  engineSpread: ['Engine spread', 'Clustered to broad exhaust array.', 0.55],
  engineBell: ['Engine bell flare', 'Straight to widely flared nozzles.', 0.6],
  engineGlow: ['Engine glow', 'Dark to strongly emissive exhaust.', 0.75],
  enginePlume: ['Engine plume', 'No plume to short stylized translucent exhaust.', 0.25],
  maneuveringThrusters: ['Maneuvering thrusters', 'None to multiple lateral thruster pods.', 0.35],
  turretDensity: ['Turret density', 'Unarmed to many fictional turret props.', 0.45],
  turretSize: ['Turret size', 'Small to large decorative weapon mounts.', 0.4],
  turretBarrels: ['Turret barrels', 'Single to four decorative barrel meshes.', 0.4],
  weaponPods: ['Weapon pods', 'None to prominent fictional weapon housings.', 0.2],
  spinalEmitter: ['Spinal emitter', 'None to large fictional forward energy emitter.', 0.1],
  cargo: ['Cargo volume', 'No external cargo to large modular cargo blocks.', 0.1],
  cargoCount: ['Cargo modules', 'Few to many cargo modules.', 0.4],
  hangar: ['Hangar', 'No bay to large external recessed-looking docking module.', 0.3],
  habitat: ['Habitat', 'No habitat to extensive passenger decks.', 0.2],
  solarPanels: ['Solar arrays', 'None to broad segmented arrays.', 0.05],
  sensors: ['Sensors', 'No sensor arrays to large dishes and domes.', 0.4],
  antennae: ['Antennae', 'None to numerous communication masts.', 0.3],
  radiators: ['Radiators', 'None to exposed cooling panels.', 0.25],
  pipes: ['External pipes', 'Hidden to exposed mechanical conduits.', 0.25],
  panelDensity: ['Panel density', 'Clean skin to many surface plates.', 0.65],
  panelDepth: ['Panel relief', 'Flush to raised armor plates.', 0.4],
  greebleDensity: ['Mechanical detail', 'Smooth to dense mechanical fittings.', 0.55],
  windowDensity: ['Window density', 'No windows to densely populated decks.', 0.4],
  stripeWidth: ['Livery stripes', 'No accent stripes to broad accent bands.', 0.35],
  accentLights: ['Accent lights', 'No decorative lighting to luminous strips.', 0.4],
  wear: ['Wear', 'Clean to mottled, rough, worn paint.', 0.15],
  hullHue: ['Hull hue', 'Cyclic hue of the main hull.', 0.58],
  hullSaturation: ['Hull saturation', 'Neutral to saturated hull paint.', 0.1],
  hullLightness: ['Hull lightness', 'Dark to bright hull paint.', 0.57],
  hullMetalness: ['Hull metalness', 'Dielectric paint to exposed metal.', 0.4],
  hullRoughness: ['Hull roughness', 'Polished to matte.', 0.58],
  hullCoat: ['Hull clearcoat', 'Uncoated to glossy finish.', 0.2],
  accentHue: ['Accent hue', 'Cyclic secondary paint hue.', 0.05],
  accentSaturation: ['Accent saturation', 'Neutral to vivid secondary paint.', 0.6],
  accentLightness: ['Accent lightness', 'Dark to bright secondary paint.', 0.4],
  engineHue: ['Engine hue', 'Cyclic exhaust color.', 0.55],
  lightHue: ['Light hue', 'Cyclic windows and accent light color.', 0.53],
} as const;

const highFeatures = {
  capital: ['Capital ship', 'Huge command vessel with layered hull and superstructure.'],
  fighter: ['Fighter', 'Compact fast craft with cockpit, wings and powerful drives.'],
  military: ['Military', 'Armored utilitarian visual design and weapons.'],
  armament: ['Armament', 'Independent density and size of fictional weapon props.'],
  enginePower: ['Engine power', 'Independent number, mass and glow of engines.'],
  cargo: ['Cargo / transport', 'Freighter proportions, large modular cargo and industrial fittings.'],
  carrier: ['Carrier', 'Large hull, wide docking module and command bridge.'],
  exploration: ['Exploration', 'Sensors, long-range systems, habitat and communications.'],
  passenger: ['Passenger', 'Habitable decks, windows and smooth spacious forms.'],
  luxury: ['Luxury', 'Elegant proportions, polished finishes and decorative accents.'],
  industrial: ['Industrial', 'Block-like structure, pipes, radiators, exposed modules.'],
  retro: ['Retro / early spaceflight', 'Rocket-like hull, fins, metallic skin and solar arrays.'],
  advanced: ['Advanced technology', 'Smooth shell, nacelles, ring drives and luminous accents.'],
  alien: ['Alien', 'Organic curvature, unfamiliar silhouette and vivid luminous elements.'],
  stealth: ['Stealth', 'Low-profile angular dark hull and subdued lights.'],
  improvised: ['Improvised / low budget', 'Weathered modular machinery and rough construction.'],
  age: ['Age / wear', 'Weathering independent of ship role.'],
  minimalism: ['Minimalism', 'Clean skin and reduced visual clutter.'],
} as const;

function field(label: string, description: string) {
  return schema.field(label, description, schema.number({ description, minimum: 0, maximum: 1, step: 0.01 }));
}
export type ShipFeature = keyof typeof features;
export type ShipHighFeature = keyof typeof highFeatures;
export const SHIP_VECTOR_VERSION = 1;
export const SHIP_VECTOR_KEYS = Object.freeze(Object.keys(features) as ShipFeature[]);
export const SHIP_HIGH_KEYS = Object.freeze(Object.keys(highFeatures) as ShipHighFeature[]);
export const ShipProfileSchema = schema.object(
  Object.fromEntries(
    SHIP_VECTOR_KEYS.map((key) => [key, field(features[key][0], features[key][1])]),
  ) as Record<ShipFeature, ReturnType<typeof field>>,
  'Versioned normalized spacecraft construction coordinates.',
);
export const ShipHighProfileSchema = schema.object(
  Object.fromEntries(
    SHIP_HIGH_KEYS.map((key) => [key, field(highFeatures[key][0], highFeatures[key][1])]),
  ) as Record<ShipHighFeature, ReturnType<typeof field>>,
  'Independent semantic spacecraft coordinates.',
);
export type ShipProfile = Infer<typeof ShipProfileSchema>;
export type ShipHighProfile = Infer<typeof ShipHighProfileSchema>;
export const defaultShipProfile = ShipProfileSchema.parse(
  Object.fromEntries(SHIP_VECTOR_KEYS.map((key) => [key, features[key][2]])),
);
export const defaultShipHighProfile = ShipHighProfileSchema.parse(
  Object.fromEntries(SHIP_HIGH_KEYS.map((key) => [key, 0])),
);
export const sampleShipHighProfile: ShipHighProfile = {
  ...defaultShipHighProfile,
  capital: 0.85,
  military: 0.65,
  armament: 0.7,
  enginePower: 0.8,
};
export function shipProfileToVector(profile: ShipProfile): Float32Array {
  const parsed = ShipProfileSchema.parse(profile);
  return Float32Array.from(SHIP_VECTOR_KEYS.map((key) => parsed[key]));
}
export function shipProfileFromVector(vector: ArrayLike<number>): ShipProfile {
  if (vector.length !== SHIP_VECTOR_KEYS.length) throw new RangeError('Unexpected spacecraft vector length.');
  return ShipProfileSchema.parse(Object.fromEntries(SHIP_VECTOR_KEYS.map((key, i) => [key, vector[i]])));
}
export function shipHighProfileToVector(profile: ShipHighProfile): Float32Array {
  const parsed = ShipHighProfileSchema.parse(profile);
  return Float32Array.from(SHIP_HIGH_KEYS.map((key) => parsed[key]));
}
export function shipHighProfileFromVector(vector: ArrayLike<number>): ShipHighProfile {
  if (vector.length !== SHIP_HIGH_KEYS.length)
    throw new RangeError('Unexpected spacecraft semantic vector length.');
  return ShipHighProfileSchema.parse(Object.fromEntries(SHIP_HIGH_KEYS.map((key, i) => [key, vector[i]])));
}
export const VectorShipInputSchema = BaseBuilderMetadataSchema.extend(
  {
    useHighProfile: schema.optional(
      'Use high profile',
      'Derive and lock the low-level geometry profile.',
      schema.boolean('Use semantic transformation.'),
      true,
    ),
    highProfile: schema.optional(
      'High profile',
      'Semantic spacecraft coordinates.',
      ShipHighProfileSchema,
      sampleShipHighProfile,
    ),
    profile: schema.optional(
      'Feature vector',
      'Manual construction coordinates.',
      ShipProfileSchema,
      defaultShipProfile,
    ),
  },
  'Spacecraft seed and semantic or manual profile.',
);
export type VectorShipInput = Infer<typeof VectorShipInputSchema>;
export const VectorShipPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    profile: schema.field('Effective profile', 'Resolved construction coordinates.', ShipProfileSchema),
    vectorVersion: schema.field(
      'Vector version',
      'Profile ABI version.',
      schema.number({ description: 'Vector version.' }),
    ),
    length: schema.field(
      'Hull length',
      'Central hull length in scene units.',
      schema.number({ description: 'Hull length.' }),
    ),
  },
  'Inspectable spacecraft properties.',
);
export const defaultVectorShipInput: VectorShipInput = {
  seed: 42,
  useHighProfile: true,
  highProfile: sampleShipHighProfile,
  profile: defaultShipProfile,
};
