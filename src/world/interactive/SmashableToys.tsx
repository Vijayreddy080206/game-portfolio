import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL } from '../../engine/voxelBuilder';
import { SPEED_TRAP_COORDS } from '../../data/journeyData';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

// 5-row x 4-col pixel patterns for "V I J A Y" (~55 dynamic cubes total)
const LETTER_GRIDS: { char: string; color: string; rows: string[] }[] = [
  {
    char: 'V',
    color: '#DC0000',
    rows: [
      '#..#',
      '#..#',
      '#..#',
      '#..#',
      '.##.',
    ],
  },
  {
    char: 'I',
    color: '#F8FAFC',
    rows: [
      '###',
      '.#.',
      '.#.',
      '.#.',
      '###',
    ],
  },
  {
    char: 'J',
    color: '#F59E0B',
    rows: [
      '..#',
      '..#',
      '..#',
      '#.#',
      '###',
    ],
  },
  {
    char: 'A',
    color: '#DC0000',
    rows: [
      '.##.',
      '#..#',
      '####',
      '#..#',
      '#..#',
    ],
  },
  {
    char: 'Y',
    color: '#F8FAFC',
    rows: [
      '#.#',
      '#.#',
      '.#.',
      '.#.',
      '.#.',
    ],
  },
];

interface CubeDef {
  id: string;
  letterIdx: number;
  pos: [number, number, number];
  color: string;
  size: number;
}

