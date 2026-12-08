import * as THREE from 'three';
import { disposeRenderResources } from './core/world/dispose-render-resources';
import './builder-lab.css';
import { ObjectKind } from './core/schema/common';
import { createBuildContext } from './core/builders/build-context';
import type { BuilderDefinition } from './core/builders/builder-registry';
import { createDefaultBuilderRegistry } from './core/builders/register-default-builders';
import { WorldObject } from './core/world/world-object';
import { defaultCartInput } from './builders/carts/horse-drawn/cart.schema';
import { defaultCartPlacementSettings } from './builders/carts/placement/cart-placement.schema';
import { defaultBoatPlacementSettings } from './builders/boats/placement/boat-placement.schema';
import { defaultRowboatInput } from './builders/boats/rowboat/rowboat.schema';
import { defaultCloudsInput } from './builders/clouds/clouds.builder';
import { defaultForestSettings } from './builders/forest/forest.schema';
import { defaultGrassSettings } from './builders/grass/grass.schema';
import { defaultHousePlacementSettings } from './builders/house-placement/house-placement.schema';
import { defaultHouseInput } from './builders/house/house.schema';
import {
  defaultInteriorLayout,
  defaultInteriorInput,
} from './builders/interior-layout/interior-layout.schema';
import { defaultLandscapeInput } from './builders/landscape/landscape.schema';
import { landscapeBuilder } from './builders/landscape/landscape.builder';
import { defaultTableInput } from './builders/table/table.schema';
import { defaultTrailSettings } from './builders/trails/trail.schema';
import { defaultTreeInput } from './builders/trees/conifer/tree.schema';
import { defaultSkyInput } from './builders/sky/sky.builder';
import { defaultChairInput } from './builders/furniture/chair/chair.schema';
import { defaultVectorChairInput } from './builders/furniture/vector-chair/vector-chair.schema';
import { createPreviewStudio } from './viewport/preview-studio';
import { defaultBedInput } from './builders/furniture/bed/bed.schema';
import { defaultCabinetInput } from './builders/furniture/cabinet/cabinet.schema';
import { defaultCitySettings } from './builders/city/city.schema';
import { defaultCityRoadSettings } from './builders/city/roads/road-network.schema';
import { defaultCityRoadBridgeInput } from './builders/city/roads/bridge/bridge.schema';
import { defaultCityBuildingSettings } from './builders/city/placement/buildings.schema';
import { defaultInputForArchitecture } from './builders/city/buildings/building-common';
import { defaultCityStreetscapeInput } from './builders/city/streetscape/streetscape.schema';
import { defaultBridgeInput } from './builders/bridges/wooden/bridge.schema';
import { defaultStarfieldInput } from './builders/space/starfield/starfield.schema';
import { defaultEndorInput } from './builders/space/planets/endor/endor.schema';
import { defaultDeathStarInput } from './builders/space/stations/death-star/death-star.schema';
import { defaultStarDestroyerInput } from './builders/space/ships/star-destroyer/star-destroyer.schema';
import { defaultVectorShipInput } from './builders/space/ships/vector-ship/vector-ship.schema';
import { defaultStarWarsSpaceInput } from './builders/space/scene/star-wars.schema';
import { presentationBounds } from './core/world/presentation-bounds';
import { rootLogger } from './core/logging/logger';

type PreviewFixtureName = 'landscape' | 'house' | 'roads' | 'trails';
type PreviewFixtures = Partial<Record<PreviewFixtureName, WorldObject>>;
type PreviewCase = { readonly input: Record<string, unknown>; readonly fixtures: PreviewFixtures };

import { defaultCaveSettings, defaultDungeonInput } from './builders/caves/cave.schema';

