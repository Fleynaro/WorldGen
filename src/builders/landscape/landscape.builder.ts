import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder, type BuilderDefinition } from '../../core/builders/builder-registry';
import { WorldObject, type ObjectMethodSchema } from '../../core/world/world-object';
import { schema } from '../../core/schema/schema';
import { AnchorKind, meshSurface } from '../../core/world/anchor';
import { LandscapeInputSchema, LandscapePropertiesSchema, type LandscapeInput } from './landscape.schema';
import { TrailSettingsSchema } from '../trails/trail.schema';
import { ForestSettingsSchema } from '../forest/forest.schema';
import { GrassSettingsSchema } from '../grass/grass.schema';
import { HousePlacementConfigurationSchema } from '../house-placement/house-placement.schema';
import { BoatPlacementSettingsSchema } from '../boats/placement/boat-placement.schema';
import { CitySettingsSchema } from '../city/city.schema';
import { WorldProfileSchema } from '../../world/world-profile';

const compositionSchema = schema.object(
  {
    trails: schema.optional(
      'Trails',
      'Select a trail builder and configure its input. Trails are generated before all other placements.',
      schema.object(
        {
          builderId: schema.field(
            'Builder ID',
            'Registered implementation used to build trails.',
            schema.builderReference({
              description: 'A trail builder identifier.',
              builderType: BuilderKind.Trail,
              outputType: ObjectKind.Trail,
            }),
          ),
          settings: schema.field(
            'Builder settings',
            'Parameters passed to the selected trail builder.',
            TrailSettingsSchema,
          ),
        },
        'Nested trail builder selection and input schema.',
      ),
    ),
    boats: schema.optional(
      'River boats',
      'Select a boat placement builder and configure its nested boat object. Boats are placed after river generation.',
      schema.object(
        {
          builderId: schema.field(
            'Placement builder ID',
            'Registered implementation used to distribute boats along rivers.',
            schema.builderReference({
              description: 'A boat-placement builder identifier.',
              builderType: BuilderKind.Placement,
              outputType: ObjectKind.BoatFleet,
            }),
          ),
          settings: schema.field(
            'Builder settings',
            'Parameters passed to the selected boat-placement builder.',
            BoatPlacementSettingsSchema,
          ),
        },
        'Nested boat-placement builder selection and input schema.',
      ),
    ),
    houses: schema.optional(
      'Houses',
      'Select a house-placement builder and configure nested house creation.',
      schema.object(
        {
          builderId: schema.field(
            'Builder ID',
            'Registered implementation used to choose house sites.',
            schema.builderReference({
              description: 'A house-placement builder identifier.',
              builderType: BuilderKind.Placement,
              outputType: ObjectKind.House,
            }),
          ),
          settings: schema.field(
            'Builder settings',
            'Parameters passed to the selected house-placement builder.',
            HousePlacementConfigurationSchema,
          ),
        },
        'Nested house-placement builder selection and input schema.',
      ),
    ),
    forest: schema.optional(
      'Forest',
      'Select a forest builder and configure tree distribution.',
      schema.object(
        {
          builderId: schema.field(
            'Builder ID',
            'Registered implementation used to distribute trees.',
            schema.builderReference({
              description: 'A forest builder identifier.',
              builderType: BuilderKind.Vegetation,
              outputType: ObjectKind.Forest,
            }),
          ),
          settings: schema.field(
            'Builder settings',
            'Parameters passed to the selected forest builder.',
            ForestSettingsSchema,
          ),
        },
        'Nested forest builder selection and input schema.',
      ),
    ),
    grass: schema.optional(
      'Grass',
      'Select a grass builder and configure biome-aware placement.',
      schema.object(
        {
          builderId: schema.field(
            'Builder ID',
            'Registered implementation used to distribute grass.',
            schema.builderReference({
              description: 'A grass builder identifier.',
              builderType: BuilderKind.Vegetation,
              outputType: ObjectKind.Grass,
            }),
          ),
          settings: schema.field(
            'Builder settings',
            'Parameters passed to the selected grass builder.',
            GrassSettingsSchema,
          ),
        },
        'Nested grass builder selection and input schema.',
      ),
    ),
    city: schema.optional(
      'City',
      'Select a city composition builder and configure the roads, architecture placement, and streetscape layers.',
      schema.object(
        {
          builderId: schema.field(
            'City builder',
            'Registered implementation used to compose city layers.',
            schema.builderReference({
              description: 'A city composition builder.',
              builderType: BuilderKind.City,
              outputType: ObjectKind.City,
            }),
          ),
          settings: schema.field(
            'City settings',
            'Parameters passed to the selected city composition builder.',
            CitySettingsSchema,
          ),
        },
        'Nested city builder selection and settings.',
      ),
    ),
  },
  'Nested builder selections applied by the landscape composition builder.',
);

