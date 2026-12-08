import * as THREE from 'three';
import { WorldObject } from '../core/world/world-object';

export class SelectionController {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private currentWorld: WorldObject | undefined;
  private active = true;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.Camera,
    private readonly onSelect: (object: WorldObject | undefined) => void,
  ) {
    canvas.addEventListener('pointerdown', this.pointerDown);
  }

  setWorld(world: WorldObject): void {
    this.currentWorld = world;
    this.onSelect(undefined);
  }
  setEnabled(enabled: boolean): void {
    this.active = enabled;
  }

  pick(clientX: number, clientY: number): WorldObject | undefined {
    if (!this.currentWorld) return undefined;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.currentWorld, true);
    const hit = hits.find(
      (entry) => !entry.object.userData.isAnchorDebug && !entry.object.userData.isSpaceBackdrop,
    );
    if (!hit) return undefined;
    const instanceIds = hit.object.userData.treeObjectIds as string[] | undefined;
    if (hit.instanceId !== undefined && instanceIds?.[hit.instanceId]) {
      const id = instanceIds[hit.instanceId];
      let match: WorldObject | undefined;
      this.currentWorld.traverse((child) => {
        if (child instanceof WorldObject && child.metadata.id === id) match = child;
      });
      if (match) return match;
    }
    let selected: THREE.Object3D | null = hit.object;
    while (selected && !(selected instanceof WorldObject)) selected = selected.parent;
    return selected instanceof WorldObject ? selected : undefined;
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.pointerDown);
  }

  private readonly pointerDown = (event: PointerEvent): void => {
    if (!this.active || event.button !== 0 || event.target !== this.canvas) return;
    const hit = this.pick(event.clientX, event.clientY);
    this.onSelect(hit);
  };
}
