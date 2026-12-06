import * as THREE from 'three';

export type WorldRenderer = {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  scene.add(new THREE.HemisphereLight('#e6f0eb', '#526858', 2.1));
  const sunlight = new THREE.DirectionalLight('#fff0d4', 3.15);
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
    resize,
    render(delta) {
      const sky = scene.getObjectByName('world:sky-dome')?.parent;
      if (sky) sky.position.copy(camera.position);
      scene.traverse((object) => {
        if (object.userData.drift === undefined || !object.parent || object.userData.isAnchorDebug) return;
        object.position.x += Number(object.userData.drift) * Math.min(delta, 0.05);
        if (object.position.x > 780) object.position.x = -780;
      });
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
    },
  };
}
