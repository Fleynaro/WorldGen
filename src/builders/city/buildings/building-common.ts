import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind, meshSurface } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import {
  CityBuildingInputSchema,
  CityBuildingPropertiesSchema,
  type CityBuildingInput,
} from './building.schema';

export type CityArchitecture =
  | 'detached-house'
  | 'apartments'
  | 'office-tower'
  | 'skyscraper'
  | 'business-center'
  | 'theater'
  | 'civic-center'
  | 'warehouse';

const architectureSettings: Record<
  CityArchitecture,
  {
    readonly name: string;
    readonly description: string;
    readonly defaultFloors: number;
    readonly width: number;
    readonly depth: number;
    readonly facade: string;
    readonly accent: string;
  }
> = {
  'detached-house': {
    name: 'City detached house',
    description:
      'Builds a compact detached home with a pitched roof, chimney, windows, and an entrance anchor.',
    defaultFloors: 2,
    width: 12,
    depth: 14,
    facade: '#d2c5a7',
    accent: '#694c3d',
  },
  apartments: {
    name: 'Apartment block',
    description:
      'Builds a mid-rise apartment block with balconies, repeated windows, and a rooftop service core.',
    defaultFloors: 7,
    width: 20,
    depth: 18,
    facade: '#a5aaa4',
    accent: '#64776d',
  },
  'office-tower': {
    name: 'Office tower',
    description:
      'Builds a glass office tower with a commercial podium, vertical facade fins, and roof equipment.',
    defaultFloors: 14,
    width: 24,
    depth: 20,
    facade: '#728a94',
    accent: '#bdab85',
  },
  skyscraper: {
    name: 'Downtown skyscraper',
    description:
      'Builds a stepped high-rise with a glass facade, crown, rooftop mast, and a large commercial entrance.',
    defaultFloors: 32,
    width: 28,
    depth: 24,
    facade: '#637d89',
    accent: '#d8c29a',
  },
  'business-center': {
    name: 'Business center',
    description: 'Builds a mixed-use business center with a broad podium, glass atrium, and office wing.',
    defaultFloors: 11,
    width: 30,
    depth: 22,
    facade: '#929a97',
    accent: '#526a71',
  },
  theater: {
    name: 'Civic theater',
    description:
      'Builds a civic theater with a columned entrance, marquee, auditorium volume, and rooftop stage block.',
    defaultFloors: 5,
    width: 32,
    depth: 28,
    facade: '#b58e67',
    accent: '#654b3d',
  },
  'civic-center': {
    name: 'Civic center',
    description:
      'Builds a public hall with a central lobby, broad steps, and a recognizable civic clock tower.',
    defaultFloors: 6,
    width: 28,
    depth: 24,
    facade: '#b5aa94',
    accent: '#66796f',
  },
  warehouse: {
    name: 'Urban warehouse',
    description:
      'Builds a low industrial warehouse with loading bays, a pitched roof, and a service entrance.',
    defaultFloors: 2,
    width: 34,
    depth: 24,
    facade: '#8c8b82',
    accent: '#53646a',
  },
};