const sampleSeed = 7401;
const registry = createDefaultBuilderRegistry();
const builderModules = import.meta.glob<Record<string, unknown>>('./builders/**/*.builder.ts', {
  eager: true,
});
const builderSourceDirectories = new Map<string, string>();
for (const [sourcePath, moduleExports] of Object.entries(builderModules)) {
  const directory = `src/${sourcePath.slice(2, sourcePath.lastIndexOf('/'))}`;
  for (const value of Object.values(moduleExports)) {
    if (typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string')
      builderSourceDirectories.set(value.id, directory);
  }
}
const select = required<HTMLSelectElement>('#builderSelect');
const editor = required<HTMLTextAreaElement>('#parametersInput');
const buildButton = required<HTMLButtonElement>('#buildButton');
const resetButton = required<HTMLButtonElement>('#resetButton');
const status = required<HTMLElement>('#buildStatus');
const stats = required<HTMLDListElement>('#buildStats');
const title = required<HTMLElement>('#captureTitle');
const description = required<HTMLElement>('#captureDescription');
const tags = required<HTMLElement>('#builderTags');
const caption = required<HTMLElement>('#parameterCaption');
const viewportMessage = required<HTMLElement>('#viewportMessage');
const canvas = required<HTMLCanvasElement>('#builderViewport');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const previewStudio = createPreviewStudio(renderer, scene);
window.addEventListener('beforeunload', () => previewStudio.dispose());
scene.background = null;
renderer.setClearColor('#ccd4c7', 1);
scene.add(new THREE.AmbientLight('#ffffff', 0.9));
scene.add(new THREE.HemisphereLight('#fff8e8', '#a0a68c', 1.8));
const keyLight = new THREE.DirectionalLight('#fff4dc', 2.8);
keyLight.position.set(-80, 120, 90);
keyLight.castShadow = false;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -500;
keyLight.shadow.camera.right = 500;
keyLight.shadow.camera.top = 500;
keyLight.shadow.camera.bottom = -500;
keyLight.shadow.camera.far = 1800;
scene.add(keyLight);
keyLight.shadow.bias = -0.00012;
keyLight.shadow.normalBias = 0.035;
const fillLight = new THREE.DirectionalLight('#dbe9f0', 1.2);
fillLight.position.set(90, 60, -100);
scene.add(fillLight);
let grid = new THREE.GridHelper(100, 40, '#68785f', '#7d8c74');
grid.material.transparent = true;
grid.material.opacity = 0.26;
scene.add(grid);

const viewCameras = Array.from({ length: 4 }, () => new THREE.PerspectiveCamera(38, 1, 0.05, 5000));
const viewDirections = [
  new THREE.Vector3(0.16, 0.22, 1),
  new THREE.Vector3(1, 0.16, 0.18),
  new THREE.Vector3(0.02, 1, 0.04),
  new THREE.Vector3(1, 0.72, 1),
];
const viewTargets = viewCameras.map(() => new THREE.Vector3());
let visibleRoot: THREE.Object3D | undefined;
let zoom = 1;
let pointerStart: { x: number; y: number; pointerId: number } | undefined;
let lastBounds = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(12, 8, 12));

for (const definition of registry.list()) {
  const option = document.createElement('option');
  option.value = definition.id;
  option.textContent = `${definition.name} В· ${definition.id}`;
  const screenshotDirectory = builderSourceDirectories.get(definition.id);
  if (!screenshotDirectory) throw new Error(`Could not map builder "${definition.id}" to its source folder.`);
  option.dataset.screenshotDirectory = screenshotDirectory;
  select.append(option);
}

function createBaseLandscape(seed = sampleSeed): WorldObject {
  return landscapeBuilder.build(
    { ...defaultLandscapeInput, seed, width: 180, terrainResolution: 48 },
    createBuildContext(seed, 'builder-lab-fixture-landscape', registry),
  );
}

function createBaseCityLandscape(seed = sampleSeed): WorldObject {
  return landscapeBuilder.build(
    {
      ...defaultLandscapeInput,
      seed,
      width: 240,
      terrainResolution: 48,
      mountainHeight: 4,
      mountainCount: 1,
      clearingCount: 2,
      riverCount: 0,
      hillAmplitude: 0.6,
      detailAmplitude: 0.12,
    },
    createBuildContext(seed, 'builder-lab-fixture-city-landscape', registry),
  );
}