function createSpeedTrapTexture(bestSpeedKmh: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#E10600';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 120);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NH-44 F1 SPEED TRAP', 256, 46);

    ctx.fillStyle = bestSpeedKmh > 0 ? '#22C55E' : '#FACC15';
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.fillText(
      bestSpeedKmh > 0 ? `BEST: ${bestSpeedKmh} KM/H` : 'BLAST THROUGH!',
      256,
      98,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function SmashableToys() {
  const resetNonce = useWorldStore((s) => s.resetNonce);
  const bestSpeedKmh = useWorldStore((s) => s.bestSpeedKmh);
  const cubeBodyRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const coneBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const crateBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const wokenLettersRef = useRef<Set<number>>(new Set());

  // Build V I J A Y voxel cubes (~55 cubes) centered at z = 40 with clean non-overlapping gaps
  const letterCubes = useMemo<CubeDef[]>(() => {
    const cubes: CubeDef[] = [];
    const cubeSize = 0.6;
    const step = 0.65;
    let cursorX = -7.4;

    LETTER_GRIDS.forEach((letter, lIdx) => {
      const cols = letter.rows[0].length;
      const rows = letter.rows.length;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (letter.rows[r][c] === '#') {
            const x = cursorX + c * step;
            const y = (rows - 1 - r) * step + cubeSize * 0.5 + 0.02;
            const z = 40;
            cubes.push({
              id: `${lIdx}-${r}-${c}`,
              letterIdx: lIdx,
              pos: [x, y, z],
              color: letter.color,
              size: cubeSize,
            });
          }
        }
      }
      cursorX += cols * step + 1.15;
    });
    return cubes;
  }, []);

  const wakeLetter = (letterIdx: number) => {
    if (wokenLettersRef.current.has(letterIdx)) return;
    wokenLettersRef.current.add(letterIdx);
    letterCubes.forEach((cube) => {
      if (cube.letterIdx === letterIdx) {
        const rb = cubeBodyRefs.current.get(cube.id);
        if (rb) {
          rb.setGravityScale(1, true);
          rb.wakeUp();
        }
      }
    });
  };

  // 18 knockable orange/white traffic cones along the circuit
  const conePositions = useMemo<[number, number, number][]>(
    () => [
      [-4.1, 0.5, 45],
      [4.1, 0.5, 45],
      [-4.1, 0.5, 31],
      [4.1, 0.5, 31],
      [-4.1, 0.5, 13],
      [4.1, 0.5, 13],
      [-4.3, 0.5, -2],
      [4.3, 0.5, -2],
      [-4.3, 0.5, -18],
      [4.3, 0.5, -18],
      [-16, 0.5, 44.5],
      [-32, 0.5, 44.5],
      [16, 0.5, 44.5],
      [32, 0.5, 44.5],
      [-42.5, 0.5, 16],
      [-42.5, 0.5, -18],
      [42.5, 0.5, 16],
      [42.5, 0.5, -18],
    ],
    [],
  );

  // Stacked wooden dhaba crates near Dhaba [-40, 27] and Tiffin [-28, 43]
  const cratePositions = useMemo<[number, number, number][]>(
    () => [
      [-40.5, 0.4, 27],
      [-39.6, 0.4, 27],
      [-38.7, 0.4, 27],
      [-40.05, 1.2, 27],
      [-39.15, 1.2, 27],
      [-39.6, 2.0, 27],
      [-28.5, 0.4, 43],
      [-27.6, 0.4, 43],
      [-26.7, 0.4, 43],
      [-28.05, 1.2, 43],
      [-27.15, 1.2, 43],
      [-27.6, 2.0, 43],
    ],
    [],
  );

  const { coneGeo, crateGeo, gantryGeo } = useMemo(() => {
    const cnGeo = buildVoxelGeometry([
      { x: 0, y: -0.38, z: 0, w: 0.62, h: 0.14, d: 0.62, color: '#EA580C' },
      { x: 0, y: -0.15, z: 0, w: 0.44, h: 0.32, d: 0.44, color: '#F97316' },
      { x: 0, y: 0.11, z: 0, w: 0.34, h: 0.2, d: 0.34, color: '#F8FAFC' },
      { x: 0, y: 0.32, z: 0, w: 0.22, h: 0.24, d: 0.22, color: '#EA580C' },
    ]);

    const crGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0, w: 0.78, h: 0.78, d: 0.78, color: '#C28246' },
      { x: 0, y: 0, z: 0, w: 0.81, h: 0.14, d: 0.81, color: '#8F5A2B' },
    ]);

    const gGeo = buildVoxelGeometry([
      { x: -5.4, y: 2.3, z: 0, w: 0.7, h: 4.6, d: 0.7, color: '#1E1E24' },
      { x: 5.4, y: 2.3, z: 0, w: 0.7, h: 4.6, d: 0.7, color: '#1E1E24' },
      { x: -5.4, y: 0.4, z: 0, w: 1.0, h: 0.8, d: 1.0, color: '#E10600' },
      { x: 5.4, y: 0.4, z: 0, w: 1.0, h: 0.8, d: 1.0, color: '#E10600' },
      { x: 0, y: 4.5, z: 0, w: 11.6, h: 0.9, d: 0.9, color: '#1E1E24' },
      { x: -3.6, y: 5.05, z: 0, w: 1.6, h: 0.25, d: 0.95, color: '#E10600' },
      { x: -1.8, y: 5.05, z: 0, w: 1.6, h: 0.25, d: 0.95, color: '#F8FAFC' },
      { x: 0, y: 5.05, z: 0, w: 1.6, h: 0.25, d: 0.95, color: '#E10600' },
      { x: 1.8, y: 5.05, z: 0, w: 1.6, h: 0.25, d: 0.95, color: '#F8FAFC' },
      { x: 3.6, y: 5.05, z: 0, w: 1.6, h: 0.25, d: 0.95, color: '#E10600' },
    ]);

    return { coneGeo: cnGeo, crateGeo: crGeo, gantryGeo: gGeo };
  }, []);

  const speedTrapTex = useMemo(
    () => createSpeedTrapTexture(bestSpeedKmh),
    [bestSpeedKmh],
  );

  useEffect(() => {
    return () => {
      coneGeo.dispose();
      crateGeo.dispose();
      gantryGeo.dispose();
    };
  }, [coneGeo, crateGeo, gantryGeo]);

  useEffect(() => {
    return () => {
      speedTrapTex.dispose();
    };
  }, [speedTrapTex]);

  // Reset all smashables back into crisp starting formations on 'R'
  useEffect(() => {
    if (resetNonce === 0) return;
    wokenLettersRef.current.clear();
    letterCubes.forEach((c) => {
      const rb = cubeBodyRefs.current.get(c.id);
      if (rb) {
        rb.setGravityScale(0, true);
        rb.setTranslation({ x: c.pos[0], y: c.pos[1], z: c.pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    conePositions.forEach((pos, idx) => {
      const rb = coneBodyRefs.current.get(idx);
      if (rb) {
        rb.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    cratePositions.forEach((pos, idx) => {
      const rb = crateBodyRefs.current.get(idx);
      if (rb) {
        rb.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
  }, [resetNonce, letterCubes, conePositions, cratePositions]);

  return (
    <group>
      {/* Freestanding 3D Voxel Letters: V I J A Y */}
      {letterCubes.map((cube) => (
        <RigidBody
          key={cube.id}
          ref={(el) => {
            if (el) cubeBodyRefs.current.set(cube.id, el);
            else cubeBodyRefs.current.delete(cube.id);
          }}
          position={cube.pos}
          colliders={false}
          gravityScale={0}
          restitution={0.35}
          friction={0.6}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if (!other) return;
            const isVehicle =
              (other.userData as { isVehicle?: boolean } | undefined)?.isVehicle === true;
            const otherVel = other.linvel();
            const speedSq =
              otherVel.x * otherVel.x +
              otherVel.y * otherVel.y +
              otherVel.z * otherVel.z;
            if (isVehicle || (other.isDynamic() && speedSq > 1.5)) {
              wakeLetter(cube.letterIdx);
              soundEngine.playVoxelPop(1.0);
            }
          }}
        >
          <CuboidCollider
            args={[cube.size * 0.5, cube.size * 0.5, cube.size * 0.5]}
            mass={0.25}
          />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[cube.size, cube.size, cube.size]} />
            <meshStandardMaterial
              color={cube.color}
              roughness={0.82}
              metalness={0.05}
            />
          </mesh>
        </RigidBody>
      ))}

      {/* 18 Knockable Traffic Cones */}
      {conePositions.map((pos, idx) => (
        <RigidBody
          key={idx}
          ref={(el) => {
            if (el) coneBodyRefs.current.set(idx, el);
            else coneBodyRefs.current.delete(idx);
          }}
          position={pos}
          colliders={false}
          restitution={0.35}
          friction={0.5}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            const isVehicle =
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle === true;
            if (isVehicle) {
              soundEngine.playVoxelPop(0.8);
            }
          }}
        >
          <CuboidCollider args={[0.26, 0.45, 0.26]} mass={0.35} />
          <mesh geometry={coneGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* Stacked Wooden Dhaba Crates */}
      {cratePositions.map((pos, idx) => (
        <RigidBody
          key={idx}
          ref={(el) => {
            if (el) crateBodyRefs.current.set(idx, el);
            else crateBodyRefs.current.delete(idx);
          }}
          position={pos}
          colliders={false}
          restitution={0.25}
          friction={0.7}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            const isVehicle =
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle === true;
            if (isVehicle) {
              soundEngine.playVoxelPop(0.9);
            }
          }}
        >
          <CuboidCollider args={[0.39, 0.39, 0.39]} mass={0.45} />
          <mesh geometry={crateGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* F1 Speed Trap Gate Gantry at [0, 18] */}
      <group position={[SPEED_TRAP_COORDS[0], 0, SPEED_TRAP_COORDS[1]]}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[0.45, 2.3, 0.45]} position={[-5.4, 2.3, 0]} />
          <CuboidCollider args={[0.45, 2.3, 0.45]} position={[5.4, 2.3, 0]} />
        </RigidBody>
        <mesh geometry={gantryGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh position={[0, 4.48, 0.47]}>
          <planeGeometry args={[6.4, 1.3]} />
          <meshStandardMaterial
            map={speedTrapTex}
            emissive="#FFFFFF"
            emissiveMap={speedTrapTex}
            emissiveIntensity={0.65}
          />
        </mesh>
        <mesh position={[0, 4.48, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[6.4, 1.3]} />
          <meshStandardMaterial
            map={speedTrapTex}
            emissive="#FFFFFF"
            emissiveMap={speedTrapTex}
            emissiveIntensity={0.65}
          />
        </mesh>
      </group>
    </group>
  );
}
