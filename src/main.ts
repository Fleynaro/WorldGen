import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const mapCanvas = document.querySelector<HTMLCanvasElement>('#minimap')!;
const mapCtx = mapCanvas.getContext('2d')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfd8d2');
scene.fog = new THREE.FogExp2('#bfd8d2', 0.00225);

const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 950);
camera.position.set(3, 19, 88);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.85));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

scene.add(new THREE.HemisphereLight('#eef6ee', '#60775c', 2.05));
const sun = new THREE.DirectionalLight('#fff0d5', 3.4);
sun.position.set(-110, 160, 85);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -170;
sun.shadow.camera.right = 170;
sun.shadow.camera.top = 170;
sun.shadow.camera.bottom = -170;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.bias = -0.00012;
sun.shadow.normalBias = 0.025;
scene.add(sun);

const WORLD_SIZE = 640;
const LAKE_X = -118;
const LAKE_Z = -62;
const HOME_X = 12;
const HOME_Z = 26;
const clamp = THREE.MathUtils.clamp;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function heightAt(x: number, z: number): number {
  const rolling = 2.1 * Math.sin(x * 0.023) + 2.7 * Math.cos(z * 0.018) + 1.25 * Math.sin((x + z) * 0.031);
  const ridge = 19 * Math.exp(-(((x + 168) ** 2) / 6400 + ((z + 185) ** 2) / 19000));
  const distantHill = 13 * Math.exp(-(((x - 180) ** 2) / 18000 + ((z + 155) ** 2) / 7500));
  const lowland = -6 * Math.exp(-(((x + 50) ** 2) / 19000 + ((z + 125) ** 2) / 12000));
  const lakeBasin = -14 * Math.exp(-(((x - LAKE_X) ** 2) / 1250 + ((z - LAKE_Z) ** 2) / 800));
  const homeMeadow = -3.2 * Math.exp(-(((x - HOME_X) ** 2) / 900 + ((z - HOME_Z) ** 2) / 600));
  const edge = smoothstep(240, 320, Math.max(Math.abs(x), Math.abs(z)));
  return (rolling + ridge + distantHill + lowland + lakeBasin + homeMeadow) * (1 - edge) + 15 * edge;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createTerrain(): void {
  const segments = 220;
  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const low = new THREE.Color('#718e70');
  const meadow = new THREE.Color('#a7ae7b');
  const high = new THREE.Color('#d3cbb0');
  const summit = new THREE.Color('#e4e3d3');
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = heightAt(x, z);
    position.setY(i, y);
    const variation = Math.sin(x * 0.073 + z * 0.038) * 0.035 + Math.cos(z * 0.081 - x * 0.045) * 0.025;
    if (y < 2) color.copy(low).lerp(meadow, smoothstep(-7, 7, y));
    else if (y < 13) color.copy(meadow).lerp(high, smoothstep(3, 22, y));
    else color.copy(high).lerp(summit, smoothstep(14, 29, y));
    color.offsetHSL(0, 0, variation);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  const terrain = new THREE.Mesh(geometry, material);
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  scene.add(terrain);
}

function createLake(): void {
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(32, 64),
    new THREE.MeshPhysicalMaterial({ color: '#87b8b5', roughness: 0.16, metalness: 0.06, clearcoat: 0.8, clearcoatRoughness: 0.14, transparent: true, opacity: 0.91 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE_X, -1.7, LAKE_Z);
  water.receiveShadow = true;
  scene.add(water);
  const shore = new THREE.Mesh(
    new THREE.RingGeometry(31.2, 33.8, 64),
    new THREE.MeshStandardMaterial({ color: '#c0bd91', roughness: 1, side: THREE.DoubleSide }),
  );
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(LAKE_X, -1.15, LAKE_Z);
  scene.add(shore);
}

const dummy = new THREE.Object3D();
function createForest(): void {
  const rng = seededRandom(1987);
  const count = 1550;
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.36, 1, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#624c38', roughness: 1 });
  const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const layerGeos = [new THREE.ConeGeometry(1, 1.45, 7), new THREE.ConeGeometry(0.78, 1.35, 7), new THREE.ConeGeometry(0.58, 1.15, 7)];
  const layerMats = [
    new THREE.MeshStandardMaterial({ color: '#536f59', roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: '#617c61', roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: '#71896a', roughness: 1 }),
  ];
  const layers = layerGeos.map((geo, i) => new THREE.InstancedMesh(geo, layerMats[i], count));
  let placed = 0;
  for (let attempt = 0; attempt < count * 1.65 && placed < count; attempt++) {
    const x = (rng() - 0.5) * (WORLD_SIZE - 48);
    const z = (rng() - 0.5) * (WORLD_SIZE - 48);
    const y = heightAt(x, z);
    if (y > 22 || y < -2 || Math.hypot(x - HOME_X, z - HOME_Z) < 35) continue;
    const lakeDistance = Math.hypot((x - LAKE_X) * 0.86, z - LAKE_Z);
    if (lakeDistance < 37) continue;
    // A winding meadow leaves long views over the cabin and the approach path.
    const meadowCurve = 51 + 11 * Math.sin(z * 0.018);
    if (Math.abs(x - meadowCurve) < 15 && z > -125 && z < 110) continue;
    const scale = 0.8 + rng() * 1.35;
    const trunkHeight = 3.5 * scale;
    const rotation = rng() * Math.PI * 2;
    dummy.position.set(x, y + trunkHeight / 2, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.set(0.85 * scale, trunkHeight, 0.85 * scale);
    dummy.updateMatrix();
    trunk.setMatrixAt(placed, dummy.matrix);
    for (let layer = 0; layer < layers.length; layer++) {
      dummy.position.set(x, y + 2.15 * scale + layer * 1.45 * scale + 1.05 * scale, z);
      dummy.rotation.set(0, rotation + layer * 0.47, 0);
      const layerScale = [1.22, 0.92, 0.69][layer]! * scale;
      dummy.scale.set(layerScale, [3.5, 3.35, 3.05][layer]! * scale, layerScale);
      dummy.updateMatrix();
      layers[layer]!.setMatrixAt(placed, dummy.matrix);
    }
    placed++;
  }
  trunk.count = placed;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  scene.add(trunk);
  for (const layer of layers) {
    layer.count = placed;
    layer.castShadow = true;
    layer.receiveShadow = true;
    scene.add(layer);
  }

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rock = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#888d7c', roughness: 0.95 }), 115);
  for (let i = 0; i < 115; i++) {
    const x = (rng() - 0.5) * 530;
    const z = (rng() - 0.5) * 530;
    const s = 0.45 + rng() * 1.5;
    dummy.position.set(x, heightAt(x, z) + s * 0.34, z);
    dummy.rotation.set(rng() * 0.5, rng() * Math.PI, rng() * 0.4);
    dummy.scale.set(s * 1.4, s * 0.72, s);
    dummy.updateMatrix();
    rock.setMatrixAt(i, dummy.matrix);
  }
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}

const wood = new THREE.MeshStandardMaterial({ color: '#9a6948', roughness: 0.87 });
const darkWood = new THREE.MeshStandardMaterial({ color: '#634c3d', roughness: 0.9 });
const trim = new THREE.MeshStandardMaterial({ color: '#ddd0b2', roughness: 0.78 });
const roofMat = new THREE.MeshStandardMaterial({ color: '#66554c', roughness: 0.88 });
const glass = new THREE.MeshStandardMaterial({ color: '#f2c777', emissive: '#ba7837', emissiveIntensity: 0.48, roughness: 0.32 });
function box(parent: THREE.Object3D, material: THREE.Material, size: [number, number, number], at: [number, number, number], cast = true): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function createCabin(): void {
  const x = HOME_X;
  const z = HOME_Z;
  const ground = heightAt(x, z);
  const cabin = new THREE.Group();
  cabin.position.set(x, ground, z);
  scene.add(cabin);
  box(cabin, darkWood, [15, 0.65, 12], [0, 0.35, 0]);
  box(cabin, wood, [14, 5.6, 11], [0, 3.25, 0]);
  // Gable end triangles, with the ridge running along the length of the roof.
  const gable = new THREE.Shape();
  gable.moveTo(-7, 0); gable.lineTo(7, 0); gable.lineTo(0, 4.7); gable.closePath();
  const gableGeo = new THREE.ShapeGeometry(gable);
  const frontGable = new THREE.Mesh(gableGeo, wood);
  frontGable.position.set(x, ground + 5.7, z + 5.51);
  frontGable.castShadow = true;
  scene.add(frontGable);
  const backGable = new THREE.Mesh(gableGeo, wood);
  backGable.position.set(x, ground + 5.7, z - 5.51);
  backGable.rotation.y = Math.PI;
  scene.add(backGable);
  const roofSide = new THREE.BoxGeometry(8.65, 0.38, 13.6);
  const leftRoof = new THREE.Mesh(roofSide, roofMat);
  leftRoof.position.set(x - 4.05, ground + 8.02, z);
  leftRoof.rotation.z = -0.61;
  leftRoof.castShadow = true;
  scene.add(leftRoof);
  const rightRoof = new THREE.Mesh(roofSide, roofMat);
  rightRoof.position.set(x + 4.05, ground + 8.02, z);
  rightRoof.rotation.z = 0.61;
  rightRoof.castShadow = true;
  scene.add(rightRoof);
  box(cabin, darkWood, [0.55, 8.5, 0.6], [0, 4.05, 0]);
  // Deep red brick chimney and cap.
  const chimneyMat = new THREE.MeshStandardMaterial({ color: '#986f5d', roughness: 1 });
  box(cabin, chimneyMat, [1.35, 4.7, 1.3], [-4.5, 8.3, -2.4]);
  box(cabin, darkWood, [1.7, 0.3, 1.65], [-4.5, 10.7, -2.4]);
  // Recessed front door and warm window panes.
  box(cabin, darkWood, [2.3, 3.65, 0.24], [0, 2.28, 5.62]);
  box(cabin, new THREE.MeshStandardMaterial({ color: '#73543f', roughness: 0.82 }), [1.75, 3.25, 0.14], [0, 2.24, 5.79]);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), new THREE.MeshStandardMaterial({ color: '#d6b56b', metalness: 0.62, roughness: 0.3 }));
  knob.position.set(0.54, 2.16, 5.89);
  cabin.add(knob);
  for (const wx of [-4.3, 4.3]) {
    box(cabin, trim, [2.6, 2.35, 0.25], [wx, 3.6, 5.58]);
    box(cabin, glass, [1.98, 1.73, 0.15], [wx, 3.64, 5.77]);
    box(cabin, trim, [0.13, 1.85, 0.08], [wx, 3.64, 5.88], false);
    box(cabin, trim, [2.06, 0.13, 0.08], [wx, 3.64, 5.88], false);
    box(cabin, darkWood, [3.1, 0.22, 0.9], [wx, 2.33, 5.85]);
  }
  // Porch, posts and warm lanterns.
  box(cabin, wood, [10.6, 0.38, 2.9], [0, 0.72, 7.05]);
  for (const px of [-4.7, 4.7]) box(cabin, trim, [0.24, 3.8, 0.24], [px, 2.5, 8.2]);
  box(cabin, darkWood, [11, 0.3, 0.32], [0, 4.48, 8.2]);
  for (const lx of [-5.7, 5.7]) {
    const lantern = new THREE.PointLight('#ffc681', 13, 13, 2);
    lantern.position.set(x + lx, ground + 3.15, z + 5.92);
    scene.add(lantern);
    box(cabin, darkWood, [0.62, 0.7, 0.48], [lx, 3.12, 5.95]);
    box(cabin, glass, [0.39, 0.45, 0.32], [lx, 3.12, 6.21], false);
  }
  // A short timber fence and a worn footpath to the valley.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(cabin, trim, [0.14, 1.05, 0.14], [side * 9.5, 0.72, 7 + i * 2.35]);
    box(cabin, wood, [0.18, 0.18, 10.5], [side * 9.5, 1.0, 11.8]);
    box(cabin, wood, [0.18, 0.18, 10.5], [side * 9.5, 1.48, 11.8]);
  }
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, ground + 0.09, z + 9),
    new THREE.Vector3(x - 2, groundAt(x - 2, z + 23) + 0.08, z + 23),
    new THREE.Vector3(x - 5, groundAt(x - 5, z + 40) + 0.08, z + 40),
    new THREE.Vector3(x - 3, groundAt(x - 3, z + 62) + 0.08, z + 62),
    new THREE.Vector3(x + 3, groundAt(x + 3, z + 84) + 0.08, z + 84),
  ]);
  const path = new THREE.Mesh(new THREE.TubeGeometry(curve, 65, 2.4, 7, false), new THREE.MeshStandardMaterial({ color: '#a58d68', roughness: 1 }));
  path.receiveShadow = true;
  scene.add(path);
}