function createBaseCityRoads(seed = sampleSeed): {
  readonly landscape: WorldObject;
  readonly roads: WorldObject;
} {
  const landscape = createBaseCityLandscape(seed);
  const roads = registry
    .require('city.roads')
    .build(
      { landscape, seed, ...defaultCityRoadSettings, footprint: 220, roadComplexity: 1 },
      createBuildContext(seed, 'builder-lab-fixture-city-roads', registry),
    );
  return { landscape, roads };
}

function createBaseHouse(seed = sampleSeed): WorldObject {
  return registry.require<typeof defaultHouseInput, WorldObject>('house.cabin').build(
    {
      ...defaultHouseInput,
      seed,
      interiorLayout: {
        ...defaultInteriorLayout,
        tableCount: 0,
        chairCount: 0,
        bedCount: 0,
        cabinetCount: 0,
      },
    },
    createBuildContext(seed, 'builder-lab-fixture-house', registry),
  );
}

function makePreviewCase(builderId: string): PreviewCase {
  const seed = sampleSeed;
  switch (builderId) {
    case 'space.starfield':
      return { input: { ...defaultStarfieldInput, seed }, fixtures: {} };
    case 'space.planet.endor':
      return { input: { ...defaultEndorInput, seed }, fixtures: {} };
    case 'space.station.death-star':
      return { input: { ...defaultDeathStarInput, seed }, fixtures: {} };
    case 'space.ship.star-destroyer':
      return { input: { ...defaultStarDestroyerInput, seed }, fixtures: {} };
    case 'space.ship.vector':
      return { input: { ...defaultVectorShipInput, seed }, fixtures: {} };
    case 'world.star-wars-space':
      return { input: { ...defaultStarWarsSpaceInput, seed }, fixtures: {} };
    case 'caves.dungeon':
      return { input: { ...defaultDungeonInput, seed }, fixtures: {} };
    case 'caves.network': {
      const landscape = landscapeBuilder.build(
        {
          ...defaultLandscapeInput,
          seed,
          width: 240,
          terrainResolution: 64,
          riverCount: 0,
          clearingCount: 1,
        },
        createBuildContext(seed, 'builder-lab-fixture-caves', registry),
      );
      return {
        input: { landscape: { $fixture: 'landscape' }, seed, ...defaultCaveSettings, count: 1, mazeSize: 3 },
        fixtures: { landscape },
      };
    }
    case 'landscape.terrain':
      return { input: { ...defaultLandscapeInput, seed, width: 180, terrainResolution: 48 }, fixtures: {} };
    case 'world.landscape-composer':
      return {
        input: {
          ...defaultLandscapeInput,
          seed,
          profile: 'woodland-retreat',
          width: 180,
          terrainResolution: 48,
          composition: {
            trails: { builderId: 'trail.network', settings: { ...defaultTrailSettings, trailCount: 2 } },
            caves: {
              builderId: 'caves.network',
              settings: { ...defaultCaveSettings, count: 1, mazeSize: 3 },
            },
            boats: {
              builderId: 'placement.river-boats',
              settings: { ...defaultBoatPlacementSettings, boatCount: 1 },
            },
            houses: {
              builderId: 'placement.houses',
              settings: { ...defaultHousePlacementSettings, houseCount: 1 },
            },
            forest: {
              builderId: 'forest.distribution',
              settings: { ...defaultForestSettings, treeCount: 24 },
            },
            grass: { builderId: 'grass.biome-aware', settings: { ...defaultGrassSettings, density: 0.2 } },
          },
        },
        fixtures: {},
      };
    case 'trail.network':
      return {
        input: { landscape: { $fixture: 'landscape' }, seed, ...defaultTrailSettings, trailCount: 2 },
        fixtures: { landscape: createBaseLandscape(seed) },
      };
    case 'forest.distribution':
      return {
        input: { landscape: { $fixture: 'landscape' }, seed, ...defaultForestSettings, treeCount: 24 },
        fixtures: { landscape: createBaseLandscape(seed) },
      };
    case 'grass.biome-aware':
      return {
        input: { landscape: { $fixture: 'landscape' }, seed, ...defaultGrassSettings, density: 0.2 },
        fixtures: { landscape: createBaseLandscape(seed) },
      };
    case 'tree.conifer.procedural':
      return { input: { ...defaultTreeInput, seed }, fixtures: {} };
    case 'house.cabin':
      return { input: { ...defaultHouseInput, seed }, fixtures: {} };
    case 'placement.houses':
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          seed,
          ...defaultHousePlacementSettings,
          houseCount: 1,
        },
        fixtures: { landscape: createBaseLandscape(seed) },
      };
    case 'table.wooden':
      return { input: { ...defaultTableInput, seed }, fixtures: {} };
    case 'interior-layout.default':
      return {
        input: { ...defaultInteriorInput, house: { $fixture: 'house' }, seed },
        fixtures: { house: createBaseHouse(seed) },
      };
    case 'environment.sky':
      return { input: { ...defaultSkyInput, seed }, fixtures: {} };
    case 'environment.clouds':
      return { input: { ...defaultCloudsInput, seed, cloudCount: 3 }, fixtures: {} };
    case 'cart.horse-drawn':
      return { input: { ...defaultCartInput, seed }, fixtures: {} };
    case 'placement.trail-carts': {
      const landscape = createBaseLandscape(seed);
      const trails = registry
        .require('trail.network')
        .build(
          { landscape, seed, ...defaultTrailSettings, trailCount: 3 },
          createBuildContext(seed, 'builder-lab-fixture-trails', registry),
        );
      return {
        input: { trails: { $fixture: 'trails' }, seed, ...defaultCartPlacementSettings, cartCount: 1 },
        fixtures: { landscape, trails },
      };
    }
    case 'boat.rowboat':
      return { input: { ...defaultRowboatInput, seed }, fixtures: {} };
    case 'bridge.wooden':
      return { input: { ...defaultBridgeInput, seed }, fixtures: {} };
    case 'city.metropolis':
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          seed,
          ...defaultCitySettings,
          footprint: 220,
          buildingDensity: 0.35,
          roadComplexity: 1,
          urbanScale: 'town',
        },
        fixtures: { landscape: createBaseCityLandscape(seed) },
      };
    case 'city.roads': {
      const fixture = createBaseCityLandscape(seed);
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          seed,
          ...defaultCityRoadSettings,
          footprint: 220,
          roadComplexity: 1,
        },
        fixtures: { landscape: fixture },
      };
    }
    case 'city.road-bridge':
      return { input: { ...defaultCityRoadBridgeInput, seed }, fixtures: {} };
    case 'city.buildings': {
      const fixture = createBaseCityRoads(seed);
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          roads: { $fixture: 'roads' },
          seed,
          ...defaultCityBuildingSettings,
          density: 0.35,
        },
        fixtures: { landscape: fixture.landscape, roads: fixture.roads },
      };
    }
    case 'city.streetscape': {
      const fixture = createBaseCityRoads(seed);
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          roads: { $fixture: 'roads' },
          ...defaultCityStreetscapeInput,
          seed,
        },
        fixtures: { landscape: fixture.landscape, roads: fixture.roads },
      };
    }
    case 'city.house':
      return { input: { ...defaultInputForArchitecture('detached-house', seed) }, fixtures: {} };
    case 'city.apartments':
      return { input: { ...defaultInputForArchitecture('apartments', seed) }, fixtures: {} };
    case 'city.office-tower':
      return { input: { ...defaultInputForArchitecture('office-tower', seed) }, fixtures: {} };
    case 'city.skyscraper':
      return { input: { ...defaultInputForArchitecture('skyscraper', seed) }, fixtures: {} };
    case 'city.business-center':
      return { input: { ...defaultInputForArchitecture('business-center', seed) }, fixtures: {} };
    case 'city.theater':
      return { input: { ...defaultInputForArchitecture('theater', seed) }, fixtures: {} };
    case 'city.civic-center':
      return { input: { ...defaultInputForArchitecture('civic-center', seed) }, fixtures: {} };
    case 'city.warehouse':
      return { input: { ...defaultInputForArchitecture('warehouse', seed) }, fixtures: {} };
    case 'placement.river-boats':
      return {
        input: {
          landscape: { $fixture: 'landscape' },
          seed,
          ...defaultBoatPlacementSettings,
          boatCount: 1,
        },
        fixtures: { landscape: createBaseLandscape(seed) },
      };
    case 'furniture.chair':
      return { input: { ...defaultChairInput, seed }, fixtures: {} };
    case 'furniture.chair.vector':
      return { input: { ...defaultVectorChairInput, seed }, fixtures: {} };
    case 'furniture.bed':
      return { input: { ...defaultBedInput, seed }, fixtures: {} };
    case 'furniture.cabinet':
      return { input: { ...defaultCabinetInput, seed }, fixtures: {} };
    default:
      throw new RangeError(`No builder-lab fixture is configured for "${builderId}".`);
  }
}