export const LandscapeComposerInputSchema = LandscapeInputSchema.extend(
  {
    profile: schema.field(
      'World profile',
      'Select a meadow, woodland retreat, small town, or city world recipe.',
      WorldProfileSchema,
    ),
    composition: schema.field(
      'World composition',
      'Nested features built onto the terrain in dependency order.',
      compositionSchema,
    ),
  },
  'Landscape builder parameters, world profile, and nested feature builder settings.',
);
export type LandscapeComposerInput = import('../../core/schema/schema').Infer<
  typeof LandscapeComposerInputSchema
>;

export type TerrainData = {
  readonly mountainCenters: readonly { x: number; z: number; strength: number; radius: number }[];
  readonly clearings: readonly { x: number; z: number; radius: number }[];
  readonly rivers: readonly { points: readonly { x: number; z: number }[]; width: number }[];
  readonly waterLevel: number;
};

export function getTerrainData(landscape: WorldObject): TerrainData {
  return landscape.userData.terrainData as TerrainData;
}

function baseHeightAt(landscape: WorldObject, x: number, z: number): number {
  const properties = landscape.properties;
  const width = Number(properties.width);
  const hillAmplitude = Number(properties.hillAmplitude);
  const detailAmplitude = Number(properties.detailAmplitude);
  const data = getTerrainData(landscape);
  const seed = Number(properties.seed);
  let height =
    hillAmplitude *
    (0.25 * Math.sin((x + (seed % 43)) * 0.018) +
      0.2 * Math.cos((z - (seed % 37)) * 0.022) +
      0.12 * Math.sin((x + z) * 0.031));
  height += detailAmplitude * (Math.sin(x * 0.11 + z * 0.07) * 0.36 + Math.cos(z * 0.13 - x * 0.085) * 0.3);
  for (const mountain of data.mountainCenters) {
    const distance = Math.hypot(x - mountain.x, z - mountain.z);
    const radius = mountain.radius;
    height += mountain.strength * Math.exp(-(distance * distance) / (radius * radius));
  }
  for (const clearing of data.clearings) {
    const distance = Math.hypot(x - clearing.x, z - clearing.z);
    height -=
      hillAmplitude * 0.06 * Math.exp(-(distance * distance) / (clearing.radius * clearing.radius * 0.65));
  }
  const edge = Math.max(Math.abs(x), Math.abs(z)) / (width * 0.5);
  height = height * (1 - smoothstep(0.78, 1.02, edge)) + 7 * smoothstep(0.78, 1.02, edge);
  return height;
}

