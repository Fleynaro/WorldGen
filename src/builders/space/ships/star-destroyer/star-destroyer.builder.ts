import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../../core/schema/common';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { createRandom } from '../../../../core/builders/build-context';
import { box, instancedBoxes, pointAnchor, spaceObject } from '../../space-common';
import { StarDestroyerInputSchema, type StarDestroyerInput } from './star-destroyer.schema';

/** The bow points toward negative Z. Both armor faces meet a recessed mechanical belt. */
function wedge(
  length: number,
  halfBeam: number,
  edge: number,
  ridge: number,
  underside: number,
): THREE.BufferGeometry {
  const bow = -length / 2,
    stern = length / 2;
  const p = [
    [0, edge, bow],
    [-halfBeam, edge, stern],
    [0, ridge, stern],
    [halfBeam, edge, stern],
    [0, -edge, bow],
    [-halfBeam, -edge, stern],
    [0, -underside, stern],
    [halfBeam, -edge, stern],
  ];
  const triangles = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7,
    6,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      triangles.flatMap((_, index) => p[triangles[index - (index % 3) + (2 - (index % 3))]!]!),
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function cylinderZ(
  parent: THREE.Object3D,
  name: string,
  radiusA: number,
  radiusB: number,
  length: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusA, radiusB, length, 24), material);
  mesh.name = name;
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export const starDestroyerBuilder = defineBuilder<
  StarDestroyerInput,
  import('../../../../core/world/world-object').WorldObject