function fixturesToTokens(input: unknown, fixtures: PreviewFixtures): unknown {
  if (input === fixtures.landscape) return { $fixture: 'landscape' };
  if (input === fixtures.house) return { $fixture: 'house' };
  if (input === fixtures.roads) return { $fixture: 'roads' };
  if (input === fixtures.trails) return { $fixture: 'trails' };
  if (Array.isArray(input)) return input.map((item) => fixturesToTokens(item, fixtures));
  if (typeof input !== 'object' || input === null) return input;
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, fixturesToTokens(value, fixtures)]),
  );
}

function resolveFixtureTokens(input: unknown, fixtures: PreviewFixtures): unknown {
  if (Array.isArray(input)) return input.map((item) => resolveFixtureTokens(item, fixtures));
  if (typeof input !== 'object' || input === null) return input;
  const values = input as Record<string, unknown>;
  if (Object.keys(values).length === 1 && typeof values.$fixture === 'string') {
    const fixture = fixtures[values.$fixture as PreviewFixtureName];
    if (!fixture) throw new RangeError(`Unknown or unavailable preview fixture "${values.$fixture}".`);
    return fixture;
  }
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, resolveFixtureTokens(value, fixtures)]),
  );
}

function disposeVisibleRoot(): void {
  previewStudio.show(undefined);
  if (!visibleRoot) return;
  scene.remove(visibleRoot);
  disposeRenderResources(visibleRoot);
  visibleRoot = undefined;
}