export function createCityBuildingBuilder(architecture: CityArchitecture, id: string) {
  const settings = architectureSettings[architecture];
  return defineBuilder<CityBuildingInput, WorldObject>({
    id,
    name: settings.name,
    description: settings.description,
    builderType: BuilderKind.City,
    outputType: ObjectKind.CityBuilding,
    inputSchema: CityBuildingInputSchema,
    build(rawInput, context) {
      const input = CityBuildingInputSchema.parse(rawInput, `${architecture}.input`);
      const floors = input.floorCount;
      const storyHeight = architecture === 'detached-house' || architecture === 'warehouse' ? 2.8 : 3.35;
      const bodyHeight = floors * storyHeight;
      const displayName = settings.name;
      const building = new WorldObject({
        id: stableId(context, architecture),
        objectType: ObjectKind.CityBuilding,
        displayName,
        description: `${floors}-story ${architecture.replaceAll('-', ' ')} with a ${input.width.toFixed(0)} by ${input.depth.toFixed(0)} unit footprint.`,
        builderId: id,
        seed: input.seed,
        propertySchema: CityBuildingPropertiesSchema,
        properties: {
          displayName,
          description: settings.description,
          architecturalType: architecture,
          width: input.width,
          depth: input.depth,
          foundationDepth: input.foundationDepth ?? 0.2,
          floorCount: floors,
          height: bodyHeight,
          facadeColor: input.facadeColor,
        },
      });
      const facade = new THREE.MeshStandardMaterial({
        color: input.facadeColor,
        roughness: architecture.includes('tower') || architecture === 'skyscraper' ? 0.28 : 0.82,
        metalness: architecture.includes('tower') || architecture === 'skyscraper' ? 0.45 : 0.08,
      });
      const accent = new THREE.MeshStandardMaterial({
        color: input.accentColor,
        roughness: 0.68,
        metalness: 0.12,
      });
      const glass = new THREE.MeshStandardMaterial({
        color: architecture === 'detached-house' ? '#9db6ba' : '#8eb1bb',
        roughness: 0.22,
        metalness: 0.28,
        emissive: '#263a3c',
        emissiveIntensity: 0.12,
      });
      const roof = new THREE.MeshStandardMaterial({
        color:
          architecture === 'detached-house' || architecture === 'warehouse' ? input.accentColor : '#485962',
        roughness: 0.72,
      });
      // Towers use actual stepped masses, and each floor's window rows follow its own dimensions.
      const tierBreak = Math.max(1, Math.floor(floors * 0.66));
      const upperBreak = Math.max(tierBreak + 1, Math.floor(floors * 0.86));
      const tiered = architecture === 'skyscraper' && floors >= 10;
      const floorScale = (floor: number) =>
        tiered ? (floor >= upperBreak ? 0.66 : floor >= tierBreak ? 0.82 : 1) : 1;
      const addMass = (first: number, last: number, scale: number) => {
        if (last <= first) return;
        const height = (last - first) * storyHeight;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(input.width * scale, height, input.depth * scale),
          facade,
        );
        body.position.y = ((first + last) * storyHeight) / 2;
        body.name = `architecture:${architecture}:body:${first}`;
        body.castShadow = true;
        body.receiveShadow = true;
        building.add(body);
      };
      if (tiered) {
        addMass(0, tierBreak, 1);
        addMass(tierBreak, upperBreak, 0.82);
        addMass(upperBreak, floors, 0.66);
      } else addMass(0, floors, 1);
      const roofScale = floorScale(floors - 1);
      const roofWidth = input.width * roofScale;
      const roofDepth = input.depth * roofScale;

      // The support stays beneath the level building datum, independently of the facade design.
      const foundationDepth = input.foundationDepth ?? 0.2;
      const foundation = new THREE.Mesh(
        new THREE.BoxGeometry(input.width + 0.25, foundationDepth, input.depth + 0.25),
        accent,
      );
      foundation.position.y = -foundationDepth / 2;
      foundation.name = 'architecture:foundation';
      foundation.castShadow = true;
      foundation.receiveShadow = true;
      building.add(foundation);

      if (
        architecture === 'business-center' ||
        architecture === 'theater' ||
        architecture === 'civic-center'
      ) {
        const podiumHeight = architecture === 'theater' ? bodyHeight * 0.3 : Math.min(5.5, bodyHeight * 0.32);
        const podium = new THREE.Mesh(
          new THREE.BoxGeometry(input.width * 1.12, podiumHeight, input.depth * 1.08),
          accent,
        );
        podium.position.y = podiumHeight / 2;
        podium.name = `architecture:${architecture}:podium`;
        podium.castShadow = true;
        building.add(podium);
      }

      if (architecture === 'detached-house' || architecture === 'warehouse') {
        // A rectangular gable matches both footprint dimensions (a square cone does not).
        const roofHeight = Math.min(
          input.width * 0.34,
          input.depth * (architecture === 'warehouse' ? 0.22 : 0.32),
        );
        const w = input.width / 2 + 0.35;
        const d = input.depth / 2 + 0.35;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            [-w, 0, -d, w, 0, -d, w, 0, d, -w, 0, d, 0, roofHeight, -d, 0, roofHeight, d],
            3,
          ),
        );
        geometry.setIndex([0, 4, 1, 3, 2, 5, 0, 3, 5, 0, 5, 4, 4, 5, 2, 4, 2, 1, 0, 1, 2, 0, 2, 3]);
        geometry.computeVertexNormals();
        const ridge = new THREE.Mesh(geometry, roof);
        ridge.position.y = bodyHeight;
        ridge.name = `architecture:${architecture}:roof`;
        ridge.castShadow = true;
        building.add(ridge);
        if (architecture === 'detached-house') {
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.9), accent);
          chimney.position.set(input.width * 0.25, bodyHeight + roofHeight * 0.65, -input.depth * 0.18);
          chimney.name = 'architecture:house:chimney';
          chimney.castShadow = true;
          building.add(chimney);
        }
      }

      const windowGeometry = new THREE.BoxGeometry(
        architecture === 'skyscraper' ? 0.82 : 1.05,
        architecture === 'detached-house' ? 0.8 : 1.1,
        0.16,
      );
      const windowsPerFront = Math.max(2, Math.floor(input.width / 3.1));
      const windowsPerSide = Math.max(2, Math.floor(input.depth / 3.5));
      const windowCount = (windowsPerFront * 2 + windowsPerSide * 2) * Math.max(1, floors);
      const windows = new THREE.InstancedMesh(windowGeometry, glass, windowCount);
      const dummy = new THREE.Object3D();
      let windowIndex = 0;
      for (let floor = 0; floor < floors; floor++) {
        const y = storyHeight * floor + storyHeight * 0.56;
        const floorWidth = input.width * floorScale(floor);
        const floorDepth = input.depth * floorScale(floor);
        for (let index = 0; index < windowsPerFront; index++) {
          const x = (index - (windowsPerFront - 1) / 2) * (floorWidth / (windowsPerFront + 0.8));
          for (const side of [-1, 1]) {
            dummy.position.set(x, y, side * (floorDepth / 2 + 0.08));
            dummy.updateMatrix();
            windows.setMatrixAt(windowIndex++, dummy.matrix);
          }
        }
        for (let index = 0; index < windowsPerSide; index++) {
          const z = (index - (windowsPerSide - 1) / 2) * (floorDepth / (windowsPerSide + 0.8));
          for (const side of [-1, 1]) {
            dummy.position.set(side * (floorWidth / 2 + 0.08), y, z);
            dummy.rotation.y = Math.PI / 2;
            dummy.updateMatrix();
            windows.setMatrixAt(windowIndex++, dummy.matrix);
            dummy.rotation.y = 0;
          }
        }
      }
      windows.count = windowIndex;
      windows.name = `architecture:${architecture}:windows`;
      windows.instanceMatrix.needsUpdate = true;
      building.add(windows);

      if (architecture === 'apartments') {
        const balconyMaterial = new THREE.MeshStandardMaterial({
          color: '#9b9f9b',
          roughness: 0.62,
          metalness: 0.2,
        });
        for (let floor = 1; floor < floors; floor++)
          for (const side of [-1, 1]) {
            const balcony = new THREE.Mesh(
              new THREE.BoxGeometry(input.width * 0.72, 0.16, 1.05),
              balconyMaterial,
            );
            balcony.position.set(0, floor * storyHeight + 0.72, side * (input.depth * 0.5 + 0.44));
            balcony.name = `architecture:apartment:balcony:${floor}:${side}`;
            balcony.castShadow = true;
            building.add(balcony);
          }
      }
      if (architecture === 'office-tower' || architecture === 'skyscraper') {
        const finCount = Math.max(4, Math.floor(input.width / 3));
        const finHeight = tiered ? tierBreak * storyHeight : bodyHeight;
        for (let index = 0; index <= finCount; index++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, finHeight, 0.22), accent);
          fin.position.set(
            -input.width * 0.48 + (index / finCount) * input.width * 0.96,
            finHeight / 2,
            input.depth * 0.51,
          );
          fin.name = `architecture:tower:facade-fin:${index}`;
          building.add(fin);
        }
        if (architecture === 'skyscraper') {
          const crown = new THREE.Mesh(new THREE.BoxGeometry(roofWidth * 0.65, 5, roofDepth * 0.65), accent);
          crown.position.y = bodyHeight + 2.5;
          crown.name = 'architecture:skyscraper:crown';
          building.add(crown);
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 10, 8), roof);
          mast.position.y = bodyHeight + 10;
          mast.name = 'architecture:skyscraper:mast';
          building.add(mast);
        }
      }
      if (architecture === 'theater' || architecture === 'civic-center') {
        const columnCount = architecture === 'theater' ? 6 : 5;
        for (let index = 0; index < columnCount; index++) {
          const column = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 4.5, 8), roof);
          column.position.set(
            (index - (columnCount - 1) / 2) * ((input.width * 0.77) / columnCount),
            2.25,
            input.depth * 0.56,
          );
          column.name = `architecture:${architecture}:portico-column:${index}`;
          column.castShadow = true;
          building.add(column);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(input.width * 0.96, 0.72, 2.1), accent);
        canopy.position.set(0, 4.85, input.depth * 0.57);
        canopy.name = `architecture:${architecture}:marquee`;
        building.add(canopy);
        if (architecture === 'civic-center') {
          const clockTower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.6, 3.4), accent);
          clockTower.position.set(0, bodyHeight + 2.3, 0);
          clockTower.name = 'architecture:civic:clock-tower';
          clockTower.castShadow = true;
          building.add(clockTower);
          const clockFace = new THREE.Mesh(
            new THREE.CircleGeometry(0.98, 24),
            new THREE.MeshStandardMaterial({ color: '#e6ddc3' }),
          );
          clockFace.position.set(0, bodyHeight + 3.2, 1.72);
          clockFace.name = 'architecture:civic:clock-face';
          building.add(clockFace);
          for (const [angle, length] of [
            [0.8, 0.7],
            [-0.45, 0.48],
          ]) {
            const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, length!, 0.035), roof);
            hand.rotation.z = angle!;
            hand.position.set(
              (-Math.sin(angle!) * length!) / 2,
              bodyHeight + 3.2 + (Math.cos(angle!) * length!) / 2,
              1.76,
            );
            building.add(hand);
          }
        }
      }
      if (architecture === 'business-center') {
        const atrium = new THREE.Mesh(
          new THREE.BoxGeometry(input.width * 0.54, Math.min(bodyHeight * 0.5, 20), 0.45),
          glass,
        );
        atrium.position.set(0, Math.min(bodyHeight * 0.25, 10), input.depth * 0.56);
        atrium.name = 'architecture:business:glass-atrium';
        building.add(atrium);
      }

      const entrance = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 0.25), accent);
      entrance.position.set(0, 1.6, input.depth * 0.5 + 0.14);
      entrance.name = `architecture:${architecture}:entrance`;
      building.add(entrance);
      const roofUnitCount =
        architecture === 'detached-house' || architecture === 'warehouse' || architecture === 'skyscraper'
          ? 0
          : 2;
      for (let index = 0; index < roofUnitCount; index++) {
        const unit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4 + (index % 2), 2), roof);
        unit.position.set(
          (index - (roofUnitCount - 1) / 2) * Math.min(2.5, roofWidth * 0.22),
          bodyHeight + 0.7,
          -roofDepth * 0.18,
        );
        unit.name = `architecture:${architecture}:roof-equipment:${index}`;
        building.add(unit);
      }

      building.addAnchor({
        id: `${building.metadata.id}:entrance`,
        name: 'Main entrance',
        type: AnchorKind.Door,
        description: 'Street-facing public entrance on the main facade.',
        position: [0, 1.6, input.depth * 0.5],
        shape: { kind: 'box', size: [2.4, 3.4, 1.1] },
        visible: false,
        tags: ['city', 'building', 'entrance', 'street-facing'],
      });
      const pitchedRoof = building.getObjectByName(`architecture:${architecture}:roof`);
      building.addAnchor({
        id: `${building.metadata.id}:roof`,
        name: 'Roof surface',
        type: AnchorKind.PlacementSurface,
        description: 'Top surface reserved for rooftop equipment and utilities.',
        position: pitchedRoof instanceof THREE.Mesh ? [0, 0, 0] : [0, bodyHeight, 0],
        shape:
          pitchedRoof instanceof THREE.Mesh
            ? meshSurface(pitchedRoof)
            : {
                kind: 'surface',
                vertices: [
                  [-roofWidth / 2, 0, -roofDepth / 2],
                  [roofWidth / 2, 0, -roofDepth / 2],
                  [roofWidth / 2, 0, roofDepth / 2],
                  [-roofWidth / 2, 0, roofDepth / 2],
                ],
              },
        visible: false,
        tags: ['city', 'building', 'roof', 'placement-surface'],
      });
      context.logger.debug(
        {
          architecture,
          footprint: [input.width, input.depth],
          floorCount: floors,
          height: bodyHeight,
          windowCount: windowIndex,
          facadeColor: input.facadeColor,
        },
        'City building archetype generated',
      );
      return building;
    },
  });
}

export function defaultInputForArchitecture(architecture: CityArchitecture, seed: number): CityBuildingInput {
  const settings = architectureSettings[architecture];
  return {
    seed,
    width: settings.width,
    depth: settings.depth,
    floorCount: settings.defaultFloors,
    facadeColor: settings.facade,
    accentColor: settings.accent,
  };
}