/** Query the actual triangulated terrain so attachments do not float over coarse grid cells. */
export function landscapeHeightAt(landscape: WorldObject, x: number, z: number): number {
  const terrain = landscape.children.find((child) => child.name === 'landscape:terrain-surface');
  if (!(terrain instanceof THREE.Mesh)) return carvedHeightAt(landscape, x, z);
  const geometry = terrain.geometry as THREE.PlaneGeometry;
  const positions = geometry.getAttribute('position');
  const segments = geometry.parameters.widthSegments;
  const width = geometry.parameters.width;
  const gx = THREE.MathUtils.clamp((x / width + 0.5) * segments, 0, segments);
  const gz = THREE.MathUtils.clamp((z / width + 0.5) * segments, 0, segments);
  const ix = Math.min(segments - 1, Math.floor(gx));
  const iz = Math.min(segments - 1, Math.floor(gz));
  const u = gx - ix;
  const v = gz - iz;
  const i = iz * (segments + 1) + ix;
  const a = positions.getY(i);
  const b = positions.getY(i + segments + 1);
  const c = positions.getY(i + segments + 2);
  const d = positions.getY(i + 1);
  // PlaneGeometry uses the diagonal between the lower-left and upper-right vertices.
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

/** A shared water datum keeps river intersections and dependent builders consistent. */
export function landscapeWaterLevel(landscape: WorldObject): number {
  return getTerrainData(landscape).waterLevel;
}

function riverDistance(x: number, z: number, points: TerrainData['rivers'][number]['points']): number {
  let distance = Infinity;
  for (let i = 0; i < points.length - 1; i++)
    distance = Math.min(distance, pointSegmentDistance(x, z, points[i]!, points[i + 1]!));
  return distance;
}

function carvedHeightAt(landscape: WorldObject, x: number, z: number): number {
  const data = getTerrainData(landscape);
  const base = baseHeightAt(landscape, x, z);
  let height = Infinity;
  for (const river of data.rivers) {
    const distance = riverDistance(x, z, river.points) / river.width;
    if (distance >= 1.35) continue;
    // Cut a submerged bed and sloping banks around the common water plane.
    const bank = data.waterLevel + THREE.MathUtils.lerp(-1.8, 0.9, smoothstep(0.22, 0.58, distance));
    const shoulder = Math.max(base, data.waterLevel + 0.9);
    const target = distance < 0.58
      ? bank
      : THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(data.waterLevel + 0.9, shoulder, smoothstep(0.58, 0.8, distance)),
          base,
          smoothstep(0.8, 1.35, distance),
        );
    // At intersecting channels the lower bed takes precedence over the other bank.
    height = Math.min(height, target);
  }
  return Number.isFinite(height) ? height : base;
}

function pointSegmentDistance(
  x: number,
  z: number,
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const t =
    lengthSquared === 0 ? 0 : THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lengthSquared, 0, 1);
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

function smoothstep(min: number, max: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}

const elevationArguments = schema.object(
  {
    x: schema.field(
      'X',
      'Local terrain X coordinate in world units.',
      schema.number({ description: 'Local X coordinate.' }),
    ),
    z: schema.field(
      'Z',
      'Local terrain Z coordinate in world units.',
      schema.number({ description: 'Local Z coordinate.' }),
    ),
  },
  'Coordinates used to query terrain elevation.',
);
const elevationMethod: ObjectMethodSchema = {
  id: 'terrain.elevationAt',
  name: 'Query elevation',
  description: 'Returns the generated terrain height at local X and Z coordinates.',
  arguments: elevationArguments,
  resultDescription: 'Terrain height in world units.',
};

function colorSet(season: LandscapeInput['season']): {
  low: string;
  mid: string;
  high: string;
  peak: string;
} {
  switch (season) {
    case 'spring':
      return { low: '#748d67', mid: '#9caf72', high: '#b6ad86', peak: '#d4d6cc' };
    case 'summer':
      return { low: '#617f57', mid: '#91a56a', high: '#a79d79', peak: '#d7d5ca' };
    case 'autumn':
      return { low: '#8a704e', mid: '#b38d58', high: '#a18b78', peak: '#d7d0c0' };
    case 'winter':
      return { low: '#728b87', mid: '#abb7a7', high: '#c0bda9', peak: '#f0f1eb' };
  }
}