function describeObject(object: THREE.Object3D): {
  meshes: number;
  instances: number;
  vertices: number;
  anchors: number;
  methods: number;
} {
  const summary = { meshes: 0, instances: 0, vertices: 0, anchors: 0, methods: 0 };
  object.traverse((node) => {
    if (node instanceof WorldObject) {
      summary.anchors += node.anchors.length;
      summary.methods += node.methods.size;
    }
    if (node instanceof THREE.Mesh) {
      summary.meshes++;
      summary.vertices += node.geometry.getAttribute('position')?.count ?? 0;
      if (node instanceof THREE.InstancedMesh) summary.instances += node.count;
    }
  });
  return summary;
}

function renderStats(object: THREE.Object3D, summary: ReturnType<typeof describeObject>): void {
  stats.replaceChildren();
  const rows: readonly [string, string | number][] = [
    ['Object type', object instanceof WorldObject ? object.metadata.objectType : 'group'],
    ['Meshes', summary.meshes],
    ['Instances', summary.instances],
    ['Vertices', summary.vertices.toLocaleString('en-US')],
    ['Anchors', summary.anchors],
    ['Methods', summary.methods],
  ];
  for (const [label, value] of rows) {
    const wrapper = document.createElement('div');
    const term = document.createElement('dt');
    const result = document.createElement('dd');
    term.textContent = label;
    result.textContent = String(value);
    wrapper.append(term, result);
    stats.append(wrapper);
  }
}

