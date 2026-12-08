import * as THREE from 'three';
import { WorldObject } from '../core/world/world-object';
import { ObjectKind } from '../core/schema/common';

export type WorldRenderer = {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  setWorldRoot(root: THREE.Object3D | undefined): void;
  setTerrainViewDistance(radius: number, chunkSize: number): void;
  resize(): void;
  render(delta: number): void;
  dispose(): void;
};

export function createRenderer(canvas: HTMLCanvasElement): WorldRenderer {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bed0ca');
  scene.fog = new THREE.FogExp2('#bed0ca', 0.0017);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);
  camera.position.set(28, 88, 142);
  camera.lookAt(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const ambient = new THREE.HemisphereLight('#f1f5ef', '#687760', 2.6);
  scene.add(ambient);
  const sunlight = new THREE.DirectionalLight('#fff3dc', 3.6);
  sunlight.position.set(-145, 175, 120);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -230;
  sunlight.shadow.camera.right = 230;
  sunlight.shadow.camera.top = 230;
  sunlight.shadow.camera.bottom = -230;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 500;
  sunlight.shadow.bias = -0.00015;
  sunlight.shadow.normalBias = 0.025;
  scene.add(sunlight);
  scene.add(sunlight.target);
  let skyParent: THREE.Object3D | undefined;
  let cloudParent: THREE.Object3D | undefined;
  let isSpace = false;
  let driftingObjects: THREE.Object3D[] = [];

  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
    renderer.setSize(innerWidth, innerHeight);
  };
  window.addEventListener('resize', resize);

  return {
    scene,
    camera,
    renderer,
    setWorldRoot(root) {
      // Orbital scenes use a directional sun and very little ambient fill, without terrestrial fog.
      const space = root instanceof WorldObject && root.metadata.objectType === ObjectKind.SpaceScene;
      isSpace = space;
      sunlight.target.position.set(0, 0, 0);
      scene.background = new THREE.Color(space ? '#010308' : '#bed0ca');
      scene.fog = space ? null : new THREE.FogExp2('#bed0ca', 0.0017);
      ambient.intensity = space ? 0.28 : 2.6;
      ambient.color.set(space ? '#b8d4ff' : '#f1f5ef');
      ambient.groundColor.set(space ? '#253655' : '#687760');
      sunlight.intensity = space ? 3.2 : 3.6;
      sunlight.castShadow = !space;
      sunlight.position.set(-145, 175, 120);
      camera.far = space ? 12000 : 1400;
      camera.updateProjectionMatrix();
      skyParent = root?.getObjectByName('world:sky-dome')?.parent ?? undefined;
      cloudParent = root?.children.find((object) => object instanceof WorldObject && object.metadata.objectType === ObjectKind.Clouds);
      driftingObjects = [];
      root?.traverse((object) => {
        if (object.userData.drift !== undefined && !object.userData.isAnchorDebug)
          driftingObjects.push(object);
      });
    },
    setTerrainViewDistance(radius, chunkSize) {
      const distance = Math.max(350, (radius + 0.5) * chunkSize);
      camera.far = Math.max(1400, distance * 2.5);
      camera.updateProjectionMatrix();
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 1.7 / distance;
    },
    resize,
    render(delta) {
      if (!isSpace) {
        sunlight.target.position.set(camera.position.x, 0, camera.position.z);
        sunlight.position.copy(sunlight.target.position).add(new THREE.Vector3(-145, 175, 120));
        if (cloudParent) {
          cloudParent.position.x = camera.position.x;
          cloudParent.position.z = camera.position.z;
        }
      }
      if (skyParent) skyParent.position.copy(camera.position);
      for (const object of driftingObjects) {
        if (!object.parent) continue;
        object.position.x += Number(object.userData.drift) * Math.min(delta, 0.05);
        if (object.position.x > 780) object.position.x = -780;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