export const landscapeBuilder = defineBuilder<LandscapeInput, WorldObject>({
  id: 'landscape.terrain',
  name: 'Procedural landscape',
  description:
    'Creates terrain, season-tinted materials, rivers, mountain regions, clearing anchors, and an elevation method.',
  builderType: BuilderKind.Landscape,
  outputType: ObjectKind.Landscape,
  inputSchema: LandscapeInputSchema,
  build(rawInput, context) {
    const input = LandscapeInputSchema.parse(rawInput, 'landscape.input');
    const randomContext = createBuildContext(input.seed, context.namespace);
    const width = input.width;
    const random = randomContext.random;
    const terrainData: TerrainData = {
      mountainCenters: Array.from({ length: input.mountainCount }, () => ({
        x: random.range(-width * 0.43, width * 0.43),
        z: random.range(-width * 0.43, width * 0.43),
        strength: input.mountainHeight * random.range(0.58, 1),
        radius: random.range(width * 0.07, width * 0.17),
      })),
      clearings: Array.from({ length: input.clearingCount }, (_, index) => {
        const angle = (index / input.clearingCount) * Math.PI * 2 + random.range(-0.28, 0.28);
        const radius = width * random.range(0.1, 0.31);
        return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, radius: random.range(17, 34) };
      }),
      waterLevel: 0,
      rivers: Array.from({ length: input.riverCount }, (_, index) => {
        const points: { x: number; z: number }[] = [];
        // Densely sample the meander and extend it to the terrain boundary.
        const startX = -width * 0.5;
        const count = Math.max(48, Math.ceil(width / Math.max(3, input.riverWidth * 0.4)));
        for (let point = 0; point <= count; point++) {
          const t = point / count;
          points.push({
            x: startX + t * width,
            z:
              Math.sin(t * Math.PI * 2 + index * 1.7) * width * 0.14 +
              Math.sin(t * Math.PI * 5 + index) * width * 0.025,
          });
        }
        return { points, width: input.riverWidth };
      }),
    };
    const displayName = 'Generated Landscape';
    const world = new WorldObject({
      id: stableId(context, 'landscape'),
      objectType: ObjectKind.Landscape,
      displayName,
      description: `A ${input.season} landscape generated from seed ${input.seed} with ${input.mountainCount} mountain regions, ${input.clearingCount} clearings, and ${input.riverCount} rivers.`,
      builderId: 'landscape.terrain',
      seed: input.seed,
      propertySchema: LandscapePropertiesSchema,
      properties: {
        displayName,
        description: 'Terrain surface with region anchors and an elevation query method.',
        seed: input.seed,
        season: input.season,
        width,
        terrainResolution: input.terrainResolution,
        mountainCount: input.mountainCount,
        clearingCount: input.clearingCount,
        riverCount: input.riverCount,
        mountainHeight: input.mountainHeight,
        hillAmplitude: input.hillAmplitude,
        detailAmplitude: input.detailAmplitude,
        snowLine: input.snowLine,
      },
    });
    world.userData.terrainData = structuredClone(terrainData);
    // Establish the datum from uncarved ground before generating any terrain vertices.
    const channelHeights = terrainData.rivers.flatMap((river) =>
      river.points.map((point) => baseHeightAt(world, point.x, point.z)),
    );
    const waterLevel = channelHeights.length ? Math.min(...channelHeights) - 0.6 : 0;
    world.userData.terrainData = { ...terrainData, waterLevel };
    world.userData.terrainQuery = 'terrain.elevationAt';
    world.addMethod({
      schema: elevationMethod,
      run(owner, args) {
        const inputArgs = args as { x: number; z: number };
        return landscapeHeightAt(owner, inputArgs.x, inputArgs.z);
      },
    });

    // Narrow channels require more grid samples than the requested coarse terrain may provide.
    const riverSegments = input.riverCount ? Math.min(384, Math.ceil((width / input.riverWidth) * 4)) : 0;
    const segments = Math.max(Math.round(input.terrainResolution), riverSegments);
    const terrainGeometry = new THREE.PlaneGeometry(width, width, segments, segments);
    terrainGeometry.rotateX(-Math.PI / 2);
    const positions = terrainGeometry.getAttribute('position');
    const colors: number[] = [];
    const palette = colorSet(input.season);
    const low = new THREE.Color(palette.low);
    const mid = new THREE.Color(palette.mid);
    const high = new THREE.Color(palette.high);
    const peak = new THREE.Color(palette.peak);
    const color = new THREE.Color();
    const wetSoil = new THREE.Color('#8b8064');
    let minimumElevation = Number.POSITIVE_INFINITY;
    let maximumElevation = Number.NEGATIVE_INFINITY;
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const x = positions.getX(vertex);
      const z = positions.getZ(vertex);
      const height = carvedHeightAt(world, x, z);
      minimumElevation = Math.min(minimumElevation, height);
      maximumElevation = Math.max(maximumElevation, height);
      positions.setY(vertex, height);
      if (height < input.snowLine * 0.18)
        color.copy(low).lerp(mid, smoothstep(-4, input.snowLine * 0.22, height));
      else if (height < input.snowLine * 0.72)
        color.copy(mid).lerp(high, smoothstep(input.snowLine * 0.18, input.snowLine * 0.82, height));
      else color.copy(high).lerp(peak, smoothstep(input.snowLine * 0.65, input.snowLine * 1.15, height));
      // Blend wet soil and sand into the banks rather than leaving grass under the water.
      if (input.riverCount && height < waterLevel + 1.4) {
        color.lerp(wetSoil, 0.8 * (1 - smoothstep(waterLevel + 0.2, waterLevel + 1.4, height)));
      }
      const detail = Math.sin(x * 0.08 + z * 0.05) * 0.035;
      color.offsetHSL(0, 0, detail);
      colors.push(color.r, color.g, color.b);
    }
    terrainGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeometry.computeVertexNormals();
    context.logger.debug(
      {
        terrainWidth: width,
        subdivisionsPerSide: segments,
        vertexCount: positions.count,
        minimumElevation,
        maximumElevation,
        riverCount: terrainData.rivers.length,
        clearingCount: terrainData.clearings.length,
        mountainCount: terrainData.mountainCenters.length,
      },
      'Landscape height field and terrain geometry generated',
    );
    const terrainTexture = createTerrainTexture(input.seed);
    terrainTexture.repeat.set(width / 26, width / 26);
    const terrain = new THREE.Mesh(
      terrainGeometry,
      new THREE.MeshStandardMaterial({ map: terrainTexture, vertexColors: true, roughness: 0.96 }),
    );
    terrain.name = 'landscape:terrain-surface';
    terrain.receiveShadow = true;
    terrain.castShadow = true;
    world.add(terrain);

    terrainData.clearings.forEach((clearing, index) => {
      const y = landscapeHeightAt(world, clearing.x, clearing.z);
      world.addAnchor({
        id: `${world.metadata.id}:clearing:${index}`,
        name: `Clearing ${index + 1}`,
        type: AnchorKind.Clearing,
        description: 'Mostly flat open terrain suitable for a building, gathering point, or meadow.',
        position: [clearing.x, y, clearing.z],
        shape: { kind: 'box', size: [clearing.radius * 2, 0.7, clearing.radius * 2] },
        visible: false,
        tags: ['open', 'buildable', 'meadow'],
      });
      world.addAnchor({
        id: `${world.metadata.id}:building-site:${index}`,
        name: `Building site ${index + 1}`,
        type: AnchorKind.BuildingSite,
        description: 'Candidate footprint center with low slope and open surroundings.',
        position: [clearing.x, y, clearing.z],
        shape: { kind: 'box', size: [clearing.radius * 1.25, 0.35, clearing.radius * 1.25] },
        visible: false,
        tags: ['building-site', 'flat'],
      });
    });
    terrainData.mountainCenters.forEach((mountain, index) => {
      world.addAnchor({
        id: `${world.metadata.id}:mountain:${index}`,
        name: `Mountain region ${index + 1}`,
        type: AnchorKind.Mountain,
        description: 'High-elevation terrain region suitable for alpine materials and scenic placement.',
        position: [mountain.x, landscapeHeightAt(world, mountain.x, mountain.z), mountain.z],
        shape: { kind: 'box', size: [mountain.radius * 1.7, mountain.strength * 1.3, mountain.radius * 1.7] },
        visible: false,
        tags: ['high-elevation', 'mountain'],
      });
    });
    const rippleTexture = createWaterNormalTexture();
    terrainData.rivers.forEach((river, index) => {
      const positions = river.points.flatMap((point, pointIndex) => {
        const previous = river.points[Math.max(0, pointIndex - 1)]!;
        const next = river.points[Math.min(river.points.length - 1, pointIndex + 1)]!;
        const dx = next.x - previous.x;
        const dz = next.z - previous.z;
        const length = Math.hypot(dx, dz) || 1;
        // The water mesh overlaps the banks; the terrain hides its outer edges.
        const px = (-dz / length) * river.width * 0.73;
        const pz = (dx / length) * river.width * 0.73;
        const y = waterLevel;
        return [
          THREE.MathUtils.clamp(point.x + px, -width / 2, width / 2), y, point.z + pz,
          THREE.MathUtils.clamp(point.x - px, -width / 2, width / 2), y, point.z - pz,
        ];
      });
      const indices: number[] = [];
      for (let i = 0; i < river.points.length - 1; i++) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      const uv: number[] = [];
      for (let i = 0; i < positions.length; i += 3) uv.push(positions[i]! / 9, positions[i + 2]! / 9);
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.computeVertexNormals();
      const water = new THREE.Mesh(
        geometry,
        new THREE.MeshPhysicalMaterial({
          color: '#396e70',
          roughness: 0.23,
          metalness: 0.0,
          normalMap: rippleTexture,
          normalScale: new THREE.Vector2(0.48, 0.48),
          clearcoat: 0.75,
          clearcoatRoughness: 0.18,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.84,
          depthWrite: false,
        }),
      );
      water.name = `landscape:river:${index + 1}`;
      water.receiveShadow = true;
      world.add(water);
      // Keep the water surface separate from the legacy vegetation-clearance corridor.
      world.addAnchor({
        id: `${world.metadata.id}:river-surface-${index + 1}`,
        name: `River ${index + 1} water surface`,
        type: AnchorKind.River,
        description: 'Indexed water surface and navigable centerline. Outer mesh edges can be hidden by banks.',
        position: [0, 0, 0],
        shape: meshSurface(water, river.points.map(({ x, z }) => [x, waterLevel, z] as const), river.width * 0.75),
        visible: true,
        tags: ['water', 'river', 'placement-surface', 'navigable'],
      });
      const waterElevations = positions.filter((_, componentIndex) => componentIndex % 3 === 1);
      context.logger.debug(
        {
          riverIndex: index,
          pointCount: river.points.length,
          channelWidth: river.width,
          minimumWaterElevation: Math.min(...waterElevations),
          maximumWaterElevation: Math.max(...waterElevations),
        },
        'River surface generated inside carved channel',
      );
      const center = river.points[Math.floor(river.points.length / 2)]!;
      world.addAnchor({
        id: `${world.metadata.id}:river:${index}`,
        name: `River ${index + 1}`,
        type: AnchorKind.River,
        description:
          'Water channel and flood-clearance corridor. Vegetation and buildings avoid this region.',
        position: [center.x, waterLevel, center.z],
        shape: { kind: 'box', size: [width * 0.95, 1.5, river.width * 2.4] },
        visible: false,
        tags: ['water', 'avoid', 'corridor'],
      });
    });
    return world;
  },
});