function groundAt(x: number, z: number): number { return heightAt(x, z); }

function createClouds(): THREE.Group[] {
  const rng = seededRandom(312);
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 15; i++) {
    const group = new THREE.Group();
    const puffs = 4 + Math.floor(rng() * 4);
    for (let j = 0; j < puffs; j++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(1, 14, 10),
        new THREE.MeshStandardMaterial({ color: '#f2f2e9', roughness: 1, flatShading: true }),
      );
      const s = 2.3 + rng() * 3.3;
      puff.position.set((j - puffs / 2) * 3.8, rng() * 1.9, (rng() - 0.5) * 4);
      puff.scale.set(s * 1.45, s * 0.55, s);
      group.add(puff);
    }
    group.position.set((rng() - 0.5) * 580, 72 + rng() * 34, (rng() - 0.5) * 580);
    group.userData.speed = 0.8 + rng() * 1.2;
    scene.add(group);
    clouds.push(group);
  }
  return clouds;
}

createTerrain();
createLake();
createForest();
createCabin();
const clouds = createClouds();

// A soft sun disc sits low over the western ridge.
const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(13, 48),
  new THREE.MeshBasicMaterial({ color: '#fff1c8', transparent: true, opacity: 0.68, fog: false, side: THREE.DoubleSide }),
);
sunDisc.position.set(-230, 106, -255);
sunDisc.lookAt(camera.position);
scene.add(sunDisc);