function showParameters(values: unknown): void {
  caption.replaceChildren();
  const entries: [string, string][] = [];
  const visit = (value: unknown, prefix: string, depth: number): void => {
    if (entries.length >= 18 || depth > 2) return;
    if (Array.isArray(value)) {
      entries.push([prefix, JSON.stringify(value)]);
      return;
    }
    if (typeof value === 'object' && value !== null) {
      const object = value as Record<string, unknown>;
      if (typeof object.$fixture === 'string') return;
      for (const [key, item] of Object.entries(object))
        visit(item, prefix ? `${prefix}.${key}` : key, depth + 1);
      return;
    }
    entries.push([prefix, String(value)]);
  };
  visit(values, '', 0);
  for (const [key, value] of entries) {
    const chip = document.createElement('span');
    chip.className = 'parameter-chip';
    const name = document.createElement('b');
    name.textContent = `${key}=`;
    chip.append(name, document.createTextNode(value));
    caption.append(chip);
  }
}

function frameObject(object: THREE.Object3D): void {
  object.updateWorldMatrix(true, true);
  lastBounds = presentationBounds(object);
  if (lastBounds.isEmpty())
    lastBounds.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(12, 8, 12));
  const size = lastBounds.getSize(new THREE.Vector3());
  const center = lastBounds.getCenter(new THREE.Vector3());
  const radius = Math.max(size.length() / 2, 1);
  const isSky = object instanceof WorldObject && object.metadata.objectType === ObjectKind.Sky;
  const isSpace =
    object instanceof WorldObject &&
    [
      ObjectKind.Starfield,
      ObjectKind.Planet,
      ObjectKind.SpaceStation,
      ObjectKind.Spacecraft,
      ObjectKind.SpaceScene,
    ].some((kind) => kind === object.metadata.objectType);
  renderer.setClearColor(isSpace ? '#03060d' : '#ccd4c7', 1);
  const distance = isSky ? 28 : (radius / Math.sin(THREE.MathUtils.degToRad(19))) * 1.05;
  const target = isSky ? new THREE.Vector3() : center;
  const clipDistance = isSky ? 1200 : Math.max(distance * 10, 500);
  for (const [index, camera] of viewCameras.entries()) {
    camera.near = 0.05;
    camera.far = clipDistance;
    camera.fov = 38;
    camera.position.copy(target).addScaledVector(viewDirections[index]!, distance / zoom);
    if (index === 2) camera.up.set(0, 0, -1);
    else camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    viewTargets[index]!.copy(target);
  }
  const gridSize = Math.max(size.x, size.z, 40) * 1.4;
  scene.remove(grid);
  grid.geometry.dispose();
  const gridMaterial = Array.isArray(grid.material) ? grid.material : [grid.material];
  gridMaterial.forEach((material) => material.dispose());
  grid = new THREE.GridHelper(gridSize, 40, '#68785f', '#7d8c74');
  const materials = Array.isArray(grid.material) ? grid.material : [grid.material];
  materials.forEach((material) => {
    material.transparent = true;
    material.opacity = 0.26;
  });
  grid.position.y = lastBounds.min.y;
  grid.visible = !isSpace;
  scene.add(grid);
}

function paint(): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 1 || height < 1) return;
  renderer.setSize(width, height, false);
  const pixelWidth = canvas.width;
  const pixelHeight = canvas.height;
  const halfWidth = Math.floor(pixelWidth / 2);
  const halfHeight = Math.floor(pixelHeight / 2);
  const viewports = [
    { x: 0, y: halfHeight, width: halfWidth, height: pixelHeight - halfHeight },
    { x: halfWidth, y: halfHeight, width: pixelWidth - halfWidth, height: pixelHeight - halfHeight },
    { x: 0, y: 0, width: halfWidth, height: halfHeight },
    { x: halfWidth, y: 0, width: pixelWidth - halfWidth, height: halfHeight },
  ];
  renderer.setScissorTest(true);
  viewports.forEach((viewport, index) => {
    renderer.setViewport(viewport.x, viewport.y, viewport.width, viewport.height);
    renderer.setScissor(viewport.x, viewport.y, viewport.width, viewport.height);
    viewCameras[index]!.aspect = viewport.width / viewport.height;
    viewCameras[index]!.updateProjectionMatrix();
    renderer.render(scene, viewCameras[index]!);
  });
  renderer.setScissorTest(false);
}