// Periodic wave slopes form a tileable tangent-space normal map without external assets.
function createWaterNormalTexture(): THREE.DataTexture {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const wave = Math.cos(u * 3 + v * 11);
      const cross = Math.cos(u * 9 - v * 4);
      const normal = new THREE.Vector3(-0.16 * wave - 0.21 * cross, -0.42 * wave + 0.1 * cross, 1).normalize();
      const i = (y * size + x) * 4;
      pixels[i] = Math.round((normal.x * 0.5 + 0.5) * 255);
      pixels[i + 1] = Math.round((normal.y * 0.5 + 0.5) * 255);
      pixels[i + 2] = Math.round((normal.z * 0.5 + 0.5) * 255);
      pixels[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createTerrainTexture(seed: number): THREE.DataTexture {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const random = createBuildContext(seed, 'terrain-texture').random;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const broadMottle = Math.sin(x * 0.21 + Math.cos(y * 0.11)) * 7 + Math.cos(y * 0.17 - x * 0.07) * 5;
      const fineGrain = random.range(-14, 14);
      const value = THREE.MathUtils.clamp(Math.round(225 + broadMottle + fineGrain), 175, 255);
      pixels[index] = value;
      pixels[index + 1] = value;
      pixels[index + 2] = value;
      pixels[index + 3] = 255;
    }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export const landscapeComposerBuilder: BuilderDefinition<LandscapeComposerInput, WorldObject> = defineBuilder(
  {
    id: 'world.landscape-composer',
    name: 'World landscape composer',
    description:
      'Builds terrain and resolves optional trails, houses, forest, and grass through the runtime registry.',
    builderType: BuilderKind.Landscape,
    outputType: ObjectKind.Landscape,
    inputSchema: LandscapeComposerInputSchema,
    build(rawInput, context) {
      const input = LandscapeComposerInputSchema.parse(rawInput, 'landscape-composer.input');
      const landscape = landscapeBuilder.build(input, context.child('landscape'));
      landscape.metadata.builderId = 'world.landscape-composer';
      const registry = context.registry;
      if (!registry) return landscape;
      const features = input.composition;
      if (features.trails?.settings.enabled) {
        const builder = registry.resolve({
          id: features.trails.builderId,
          builderType: BuilderKind.Trail,
          outputType: ObjectKind.Trail,
        });
        builder.build({ landscape, seed: input.seed, ...features.trails.settings }, context.child('trails'));
      }
      if (features.boats?.settings.enabled) {
        const builder = registry.resolve({
          id: features.boats.builderId,
          builderType: BuilderKind.Placement,
          outputType: ObjectKind.BoatFleet,
        });
        builder.build({ landscape, seed: input.seed, ...features.boats.settings }, context.child('boats'));
      }
      if (features.houses?.settings.enabled) {
        const builder = registry.resolve({
          id: features.houses.builderId,
          builderType: BuilderKind.Placement,
          outputType: ObjectKind.House,
        });
        builder.build({ landscape, seed: input.seed, ...features.houses.settings }, context.child('houses'));
      }
      if (features.forest?.settings.enabled) {
        const builder = registry.resolve({
          id: features.forest.builderId,
          builderType: BuilderKind.Vegetation,
          outputType: ObjectKind.Forest,
        });
        builder.build({ landscape, seed: input.seed, ...features.forest.settings }, context.child('forest'));
      }
      if (features.grass?.settings.enabled) {
        const builder = registry.resolve({
          id: features.grass.builderId,
          builderType: BuilderKind.Vegetation,
          outputType: ObjectKind.Grass,
        });
        builder.build({ landscape, seed: input.seed, ...features.grass.settings }, context.child('grass'));
      }
      if (features.city) {
        const citySettings = CitySettingsSchema.parse(
          features.city.settings,
          'landscape-composer.city.settings',
        );
        const builder = registry.resolve({
          id: features.city.builderId,
          builderType: BuilderKind.City,
          outputType: ObjectKind.City,
        });
        builder.build({ landscape, seed: input.seed, ...citySettings }, context.child('city'));
      }
      return landscape;
    },
  },
);