const keys = new Set<string>();
let isFlying = false;
let pointerLocked = false;
let yaw = 0;
let pitch = -0.18;
let velocity = new THREE.Vector3();
let currentSpeed = 0;
let toastTimer = 0;
const hero = document.querySelector<HTMLElement>('#hero')!;
const app = document.querySelector<HTMLElement>('#app')!;
const hud = document.querySelector<HTMLElement>('#flightHud')!;
const crosshair = document.querySelector<HTMLElement>('#crosshair')!;
const flightHint = document.querySelector<HTMLElement>('#flightHint')!;
const altitudeLabel = document.querySelector<HTMLElement>('#altitude')!;
const flightAltitudeLabel = document.querySelector<HTMLElement>('#flightAltitude')!;
const speedLabel = document.querySelector<HTMLElement>('#flightSpeed')!;
const coordsLabel = document.querySelector<HTMLElement>('#coordinates')!;
const toast = document.querySelector<HTMLElement>('#toast')!;

function showToast(message: string): void {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2400);
}

function beginFlight(): void {
  isFlying = true;
  app.classList.add('is-flying');
  hero.setAttribute('aria-hidden', 'true');
  hud.hidden = false;
  flightHint.hidden = false;
  crosshair.hidden = false;
  camera.position.set(HOME_X, heightAt(HOME_X, HOME_Z) + 8, HOME_Z + 26);
  yaw = 0;
  pitch = -0.12;
  velocity.set(0, 0, 0);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  requestLock();
}

