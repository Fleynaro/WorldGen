import * as THREE from 'three';
import { anchorMesh, type AnchorDebugColor } from '../core/world/anchor';
import { WorldObject } from '../core/world/world-object';

const colors: Record<string, AnchorDebugColor> = {
  terrain: '#8ddb84',
  mountain: '#f28c78',
  clearing: '#f4c95d',
  river: '#4fd1c5',
  trail: '#f4c95d',
  forest: '#8ddb84',
  meadow: '#8ddb84',
  'building-site': '#f28c78',
  'interior-floor': '#4fd1c5',
  'placement-surface': '#f4c95d',
  door: '#f28c78',
  window: '#c0a0f5',
  wall: '#c0a0f5',
  portal: '#4fd1c5',
};

export class AnchorDebugLayer {
  private readonly helperRoot = new THREE.Group();
  private enabled = false;

  constructor(private readonly scene: THREE.Scene) {
    this.helperRoot.name = 'editor:anchor-debug';
    this.helperRoot.renderOrder = 900;
    scene.add(this.helperRoot);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }
  get isEnabled(): boolean {
    return this.enabled;
  }

  rebuild(world: WorldObject | undefined, selection?: WorldObject, selectedAnchorId?: string): void {
    clearGroup(this.helperRoot);
    if ((!this.enabled && !selectedAnchorId) || !world) return;
    world.updateWorldMatrix(true, true);
    const owners: WorldObject[] = [];
    if (selection) owners.push(selection);
    else
      world.traverse((child) => {
        if (child instanceof WorldObject) owners.push(child);
      });
    owners.forEach((owner) => {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      group.matrix.copy(owner.matrixWorld);
      group.matrixWorldNeedsUpdate = true;
      owner.anchors
        .filter((anchor) => this.enabled || anchor.id === selectedAnchorId)
        .forEach((anchor) => {
          const helper = anchorMesh(anchor, colors[anchor.type] ?? '#f4c95d');
          // Scaling indexed geometry would move distant vertices away from their real surface.
          if (anchor.id === selectedAnchorId) {
            if (anchor.shape.kind === 'point' || anchor.shape.kind === 'box')
              helper.scale.multiplyScalar(1.12);
            if (helper instanceof THREE.Mesh && helper.material instanceof THREE.MeshBasicMaterial) {
              helper.material.color.set('#ffffff');
              helper.material.opacity = 1;
            }
          }
          group.add(helper);
        });
      this.helperRoot.add(group);
    });
  }

  dispose(): void {
    this.scene.remove(this.helperRoot);
    disposeGroup(this.helperRoot);
  }
}

function clearGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0]!;
    group.remove(child);
    disposeGroup(child);
  }
}

function disposeGroup(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => material.dispose());
    }
    if (child instanceof THREE.Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  });
}
