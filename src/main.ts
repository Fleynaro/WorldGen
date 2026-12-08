import * as THREE from 'three';
import { disposeRenderResources } from './core/world/dispose-render-resources';
import { ObjectKind } from './core/schema/common';
import { createBuildContext } from './core/builders/build-context';
import { createDefaultBuilderRegistry } from './core/builders/register-default-builders';
import { WorldObject } from './core/world/world-object';
import { AnchorDebugLayer } from './viewport/anchor-debug-layer';
import { createRenderer } from './viewport/create-renderer';
import { FlightController, type FlightState } from './viewport/flight-controller';
import { SelectionController } from './viewport/selection-controller';
import { renderObjectInspector, renderWorldOverview, type InspectorElements } from './ui/inspector';
import { defaultStarWarsSpaceInput } from './builders/space/scene/star-wars.schema';
import { createDefaultWorldInput } from './world/default-world';
import type { WorldProfile } from './world/world-profile';
import { LandscapeChunkStreamer } from './world/landscape-chunk-streamer';
import { landscapeHeightAt } from './builders/landscape/landscape.builder';
import { getCaveVolumes, resolveCaveFlight } from './builders/caves/cave-access';
import type { CavePlan } from './builders/caves/cave-plan';
import type { LandscapeComposerInput } from './builders/landscape/landscape.builder';
import { rootLogger } from './core/logging/logger';
import { setupLogViewer } from './ui/log-viewer';
import { setupModelGallery } from './ui/model-gallery';
import { defaultSkyInput, skyBuilder } from './builders/sky/sky.builder';
import { defaultCloudsInput, cloudsBuilder } from './builders/clouds/clouds.builder';
import { defaultTreeInput, type TreeBuilderInput } from './builders/trees/conifer/tree.schema';
import './style.css';