function endFlight(): void {
  isFlying = false;
  app.classList.remove('is-flying');
  hero.removeAttribute('aria-hidden');
  hud.hidden = true;
  flightHint.hidden = true;
  crosshair.hidden = true;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  camera.position.set(3, 19, 88);
  yaw = 0;
  pitch = -0.18;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

function requestLock(): void {
  if (!isFlying) return;
  void canvas.requestPointerLock();
}

document.querySelector('#flyButton')!.addEventListener('click', beginFlight);
canvas.addEventListener('click', requestLock);
document.querySelector('#controlsToggle')!.addEventListener('click', () => {
  showToast('WASD — лететь · Пробел / Ctrl — выше и ниже · Shift — ускорение');
});
document.querySelector('#soundButton')!.addEventListener('click', () => showToast('В этой тихой долине звука пока нет'));

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  flightHint.classList.toggle('is-locked', pointerLocked);
  if (!pointerLocked && isFlying) showToast('Нажми на мир, чтобы снова захватить мышь · Esc — домой');
});
document.addEventListener('mousemove', (event) => {
  if (!pointerLocked || !isFlying) return;
  yaw -= event.movementX * 0.00205;
  pitch = clamp(pitch - event.movementY * 0.00175, -Math.PI * 0.49, Math.PI * 0.49);
});
document.addEventListener('keydown', (event) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === 'Escape' && isFlying) endFlight();
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