>({
  id: 'space.ship.star-destroyer',
  name: 'Imperial Star Destroyer',
  description:
    'A layered wedge-shaped capital ship with detailed armor, command tower, hangar and illuminated engine cluster.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.Spacecraft,
  inputSchema: StarDestroyerInputSchema,
  build(raw, context) {
    const input = StarDestroyerInputSchema.parse(raw, 'star-destroyer.input');
    const l = input.length ?? 85,
      halfBeam = (l * (input.beamRatio ?? 0.56)) / 2;
    const edge = l * 0.023,
      ridge = l * 0.073,
      underside = l * 0.052;
    const world = spaceObject(
      context,
      input.seed,
      'space.ship.star-destroyer',
      ObjectKind.Spacecraft,
      'Imperial Star Destroyer',
      'Imperial-class capital ship with layered armor and a seven-engine drive cluster.',
      l,
    );
    const random = createRandom(input.seed);
    const armor = new THREE.MeshStandardMaterial({ color: '#aeb7c1', metalness: 0.28, roughness: 0.68 });
    const plate = new THREE.MeshStandardMaterial({ color: '#d1d5da', metalness: 0.26, roughness: 0.77 });
    const dark = new THREE.MeshStandardMaterial({ color: '#424c58', metalness: 0.32, roughness: 0.65 });
    const machinery = new THREE.MeshStandardMaterial({ color: '#687581', metalness: 0.35, roughness: 0.62 });
    const windows = new THREE.MeshBasicMaterial({ color: '#bce0ff', toneMapped: false });
    const hull = new THREE.Mesh(wedge(l, halfBeam, edge, ridge, underside), armor);
    hull.name = 'destroyer:primary-wedge';
    world.add(hull);
    // A second smaller wedge creates the stepped armored superstructure, rather than a flat triangle.
    for (const [factor, height, shift] of [
      [0.71, 0.065, 0.105],
      [0.47, 0.095, 0.2],
      [0.26, 0.12, 0.27],
    ]) {
      const deck = new THREE.Mesh(
        wedge(l * factor!, halfBeam * factor! * 0.78, l * 0.011, l * 0.031, l * 0.012),
        armor,
      );
      deck.position.set(0, l * height!, l * shift!);
      deck.name = 'destroyer:stepped-superstructure';
      world.add(deck);
    }
    // Surface panels conform to the analytical slope of the main hull faces.
    const panels: THREE.Matrix4[] = [],
      panelColors: THREE.Color[] = [],
      ribs: THREE.Matrix4[] = [],
      ports: THREE.Matrix4[] = [];
    const position = new THREE.Vector3(),
      size = new THREE.Vector3(),
      rotation = new THREE.Quaternion();
    const vertical = new THREE.Vector3(0, 1, 0);
    const detail = input.detail ?? 0.9;
    const panelRows = Math.round(85 * detail) + 12;
    for (const side of [-1, 1])
      for (const face of [-1, 1]) {
        const h = face === 1 ? ridge : underside;
        const normal = new THREE.Vector3((side * (h - edge)) / halfBeam, face, -(h - edge) / l).normalize();
        rotation.setFromUnitVectors(vertical, normal);
        for (let row = 2; row < panelRows; row++) {
          const t = row / panelRows;
          const z = l * (t - 0.5);
          const available = halfBeam * t;
          const columns = Math.max(1, Math.floor(available / (l * 0.017)));
          for (let column = 0; column < columns; column++) {
            const x = ((side * (column + 0.5)) / columns) * available * 0.96;
            const y = face * (edge + (h - edge) * (t - Math.abs(x) / halfBeam));
            position.set(x, y, z).addScaledVector(normal, l * 0.0008);
            size.set(
              (available / columns) * random.range(0.7, 0.92),
              l * random.range(0.001, 0.0028),
              (l / panelRows) * random.range(0.75, 0.93),
            );
            panels.push(new THREE.Matrix4().compose(position, rotation, size));
            panelColors.push(new THREE.Color().setScalar(random.range(0.45, 0.88)));
          }
        }
      }
    // Side trenches contain a dense but batched collection of equipment and illuminated windows.
    for (const side of [-1, 1]) {
      const beltAngle = Math.atan2(side * halfBeam, l);
      rotation.setFromAxisAngle(vertical, beltAngle);
      for (let i = 0; i < 190 * detail; i++) {
        const t = (i + 0.5) / Math.ceil(190 * detail);
        position.set(side * halfBeam * t * 1.003, random.range(-edge * 0.64, edge * 0.64), l * (t - 0.5));
        size.set(
          l * random.range(0.003, 0.007),
          l * random.range(0.004, 0.016),
          l * random.range(0.005, 0.012),
        );
        ribs.push(new THREE.Matrix4().compose(position, rotation, size));
        if (i % 3 === 0) {
          position.x += side * l * 0.004;
          size.set(l * 0.0018, l * 0.0017, l * 0.006);
          ports.push(new THREE.Matrix4().compose(position, rotation, size));
        }
      }
    }
    instancedBoxes(world, 'destroyer:armor-panels', panels, plate, panelColors);
    instancedBoxes(world, 'destroyer:side-trench-machinery', ribs, machinery);
    instancedBoxes(world, 'destroyer:side-windows', ports, windows);
    // Command tower: tapered neck, flared bridge, layered decks and paired sensor globes.
    box(world, 'destroyer:tower-base', [l * 0.15, l * 0.042, l * 0.14], [0, l * 0.145, l * 0.28], armor);
    box(world, 'destroyer:command-neck', [l * 0.065, l * 0.092, l * 0.062], [0, l * 0.203, l * 0.29], armor);
    box(world, 'destroyer:bridge-lower', [l * 0.19, l * 0.025, l * 0.085], [0, l * 0.252, l * 0.29], armor);
    box(world, 'destroyer:bridge-upper', [l * 0.22, l * 0.021, l * 0.068], [0, l * 0.273, l * 0.29], plate);
    box(
      world,
      'destroyer:bridge-window-band',
      [l * 0.17, l * 0.008, l * 0.003],
      [0, l * 0.258, l * 0.246],
      dark,
    );
    for (let i = 0; i < 18; i++) {
      box(
        world,
        'destroyer:bridge-window',
        [l * 0.005, l * 0.003, l * 0.0015],
        [(i - 8.5) * l * 0.009, l * 0.258, l * 0.244],
        windows,
      );
    }
    for (const side of [-1, 1]) {
      const sensor = new THREE.Mesh(new THREE.IcosahedronGeometry(l * 0.022, 2), plate);
      sensor.position.set(side * l * 0.072, l * 0.303, l * 0.29);
      sensor.name = 'destroyer:shield-generator-dome';
      world.add(sensor);
      box(
        world,
        'destroyer:sensor-base',
        [l * 0.034, l * 0.015, l * 0.034],
        [side * l * 0.072, l * 0.282, l * 0.29],
        dark,
      );
      for (let i = 0; i < 4; i++) {
        const z = l * (0.09 + i * 0.067),
          x = side * halfBeam * (0.48 + i * 0.09);
        const y = edge + (ridge - edge) * (z / l + 0.5 - Math.abs(x) / halfBeam);
        const turret = new THREE.Mesh(
          new THREE.CylinderGeometry(l * 0.022, l * 0.026, l * 0.012, 12),
          machinery,
        );
        turret.position.set(x, y + l * 0.006, z);
        turret.name = 'destroyer:turret-mount';
        world.add(turret);
        for (const barrel of [-1, 1])
          cylinderZ(
            world,
            'destroyer:turret-barrel',
            l * 0.0032,
            l * 0.0042,
            l * 0.036,
            x + barrel * l * 0.008,
            y + l * 0.015,
            z - l * 0.018,
            dark,
          );
      }
    }
    box(
      world,
      'destroyer:communications-spine',
      [l * 0.009, l * 0.052, l * 0.009],
      [0, l * 0.305, l * 0.29],
      machinery,
    );
    // The ventral hangar is dark, rimmed, and marked with illuminated guide strips.
    box(world, 'destroyer:hangar-bay', [l * 0.17, l * 0.008, l * 0.12], [0, -l * 0.052, l * 0.17], dark);
    for (const side of [-1, 1]) {
      box(
        world,
        'destroyer:hangar-rim',
        [l * 0.013, l * 0.009, l * 0.14],
        [side * l * 0.092, -l * 0.052, l * 0.17],
        armor,
      );
      box(
        world,
        'destroyer:hangar-guide-light',
        [l * 0.002, l * 0.001, l * 0.1],
        [side * l * 0.077, -l * 0.057, l * 0.17],
        windows,
      );
    }
    const drive = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#8edfff').multiplyScalar(input.engineGlow ?? 1.2),
      toneMapped: false,
    });
    const driveCore = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f1fbff').multiplyScalar(input.engineGlow ?? 1.2),
      toneMapped: false,
    });
    const engines = [
      [-0.112, 0, 0.043],
      [0, 0, 0.048],
      [0.112, 0, 0.043],
      [-0.2, 0.012, 0.023],
      [0.2, 0.012, 0.023],
      [-0.063, -0.047, 0.022],
      [0.063, -0.047, 0.022],
    ];
    for (const [xRatio, yRatio, radiusRatio] of engines) {
      const x = xRatio! * l,
        y = yRatio! * l,
        r = radiusRatio! * l;
      cylinderZ(world, 'destroyer:engine-housing', r * 1.19, r * 0.91, l * 0.043, x, y, l * 0.51, machinery);
      cylinderZ(world, 'destroyer:engine-nozzle', r, r * 0.78, l * 0.018, x, y, l * 0.54, dark);
      cylinderZ(world, 'destroyer:ion-exhaust', r * 0.79, r * 0.79, l * 0.002, x, y, l * 0.55, drive);
      cylinderZ(world, 'destroyer:ion-core', r * 0.48, r * 0.48, l * 0.002, x, y, l * 0.552, driveCore);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, r * 0.075, 10, 32), armor);
      rim.position.set(x, y, l * 0.55);
      world.add(rim);
      // Additive exhaust halo fades radially, without requiring post-processing or a sprite texture.
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(r * 3.8, r * 3.8),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: { brightness: { value: input.engineGlow ?? 1.2 } },
          vertexShader:
            'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
          fragmentShader:
            'uniform float brightness; varying vec2 vUv; void main(){float d=length(vUv-0.5)*2.0;float a=exp(-d*d*6.0)*(1.0-smoothstep(0.65,1.0,d));gl_FragColor=vec4(0.12,0.48,1.0,a*0.45*brightness);}',
        }),
      );
      halo.position.set(x, y, l * 0.555);
      halo.name = 'destroyer:exhaust-halo';
      world.add(halo);
    }
    pointAnchor(
      world,
      'bow',
      'Bow',
      'Forward reference point of the wedge hull.',
      [0, edge, -l / 2],
      ['space', 'bow'],
    );
    pointAnchor(
      world,
      'bridge',
      'Command bridge',
      'Location of the elevated command bridge.',
      [0, l * 0.273, l * 0.29],
      ['space', 'bridge'],
    );
    pointAnchor(
      world,
      'hangar',
      'Ventral hangar',
      'Approach point for small spacecraft below the hull.',
      [0, -l * 0.06, l * 0.17],
      ['space', 'hangar'],
    );
    pointAnchor(
      world,
      'engines',
      'Engine cluster',
      'Aft reference for engine effects.',
      [0, 0, l * 0.55],
      ['space', 'engine'],
    );
    return world;
  },
});
