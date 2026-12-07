import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Reflective PBR models opt into a neutral studio without altering existing previews.
export function createPreviewStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  let target: THREE.WebGLRenderTarget | undefined;
  return {
    show(root: THREE.Object3D | undefined): void {
      if (root?.userData.previewStudioEnvironment !== true) {
        scene.environment = null;
        return;
      }
      if (!target) {
        const generator = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        try {
          target = generator.fromScene(room, 0.04);
        } finally {
          room.dispose();
          generator.dispose();
        }
      }
      scene.environment = target.texture;
    },
    dispose(): void {
      scene.environment = null;
      target?.dispose();
      target = undefined;
    },
  };
}