function showError(error: unknown): void {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  status.dataset.state = 'error';
  status.textContent = message;
  viewportMessage.textContent = `BUILDER PREVIEW FAILED\n\n${message}`;
  viewportMessage.hidden = false;
  rootLogger.error({ builderId: select.value, error: message }, 'Builder-lab preview failed');
}

function renderMetadata(definition: BuilderDefinition): void {
  title.textContent = definition.name;
  description.textContent = definition.description;
  tags.replaceChildren();
  for (const value of [definition.id, definition.builderType, definition.outputType]) {
    const tag = document.createElement('span');
    tag.textContent = value;
    tags.append(tag);
  }
}

function buildPreview(rawText = editor.value, previewCase = makePreviewCase(select.value)): void {
  disposeVisibleRoot();
  viewportMessage.hidden = true;
  stats.replaceChildren();
  status.removeAttribute('data-state');
  status.textContent = 'Building previewвЂ¦';
  const definition = registry.require(select.value);
  renderMetadata(definition);
  try {
    const editorInput: unknown = JSON.parse(rawText);
    const input = resolveFixtureTokens(editorInput, previewCase.fixtures);
    const seedValue =
      typeof input === 'object' && input !== null
        ? Number((input as Record<string, unknown>).seed)
        : sampleSeed;
    const seed = Number.isFinite(seedValue) ? seedValue : sampleSeed;
    const output = definition.build(
      input as never,
      createBuildContext(seed, `builder-lab/${definition.id}`, registry),
    );
    let displayRoot: THREE.Object3D = output;
    if (
      output.metadata.objectType !== 'cave' &&
      previewCase.fixtures.landscape &&
      (output === previewCase.fixtures.landscape ||
        output.parent === previewCase.fixtures.landscape ||
        (previewCase.fixtures.trails && output.parent === previewCase.fixtures.trails))
    ) {
      displayRoot = previewCase.fixtures.landscape;
    } else if (
      previewCase.fixtures.house &&
      (output === previewCase.fixtures.house || output.parent === previewCase.fixtures.house)
    ) {
      displayRoot = previewCase.fixtures.house;
    }
    if (displayRoot.parent) displayRoot.removeFromParent();
    visibleRoot = displayRoot;
    scene.add(displayRoot);
    previewStudio.show(displayRoot);
    zoom = 1;
    frameObject(displayRoot);
    const summary = describeObject(output);
    renderStats(output, summary);
    showParameters(editorInput);
    status.textContent = `Built ${output.metadata.displayName} В· ${summary.meshes} meshes В· ${summary.anchors} anchors`;
    viewportMessage.hidden = true;
  } catch (error) {
    showError(error);
  }
}

function resetParameters(): void {
  try {
    const previewCase = makePreviewCase(select.value);
    editor.value = JSON.stringify(fixturesToTokens(previewCase.input, previewCase.fixtures), null, 2);
    buildPreview(editor.value, previewCase);
  } catch (error) {
    showError(error);
  }
}

select.addEventListener('change', resetParameters);
buildButton.addEventListener('click', () => buildPreview(editor.value));
resetButton.addEventListener('click', resetParameters);
canvas.addEventListener('pointerdown', (event) => {
  pointerStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!pointerStart || !visibleRoot || pointerStart.pointerId !== event.pointerId) return;
  visibleRoot.rotation.y += (event.clientX - pointerStart.x) * 0.008;
  visibleRoot.rotation.x = THREE.MathUtils.clamp(
    visibleRoot.rotation.x + (event.clientY - pointerStart.y) * 0.006,
    -0.6,
    0.6,
  );
  pointerStart = { ...pointerStart, x: event.clientX, y: event.clientY };
});
const endDrag = (): void => {
  pointerStart = undefined;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom * (event.deltaY > 0 ? 1.1 : 0.91), 0.25, 4);
    if (visibleRoot) frameObject(visibleRoot);
  },
  { passive: false },
);
window.addEventListener('resize', paint);

select.value = 'tree.conifer.procedural';
resetParameters();
function animate(): void {
  paint();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required builder-lab element was not found: ${selector}`);
  return element;
}
