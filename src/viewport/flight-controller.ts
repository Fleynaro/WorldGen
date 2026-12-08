import * as THREE from 'three';
import type { WorldObject } from '../core/world/world-object';

export type FlightState = {
  readonly active: boolean;
  readonly pointerLocked: boolean;
  readonly altitude: number;
  readonly speed: number;
};

export class FlightController {
  private readonly keys = new Set<string>();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly desiredVelocity = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private yaw = 0;
  private pitch = -0.1;
  private active = false;
  private spaceMode = false;
  private streamingMode = false;

  setStreamingMode(enabled: boolean): void {
    this.streamingMode = enabled;
  }

  setSpaceMode(enabled: boolean): void {
    this.spaceMode = enabled;
  }
  private pointerLocked = false;
  private onChange: (state: FlightState) => void = () => undefined;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
  ) {
    document.addEventListener('keydown', this.keyDown);
    document.addEventListener('keyup', this.keyUp);
    document.addEventListener('mousemove', this.mouseMove);
    document.addEventListener('pointerlockchange', this.pointerLockChange);
    window.addEventListener('blur', this.clearKeys);
  }

  setOnChange(callback: (state: FlightState) => void): void {
    this.onChange = callback;
  }

  enter(position: THREE.Vector3, lookAt: THREE.Vector3): void {
    this.active = true;
    const direction = lookAt.clone().sub(position).normalize();
    this.yaw = Math.atan2(-direction.x, -direction.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
    this.camera.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    void this.canvas.requestPointerLock().catch(() => undefined);
    this.emit(0, 0);
  }

  leave(): void {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.emit(0, 0);
  }

  requestPointerLock(): void {
    if (this.active && document.pointerLockElement !== this.canvas)
      void this.canvas.requestPointerLock().catch(() => undefined);
  }

  get isActive(): boolean {
    return this.active;
  }
  get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  update(
    delta: number,
    terrainHeightAt: (x: number, z: number) => number | undefined,
    resolvePosition?: (from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3,
  ): void {
    if (!this.active) return;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.forward.set(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.desiredVelocity.set(0, 0, 0);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.desiredVelocity.add(this.forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.desiredVelocity.sub(this.forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.desiredVelocity.add(this.right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.desiredVelocity.sub(this.right);
    if (this.keys.has('Space') || this.keys.has('KeyE')) this.desiredVelocity.y += 1;
    if (this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyQ'))
      this.desiredVelocity.y -= 1;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const currentGround = terrainHeightAt(this.camera.position.x, this.camera.position.z);
    const underground = currentGround !== undefined && this.camera.position.y < currentGround;
    const maximumSpeed = this.spaceMode
      ? boost
        ? 450
        : 85
      : underground
        ? boost
          ? 14
          : 7
        : boost
          ? 86
          : 34;
    if (this.desiredVelocity.lengthSq() > 0) this.desiredVelocity.normalize().multiplyScalar(maximumSpeed);
    this.velocity.lerp(this.desiredVelocity, 1 - Math.exp(-3.5 * delta));
    if (this.desiredVelocity.lengthSq() === 0) this.velocity.multiplyScalar(Math.exp(-2.1 * delta));
    const previous = resolvePosition ? this.camera.position.clone() : undefined;
    this.camera.position.addScaledVector(this.velocity, delta);
    if (!this.spaceMode && !this.streamingMode) {
      this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -440, 440);
      this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -440, 440);
    }
    const groundHeight = terrainHeightAt(this.camera.position.x, this.camera.position.z);
    if (previous && resolvePosition) {
      this.camera.position.copy(resolvePosition(previous, this.camera.position));
    } else if (groundHeight !== undefined) {
      this.camera.position.y = Math.max(this.camera.position.y, groundHeight + 2.5);
    }
    this.emit(
      groundHeight === undefined ? 0 : Math.max(0, this.camera.position.y - groundHeight),
      this.velocity.length() * 3.6,
    );
  }

  focus(object: WorldObject): void {
    const bounds = new THREE.Box3().setFromObject(object);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const distance = Math.max(size.x, size.y, size.z) * 1.7 + 12;
    const direction = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    this.camera.position
      .copy(center)
      .addScaledVector(direction, -distance)
      .add(new THREE.Vector3(0, distance * 0.42, 0));
    this.camera.lookAt(center);
    this.yaw = Math.atan2(-direction.x, -direction.z);
    this.pitch = -0.25;
  }

  dispose(): void {
    document.removeEventListener('keydown', this.keyDown);
    document.removeEventListener('keyup', this.keyUp);
    document.removeEventListener('mousemove', this.mouseMove);
    document.removeEventListener('pointerlockchange', this.pointerLockChange);
    window.removeEventListener('blur', this.clearKeys);
  }

  private readonly keyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Escape' && this.active) {
      this.leave();
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code) && this.active) event.preventDefault();
    this.keys.add(event.code);
  };
  private readonly keyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };
  private readonly clearKeys = (): void => {
    this.keys.clear();
  };
  private readonly mouseMove = (event: MouseEvent): void => {
    if (!this.active || !this.pointerLocked) return;
    this.yaw -= event.movementX * 0.00205;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - event.movementY * 0.0018,
      -Math.PI * 0.49,
      Math.PI * 0.49,
    );
  };
  private readonly pointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (this.active && !this.pointerLocked) this.leave();
    else this.emit(0, this.velocity.length() * 3.6);
  };
  private emit(altitude: number, speed: number): void {
    this.onChange({ active: this.active, pointerLocked: this.pointerLocked, altitude, speed });
  }
}