const mapSize = 640;
function drawMap(): void {
  mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
  mapCtx.fillStyle = '#718a6d';
  mapCtx.fillRect(0, 0, 180, 112);
  const cell = 8;
  for (let x = 0; x < 180; x += cell) {
    for (let y = 0; y < 112; y += cell) {
      const wx = (x / 180 - 0.5) * mapSize;
      const wz = (y / 112 - 0.5) * mapSize;
      const h = heightAt(wx, wz);
      if (h > 11) mapCtx.fillStyle = '#a8aa8a';
      else if (h > 4) mapCtx.fillStyle = '#91a078';
      else mapCtx.fillStyle = ((Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0) ? '#778f6d' : '#7e9472';
      mapCtx.fillRect(x, y, cell + 0.5, cell + 0.5);
    }
  }
  const lakeX = (LAKE_X / mapSize + 0.5) * 180;
  const lakeY = (LAKE_Z / mapSize + 0.5) * 112;
  mapCtx.fillStyle = '#86b7b3';
  mapCtx.beginPath(); mapCtx.ellipse(lakeX, lakeY, 10, 7, 0, 0, Math.PI * 2); mapCtx.fill();
  const homeX = (HOME_X / mapSize + 0.5) * 180;
  const homeY = (HOME_Z / mapSize + 0.5) * 112;
  mapCtx.fillStyle = '#f1d7a5';
  mapCtx.fillRect(homeX - 2.5, homeY - 2.5, 5, 5);
  const worldX = clamp((camera.position.x / mapSize + 0.5) * 180, 3, 177);
  const worldY = clamp((camera.position.z / mapSize + 0.5) * 112, 3, 109);
  mapCtx.strokeStyle = 'rgba(255,255,255,.62)';
  mapCtx.lineWidth = 1;
  mapCtx.beginPath(); mapCtx.moveTo(worldX, worldY); mapCtx.lineTo(worldX + Math.sin(yaw) * 8, worldY + Math.cos(yaw) * 8); mapCtx.stroke();
  mapCtx.fillStyle = '#fff'; mapCtx.beginPath(); mapCtx.arc(worldX, worldY, 2.6, 0, Math.PI * 2); mapCtx.fill();
}

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const wish = new THREE.Vector3();
const frame = () => {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.045);
  const time = clock.elapsedTime;
  clouds.forEach((cloud) => {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 360) cloud.position.x = -360;
  });
  if (isFlying) {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    forward.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    wish.set(0, 0, 0);
    if (keys.has('KeyW') || keys.has('ArrowUp')) wish.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) wish.sub(right);
    if (keys.has('Space') || keys.has('KeyE')) wish.y += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ')) wish.y -= 1;
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const maxSpeed = sprint ? 78 : 35;
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(maxSpeed);
    velocity.lerp(wish, 1 - Math.exp(-3.5 * dt));
    if (wish.lengthSq() === 0) velocity.multiplyScalar(Math.exp(-2.2 * dt));
    camera.position.addScaledVector(velocity, dt);
    camera.position.x = clamp(camera.position.x, -315, 315);
    camera.position.z = clamp(camera.position.z, -315, 315);
    const floor = heightAt(camera.position.x, camera.position.z) + 2.2;
    camera.position.y = Math.max(camera.position.y, floor);
    currentSpeed = velocity.length();
    const altitude = Math.max(0, Math.round(camera.position.y - heightAt(camera.position.x, camera.position.z)));
    altitudeLabel.textContent = String(altitude).padStart(2, '0');
    flightAltitudeLabel.textContent = String(altitude).padStart(3, '0');
    speedLabel.textContent = String(Math.round(currentSpeed * 3.6));
    const n = Math.round((camera.position.z + 320) / 10);
    const e = Math.round((camera.position.x + 320) / 10);
    coordsLabel.textContent = `${String(n).padStart(2, '0')}° ${String(e).padStart(2, '0')}′ N  ·  ${String(e + 11).padStart(2, '0')}° ${String(n + 7).padStart(2, '0')}′ E`;
  } else {
    camera.position.y = 19 + Math.sin(time * 0.25) * 0.18;
    camera.lookAt(4, 9, 20);
  }
  drawMap();
  renderer.render(scene, camera);
};
frame();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.85));
  renderer.setSize(innerWidth, innerHeight);
});