const get = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required editor element was not found: ${selector}`);
  return element;
};

const app = get<HTMLElement>('#app');
const canvas = get<HTMLCanvasElement>('#world');
const seedInput = get<HTMLInputElement>('#seedInput');
const seasonSelect = get<HTMLSelectElement>('#seasonSelect');
const worldProfileSelect = get<HTMLSelectElement>('#worldProfileSelect');
const profileDescription = get<HTMLElement>('#profileDescription');
const natureSettings = get<HTMLElement>('#natureSettings');
const citySettings = get<HTMLElement>('#citySettings');
const spaceSettings = get<HTMLElement>('#spaceSettings');
const endorRadius = get<HTMLInputElement>('#endorRadius');
const stationRadius = get<HTMLInputElement>('#stationRadius');
const shipLength = get<HTMLInputElement>('#shipLength');
const forestCountInput = get<HTMLInputElement>('#forestCount');
const houseCountInput = get<HTMLInputElement>('#houseCount');
const trailCountInput = get<HTMLInputElement>('#trailCount');
const caveCountInput = get<HTMLInputElement>('#caveCount');
const cityFootprintInput = get<HTMLInputElement>('#cityFootprint');
const cityDensityInput = get<HTMLInputElement>('#cityDensity');
const roadComplexityInput = get<HTMLInputElement>('#roadComplexity');
const generateButton = get<HTMLButtonElement>('#generateButton');
const renderDistance = get<HTMLInputElement>('#renderDistance');
const chunkSettings = get<HTMLElement>('#chunkSettings');
const chunkCounter = get<HTMLElement>('#chunkCounter');
const flyButton = get<HTMLButtonElement>('#flyButton');
const anchorsButton = get<HTMLButtonElement>('#anchorsToggle');
const flightHud = get<HTMLElement>('#flightHud');
const flightHint = get<HTMLElement>('#flightHint');
const crosshair = get<HTMLElement>('#crosshair');
const buildStatus = get<HTMLElement>('#buildStatus');
const objectCounter = get<HTMLElement>('#objectCounter');
const altitudeValue = get<HTMLElement>('#altitudeValue');
const speedValue = get<HTMLElement>('#speedValue');
const toast = get<HTMLElement>('#toast');
const viewportResolution = get<HTMLElement>('#viewportResolution');
const inspectorElements: InspectorElements = {
  title: get('#inspectorTitle'),
  description: get('#inspectorDescription'),
  objectType: get('#objectTypeTag'),
  builderId: get('#builderTag'),
  content: get('#inspectorContent'),
  copyButton: get('#copyObjectButton'),
  focusButton: get('#focusObjectButton'),
};

const registry = createDefaultBuilderRegistry();
const editor = createRenderer(canvas);
const flight = new FlightController(editor.camera, canvas);
const caveLight = new THREE.PointLight('#fff0d6', 0, 19, 2);
editor.scene.add(caveLight);
const anchors = new AnchorDebugLayer(editor.scene);
let activeWorld: WorldObject | undefined;
let streamer: LandscapeChunkStreamer | undefined;
let selectedObject: WorldObject | undefined;
let selectionOutline: THREE.Group | undefined;
let selectedAnchorId: string | undefined;
let copyCount = 0;
let toastTimer = 0;
const selection = new SelectionController(canvas, editor.camera, (object) => setSelection(object));
const frameTimer = new THREE.Timer();
frameTimer.connect(document);

function showToast(message: string): void {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2500);
}

function setSelection(object: WorldObject | undefined): void {
  selectedObject = object;
  selectedAnchorId = undefined;
  if (object) renderObjectInspector(inspectorElements, object, registry, undefined, toggleAnchorHighlight);
  else renderWorldOverview(inspectorElements, registry, countWorldObjects(activeWorld));
  rebuildSelectionOutline();
  anchors.rebuild(activeWorld, anchors.isEnabled ? selectedObject : undefined, selectedAnchorId);
}

function rebuildSelectionOutline(): void {
  if (selectionOutline) {
    selectionOutline.parent?.remove(selectionOutline);
    selectionOutline.traverse((child) => {
      if (child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
    selectionOutline = undefined;
  }
  if (!selectedObject) return;
  selectedObject.updateWorldMatrix(true, true);
  const inverse = selectedObject.matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  const geometryBounds = new THREE.Box3();
  const selectionBounds = selectedObject.userData.selectionBounds as [number, number, number] | undefined;
  if (selectionBounds)
    bounds.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(...selectionBounds));
  else
    selectedObject.traverse((child) => {
      const geometry =
        child instanceof THREE.Mesh && !(child instanceof THREE.InstancedMesh) ? child.geometry : undefined;
      if (!geometry) return;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox) return;
      geometryBounds.copy(geometry.boundingBox);
      const relative = inverse.clone().multiply(child.matrixWorld);
      for (const x of [geometryBounds.min.x, geometryBounds.max.x]) {
        for (const y of [geometryBounds.min.y, geometryBounds.max.y]) {
          for (const z of [geometryBounds.min.z, geometryBounds.max.z])
            bounds.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(relative));
        }
      }
    });
  if (bounds.isEmpty()) return;
  const size = bounds.getSize(new THREE.Vector3());
  const boxGeometry = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(Math.max(size.x, 0.1), Math.max(size.y, 0.1), Math.max(size.z, 0.1)),
  );
  const material = new THREE.LineBasicMaterial({
    color: '#d5df9d',
    transparent: true,
    opacity: 0.9,
    depthTest: false,
  });
  const lines = new THREE.LineSegments(boxGeometry, material);
  lines.renderOrder = 950;
  selectionOutline = new THREE.Group();
  selectionOutline.name = 'editor:selection-outline';
  selectionOutline.position.copy(bounds.getCenter(new THREE.Vector3()));
  selectionOutline.add(lines);
  selectedObject.add(selectionOutline);
}

function toggleAnchorHighlight(anchorId: string): void {
  selectedAnchorId = selectedAnchorId === anchorId ? undefined : anchorId;
  if (selectedObject)
    renderObjectInspector(
      inspectorElements,
      selectedObject,
      registry,
      selectedAnchorId,
      toggleAnchorHighlight,
    );
  anchors.rebuild(activeWorld, anchors.isEnabled ? selectedObject : undefined, selectedAnchorId);
}

function countWorldObjects(root: WorldObject | undefined): number {
  if (!root) return 0;
  let count = 0;
  root.traverse((object) => {
    if (object instanceof WorldObject) count++;
  });
  return count;
}

function updateStreamingView(): void {
  if (!streamer) return;
  const distance = streamer.viewDistance;
  editor.camera.far = Math.max(1250, distance * 2.8);
  editor.camera.updateProjectionMatrix();
  if (editor.scene.fog instanceof THREE.FogExp2)
    editor.scene.fog.density = 0.85 / Math.max(160, distance);
}

function regenerate(): void {
  if (flight.isActive) flight.leave();
  generateButton.disabled = true;
  buildStatus.textContent = 'GENERATING WORLD';
  window.setTimeout(() => {
    try {
      const seedValue = Number(seedInput.value);
      const seed = Number.isFinite(seedValue) ? Math.trunc(seedValue) : 1987;
      rootLogger.info({ seed }, 'Starting world generation');
      seedInput.value = String(seed);
      const profile = worldProfileSelect.value as WorldProfile;
      let nextWorld: WorldObject;
      let nextStreamer: LandscapeChunkStreamer | undefined;
      if (profile === 'star-wars-space') {
        nextWorld = registry
          .resolve({ id: 'world.star-wars-space', outputType: ObjectKind.SpaceScene })
          .build(
            {
              ...defaultStarWarsSpaceInput,
              seed,
              endorRadius: Number(endorRadius.value),
              stationRadius: Number(stationRadius.value),
              shipLength: Number(shipLength.value),
            },
            createBuildContext(seed, 'world', registry),
          );
      } else {
        const defaults = createDefaultWorldInput(
          seed,
          seasonSelect.value as LandscapeComposerInput['season'],
          profile,
        );
        const composition = {
          ...defaults.composition,
          ...(defaults.composition.trails
            ? {
                trails: {
                  ...defaults.composition.trails,
                  settings: {
                    ...defaults.composition.trails.settings,
                    trailCount: Number(trailCountInput.value),
                  },
                },
              }
            : {}),
          ...(defaults.composition.houses
            ? {
                houses: {
                  ...defaults.composition.houses,
                  settings: {
                    ...defaults.composition.houses.settings,
                    houseCount: Number(houseCountInput.value),
                  },
                },
              }
            : {}),
          ...(defaults.composition.caves
            ? {
                caves: {
                  ...defaults.composition.caves,
                  settings: {
                    ...defaults.composition.caves.settings,
                    enabled: Number(caveCountInput.value) > 0,
                    count: Math.max(1, Number(caveCountInput.value)),
                  },
                },
              }
            : {}),
          ...(defaults.composition.forest
            ? {
                forest: {
                  ...defaults.composition.forest,
                  settings: {
                    ...defaults.composition.forest.settings,
                    treeCount: Number(forestCountInput.value),
                  },
                },
              }
            : {}),
          ...(defaults.composition.city
            ? {
                city: {
                  ...defaults.composition.city,
                  settings: {
                    ...defaults.composition.city.settings,
                    footprint: Number(cityFootprintInput.value),
                    buildingDensity: Number(cityDensityInput.value),
                    roadComplexity: Number(roadComplexityInput.value),
                  },
                },
              }
            : {}),
        };
        const input: LandscapeComposerInput = {
          ...defaults,
          composition,
        };
        nextStreamer = new LandscapeChunkStreamer(input, registry, Number(renderDistance.value), {
          beforeUnload(chunk) {
            for (let node: THREE.Object3D | null = selectedObject ?? null; node; node = node.parent) {
              if (node === chunk) {
                setSelection(undefined);
                break;
              }
            }
          },
        });
        nextWorld = nextStreamer.root;
        nextWorld.add(
          skyBuilder.build(
            { ...defaultSkyInput, seed },
            createBuildContext(seed, 'environment-sky', registry),
          ),
        );
        nextWorld.add(
          cloudsBuilder.build(
            { ...defaultCloudsInput, seed: seed + defaultCloudsInput.seed },
            createBuildContext(seed, 'environment-clouds', registry),
          ),
        );
      }
      const isSpace = nextWorld.metadata.objectType === ObjectKind.SpaceScene;
      if (activeWorld) {
        setSelection(undefined);
        editor.scene.remove(activeWorld);
        streamer?.dispose();
        disposeObjectTree(activeWorld);
      }
      streamer = nextStreamer;
      activeWorld = nextWorld;
      editor.setWorldRoot(activeWorld);
      editor.scene.add(activeWorld);
      flight.setSpaceMode(isSpace);
      flight.setStreamingMode(Boolean(streamer));
      updateStreamingView();
      if (isSpace) {
        const pose = nextWorld.userData.presentationCamera as {
          position: [number, number, number];
          target: [number, number, number];
        };
        editor.camera.position.set(...pose.position);
        editor.camera.lookAt(...pose.target);
      } else {
        // Regeneration starts a fresh seed at its origin, not at the old camera's remote chunk.
        editor.camera.position.set(28, 88, 142);
        editor.camera.lookAt(0, 0, 0);
      }
      chunkCounter.textContent = streamer ? streamer.status : '';
      buildStatus.textContent = 'WORLD READY';
      rootLogger.info({ seed, objectCount: countWorldObjects(activeWorld) }, 'World generation completed');
      objectCounter.textContent = `${countWorldObjects(activeWorld)} OBJECTS`;
      viewportResolution.textContent = `${innerWidth} × ${innerHeight}`;
      selection.setWorld(activeWorld);
      anchors.rebuild(activeWorld);
      showToast(`World regenerated from seed ${seed}`);
    } catch (error) {
      rootLogger.error({ err: error }, 'World generation failed');
      buildStatus.textContent = 'GENERATION FAILED';
      showToast(error instanceof Error ? error.message : 'World generation failed.');
    } finally {
      generateButton.disabled = false;
    }
  }, 0);
}

function disposeObjectTree(root: THREE.Object3D): void {
  disposeRenderResources(root);
}

function toggleFlight(): void {
  if (flight.isActive) {
    flight.leave();
    return;
  }
  if (!activeWorld) return;
  // Enter free flight from the current orbital camera instead of teleporting to a ground origin.
  if (activeWorld.metadata.objectType === ObjectKind.SpaceScene) {
    const position = editor.camera.position.clone();
    flight.enter(position, position.clone().add(editor.camera.getWorldDirection(new THREE.Vector3())));
    return;
  }
  if (streamer) {
    const position = editor.camera.position.clone();
    const height = streamer.heightAt(position.x, position.z);
    if (height !== undefined) position.y = Math.max(position.y, height + 2.5);
    flight.enter(position, position.clone().add(editor.camera.getWorldDirection(new THREE.Vector3())));
    return;
  }
  let house: WorldObject | undefined;
  activeWorld.traverse((object) => {
    if (
      object instanceof WorldObject &&
      object.metadata.objectType === ObjectKind.House &&
      object.metadata.builderId === 'house.cabin' &&
      !house
    )
      house = object;
  });
  const target = house
    ? house.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 2.5, 0))
    : new THREE.Vector3(0, 0, 0);
  const position = target.clone().add(new THREE.Vector3(13, 7, 24));
  flight.enter(position, target);
}

function exploreCaves(): void {
  if (!activeWorld || activeWorld.metadata.objectType !== ObjectKind.Landscape) return;
  const landscape = streamer?.landscapeAt(editor.camera.position.x, editor.camera.position.z) ?? activeWorld;
  const cave = landscape.children.find(
    (child): child is WorldObject =>
      child instanceof WorldObject && child.metadata.objectType === ObjectKind.Cave,
  );
  const plan = (cave?.userData.cavePlans as CavePlan[] | undefined)?.[0];
  if (!plan) {
    showToast('Generate a woodland world with caves first.');
    return;
  }
  const entry = plan.chambers[plan.entrance]!;
  const edge = plan.passages.find(([a, b]) => a === plan.entrance || b === plan.entrance);
  const next = edge ? plan.chambers[edge[0] === plan.entrance ? edge[1] : edge[0]]! : entry;
  landscape.updateWorldMatrix(true, false);
  flight.enter(
    landscape.localToWorld(new THREE.Vector3(...entry.center)),
    landscape.localToWorld(new THREE.Vector3(...next.center)),
  );
  showToast('Explore with WASD. Space ascends; Q descends.');
}

function updateFlightState(state: FlightState): void {
  app.classList.toggle('is-flying', state.active);
  flightHud.hidden = !state.active;
  crosshair.hidden = !state.active;
  flightHint.hidden = !state.active;
  flightHint.classList.toggle('is-locked', state.pointerLocked);
  selection.setEnabled(!state.active);
  altitudeValue.textContent = String(Math.round(state.altitude)).padStart(3, '0');
  speedValue.textContent = String(Math.round(state.speed));
  if (!state.active) anchors.rebuild(activeWorld, anchors.isEnabled ? selectedObject : undefined);
}

function toggleAnchors(): void {
  const enabled = !anchors.isEnabled;
  anchors.setEnabled(enabled);
  anchorsButton.setAttribute('aria-pressed', String(enabled));
  anchorsButton.querySelector('strong')!.textContent = enabled ? 'HIDE ANCHORS' : 'SHOW ANCHORS';
  anchors.rebuild(activeWorld, selectedObject, selectedAnchorId);
}

function copySelection(): void {
  if (!selectedObject || !activeWorld) return;
  if (streamer && selectedObject.metadata.objectType === ObjectKind.Landscape) {
    showToast('Landscape chunks are generated by world coordinates and cannot be copied.');
    return;
  }
  if (selectedObject.metadata.objectType === ObjectKind.Cave) {
    showToast('Cave networks are terrain-bound. Regenerate the landscape to create more.');
    return;
  }
  const copiedName = selectedObject.metadata.displayName;
  copyCount++;
  selectedObject.updateWorldMatrix(true, false);
  const worldMatrix = selectedObject.matrixWorld.clone();
  const duplicate =
    selectedObject.metadata.objectType === ObjectKind.Tree &&
    !selectedObject.children.some((child) => child instanceof THREE.Mesh)
      ? registry.resolve({ id: 'tree.conifer.procedural', outputType: ObjectKind.Tree }).build(
          {
            ...defaultTreeInput,
            seed: selectedObject.metadata.seed + copyCount,
            species: String(selectedObject.properties.species) as TreeBuilderInput['species'],
            height: Number(selectedObject.properties.height),
            trunkThickness: Number(selectedObject.properties.trunkThickness),
            canopyDensity: Number(selectedObject.properties.canopyDensity),
            branchDensity: Number(selectedObject.properties.branchDensity),
            branchSpread: Number(selectedObject.properties.branchSpread),
            foliageColor: String(selectedObject.properties.foliageColor),
            barkColor: String(selectedObject.properties.barkColor),
          },
          createBuildContext(selectedObject.metadata.seed + copyCount, `tree-copy-${copyCount}`, registry),
        )
      : selectedObject.deepCopy(`copy-${copyCount}`);
  worldMatrix.decompose(duplicate.position, duplicate.quaternion, duplicate.scale);
  // Copies belong to their current tile and are unloaded with its procedural objects.
  const owner = streamer?.landscapeAt(duplicate.position.x, duplicate.position.z) ?? activeWorld;
  owner.updateWorldMatrix(true, false);
  duplicate.position.copy(owner.worldToLocal(duplicate.position.clone()));
  owner.add(duplicate);
  objectCounter.textContent = `${countWorldObjects(activeWorld)} OBJECTS`;
  setSelection(duplicate);
  showToast(`Copied ${copiedName}`);
}

function focusSelection(): void {
  if (selectedObject) flight.focus(selectedObject);
}

get<HTMLButtonElement>('#randomSeedButton').addEventListener('click', () => {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  seedInput.value = String(values[0]! % 1000000);
});
generateButton.addEventListener('click', regenerate);
flyButton.addEventListener('click', toggleFlight);
get<HTMLButtonElement>('#exploreCaves').addEventListener('click', exploreCaves);
get<HTMLButtonElement>('#anchorsToggle').addEventListener('click', toggleAnchors);
get<HTMLButtonElement>('#copyObjectButton').addEventListener('click', copySelection);
get<HTMLButtonElement>('#focusObjectButton').addEventListener('click', focusSelection);
get<HTMLButtonElement>('#closeInspector').addEventListener('click', () => setSelection(undefined));
canvas.addEventListener('pointerdown', (event) => {
  if (!flight.isActive || event.button !== 0) return;
  const hit = selection.pick(event.clientX, event.clientY);
  if (!hit) return;
  flight.leave();
  setSelection(hit);
});
canvas.addEventListener('click', () => {
  if (flight.isActive && !flight.isPointerLocked) flight.requestPointerLock();
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const syncRangeOutput = (input: HTMLInputElement, outputId: string): void => {
  const output = get<HTMLOutputElement>(outputId);
  output.value = input.value;
  output.textContent = input.value;
};
renderDistance.addEventListener('input', () => {
  syncRangeOutput(renderDistance, '#renderDistanceValue');
  streamer?.setRadius(Number(renderDistance.value));
  if (streamer) updateStreamingView();
});
forestCountInput.addEventListener('input', () => syncRangeOutput(forestCountInput, '#forestCountValue'));
houseCountInput.addEventListener('input', () => syncRangeOutput(houseCountInput, '#houseCountValue'));
trailCountInput.addEventListener('input', () => syncRangeOutput(trailCountInput, '#trailCountValue'));
caveCountInput.addEventListener('input', () => syncRangeOutput(caveCountInput, '#caveCountValue'));
cityFootprintInput.addEventListener('input', () =>
  syncRangeOutput(cityFootprintInput, '#cityFootprintValue'),
);
cityDensityInput.addEventListener('input', () => syncRangeOutput(cityDensityInput, '#cityDensityValue'));
roadComplexityInput.addEventListener('input', () =>
  syncRangeOutput(roadComplexityInput, '#roadComplexityValue'),
);

for (const input of [endorRadius, stationRadius, shipLength]) {
  input.addEventListener('input', () => syncRangeOutput(input, '#' + input.id + 'Value'));
}

function updateProfileControls(profile: WorldProfile): void {
  chunkSettings.hidden = profile === 'star-wars-space';
  natureSettings.hidden = profile !== 'woodland-retreat';
  spaceSettings.hidden = profile !== 'star-wars-space';
  seasonSelect.disabled = profile === 'star-wars-space';
  citySettings.hidden = profile !== 'small-town' && profile !== 'city';
  const descriptions: Record<WorldProfile, string> = {
    'open-meadow': 'A quiet open landscape with gentle terrain and broad grassy clearings.',
    'woodland-retreat':
      'A quiet woodland with trails, cottages, rivers, and explorable underground cave networks.',
    'small-town': 'A compact, low-rise town with curving streets, homes, shops, and civic places.',
    'star-wars-space':
      'A cinematic orbital encounter with Endor, the Death Star and an Imperial Star Destroyer.',
    city: 'A layered metropolitan skyline with rings, boulevards, interchanges, bridges, and varied districts.',
  };
  profileDescription.textContent = descriptions[profile];
  if (profile === 'small-town' || profile === 'city') {
    cityFootprintInput.value = profile === 'small-town' ? '240' : '400';
    cityDensityInput.value = '0.65';
    roadComplexityInput.value = profile === 'small-town' ? '2' : '3';
    syncRangeOutput(cityFootprintInput, '#cityFootprintValue');
    syncRangeOutput(cityDensityInput, '#cityDensityValue');
    syncRangeOutput(roadComplexityInput, '#roadComplexityValue');
  }
}

worldProfileSelect.addEventListener('change', () =>
  updateProfileControls(worldProfileSelect.value as WorldProfile),
);
updateProfileControls(worldProfileSelect.value as WorldProfile);

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const isTextInput = target instanceof HTMLInputElement || target instanceof HTMLSelectElement;
  if (isTextInput || (target instanceof HTMLElement && target.closest('dialog[open]'))) return;
  if (event.code === 'KeyF') {
    event.preventDefault();
    toggleFlight();
  }
  if (event.code === 'KeyG') {
    event.preventDefault();
    toggleAnchors();
  }
});

flight.setOnChange(updateFlightState);
setupLogViewer();
setupModelGallery(registry);
rootLogger.info({ configuredLevel: rootLogger.level }, 'WorldGen editor initialized');
renderWorldOverview(inspectorElements, registry, 0);
regenerate();

function animate(timestamp: number): void {
  requestAnimationFrame(animate);
  frameTimer.update(timestamp);
  const delta = Math.min(frameTimer.getDelta(), 0.05);
  const camera = editor.camera.position;
  const modalOpen = Boolean(document.querySelector('dialog[open]'));
  // Only the current window is materialized. New tiles are generated nearest-first
  // in separate frame turns; no complete world is allocated during regeneration.
  if (streamer && !modalOpen) {
    if (streamer.update(camera.x, camera.z, timestamp)) {
      objectCounter.textContent = `${countWorldObjects(activeWorld)} OBJECTS`;
      chunkCounter.textContent = streamer.status;
      anchors.rebuild(activeWorld, anchors.isEnabled ? selectedObject : undefined, selectedAnchorId);
      if (!selectedObject) renderWorldOverview(inspectorElements, registry, countWorldObjects(activeWorld));
    }
  }
  const landscape = activeWorld?.metadata.objectType === ObjectKind.Landscape && !streamer ? activeWorld : undefined;
  const hasCaves = landscape && getCaveVolumes(landscape).length > 0;
  flight.update(
    delta,
    (x, z) => streamer ? streamer.heightAt(x, z) : landscape ? landscapeHeightAt(landscape, x, z) : undefined,
    streamer ? (from, to) => streamer!.resolveFlight(from, to)
      : landscape && hasCaves ? (from, to) => resolveCaveFlight(landscape, from, to) : undefined,
  );
  caveLight.position.copy(camera);
  const ground = streamer ? streamer.heightAt(camera.x, camera.z) : landscape ? landscapeHeightAt(landscape, camera.x, camera.z) : undefined;
  caveLight.intensity = ground !== undefined && camera.y < ground ? 75 : 0;
  if (!modalOpen) editor.render(delta);
}
requestAnimationFrame(animate);

window.addEventListener('beforeunload', () => {
  streamer?.dispose();
  if (activeWorld) disposeObjectTree(activeWorld);
  frameTimer.dispose();
  flight.dispose();
  selection.dispose();
  anchors.dispose();
  editor.dispose();
});

window.addEventListener('resize', () => {
  viewportResolution.textContent = `${innerWidth} × ${innerHeight}`;
});
