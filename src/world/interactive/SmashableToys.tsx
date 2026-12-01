import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL } from '../../engine/voxelBuilder';
import { SPEED_TRAP_COORDS } from '../../data/journeyData';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { shockwaveState } from '../../engine/inputState';

const LETTER_GRIDS: { char: string; color: string; rows: string[] }[] = [
  { char: 'V', color: '#DC0000', rows: ['#..#', '#..#', '#..#', '#..#', '.##.'] },
  { char: 'I', color: '#F8FAFC', rows: ['###', '.#.', '.#.', '.#.', '###'] },
  { char: 'J', color: '#F59E0B', rows: ['..#', '..#', '..#', '#.#', '###'] },
  { char: 'A', color: '#DC0000', rows: ['.##.', '#..#', '####', '#..#', '#..#'] },
  { char: 'Y', color: '#F8FAFC', rows: ['#.#', '#.#', '.#.', '.#.', '.#.'] },
];

interface CubeDef {
  id: string;
  letterIdx: number;
  pos: [number, number, number];
  color: string;
  size: number;
}

function createSpeedTrapTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 80);
    ctx.strokeStyle = '#E10600';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 74);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NH-44 F1 SPEED TRAP', 256, 42);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpeedTrapReadoutTexture(bestSpeedKmh: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = bestSpeedKmh > 0 ? '#22C55E' : '#FACC15';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 90);
    ctx.fillStyle = bestSpeedKmh > 0 ? '#4ADE80' : '#FDE047';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      bestSpeedKmh > 0 ? `BEST: ${bestSpeedKmh} KM/H` : 'BLAST THROUGH!',
      256,
      50,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

export function SmashableToys() {
  const resetNonce = useWorldStore((s) => s.resetNonce);
  const bestSpeedKmh = useWorldStore((s) => s.bestSpeedKmh);
  const cubeBodyRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const coneBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const crateBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const wokenLettersRef = useRef<Set<number>>(new Set());
  const lastShockNonceRef = useRef(shockwaveState.nonce);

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

  // 18 knockable orange/white traffic cones kept cleanly off dashes & bays
  const conePositions = useMemo<[number, number, number][]>(
    () => [
      [-3.8, 0.5, 45.2],
      [3.8, 0.5, 45.2],
      [-3.8, 0.5, 31],
      [3.8, 0.5, 31],
      [-3.8, 0.5, 13],
      [3.8, 0.5, 13],
      [-3.8, 0.5, -2],
      [3.8, 0.5, -2],
      [-3.8, 0.5, -18],
      [3.8, 0.5, -18],
      [-16, 0.5, 44.6],
      [-32, 0.5, 44.6],
      [16, 0.5, 44.6],
      [32, 0.5, 44.6],
      [-42.2, 0.5, 16],
      [-42.2, 0.5, -18],
      [42.2, 0.5, 16],
      [42.2, 0.5, -18],
    ],
    [],
  );

  // Stacked wooden dhaba crates tucked neatly beside Dhaba & Tiffin lawns
  const cratePositions = useMemo<[number, number, number][]>(
    () => [
      [-38.5, 0.4, 28],
      [-37.6, 0.4, 28],
      [-36.7, 0.4, 28],
      [-38.05, 1.2, 28],
      [-37.15, 1.2, 28],
      [-37.6, 2.0, 28],
      [-32.5, 0.4, 56],
      [-31.6, 0.4, 56],
      [-30.7, 0.4, 56],
      [-32.05, 1.2, 56],
      [-31.15, 1.2, 56],
      [-31.6, 2.0, 56],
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

    // Redesigned Speed Trap Gantry with cleanly separated upper & lower display bars
    const gGeo = buildVoxelGeometry([
      // Left & right structural pillars outside road curbs
      { x: -5.6, y: 2.8, z: 0, w: 0.8, h: 5.6, d: 0.8, color: '#1E1E24' },
      { x: 5.6, y: 2.8, z: 0, w: 0.8, h: 5.6, d: 0.8, color: '#1E1E24' },
      { x: -5.6, y: 0.45, z: 0, w: 1.15, h: 0.9, d: 1.15, color: '#E10600' },
      { x: 5.6, y: 0.45, z: 0, w: 1.15, h: 0.9, d: 1.15, color: '#E10600' },
      // Lower telemetry truss beam (holds BEST: XXX KM/H panel)
      { x: 0, y: 4.15, z: 0, w: 12.0, h: 0.95, d: 0.9, color: '#18181B' },
      // Vertical spacer struts between upper & lower LED bars
      { x: -3.6, y: 4.88, z: 0, w: 0.35, h: 0.55, d: 0.55, color: '#334155' },
      { x: 3.6, y: 4.88, z: 0, w: 0.35, h: 0.55, d: 0.55, color: '#334155' },
      // Upper title header truss beam (holds NH-44 F1 SPEED TRAP panel)
      { x: 0, y: 5.55, z: 0, w: 12.0, h: 0.85, d: 0.9, color: '#1E1E24' },
      // Top red/white F1 checkered crown
      { x: -4.0, y: 6.1, z: 0, w: 1.6, h: 0.25, d: 0.96, color: '#E10600' },
      { x: -2.0, y: 6.1, z: 0, w: 1.6, h: 0.25, d: 0.96, color: '#F8FAFC' },
      { x: 0, y: 6.1, z: 0, w: 1.6, h: 0.25, d: 0.96, color: '#E10600' },
      { x: 2.0, y: 6.1, z: 0, w: 1.6, h: 0.25, d: 0.96, color: '#F8FAFC' },
      { x: 4.0, y: 6.1, z: 0, w: 1.6, h: 0.25, d: 0.96, color: '#E10600' },
    ]);

    return { coneGeo: cnGeo, crateGeo: crGeo, gantryGeo: gGeo };
  }, []);

  const topBannerTex = useMemo(() => createSpeedTrapTopTexture(), []);
  const readoutTex = useMemo(
    () => createSpeedTrapReadoutTexture(bestSpeedKmh),
    [bestSpeedKmh],
  );

  useEffect(() => {
    return () => {
      coneGeo.dispose();
      crateGeo.dispose();
      gantryGeo.dispose();
      topBannerTex.dispose();
    };
  }, [coneGeo, crateGeo, gantryGeo, topBannerTex]);

  useEffect(() => {
    return () => {
      readoutTex.dispose();
    };
  }, [readoutTex]);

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

  // Apply radial H-horn shockwave impulse to nearby cones, crates, and VIJAY cubes
  useFrame(() => {
    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      const sx = shockwaveState.x;
      const sz = shockwaveState.z;

      const nudgeBody = (rb: RapierRigidBody, strength: number, wakeIdx?: number) => {
        const t = rb.translation();
        const dx = t.x - sx;
        const dz = t.z - sz;
        const dist = Math.hypot(dx, dz);
        if (dist < 9.0 && dist > 0.05) {
          if (wakeIdx !== undefined) wakeLetter(wakeIdx);
          const falloff = 1 - dist / 9.0;
          rb.applyImpulse(
            {
              x: (dx / dist) * strength * falloff,
              y: 3.2 * strength * falloff * 0.35,
              z: (dz / dist) * strength * falloff,
            },
            true,
          );
        }
      };

      letterCubes.forEach((c) => {
        const rb = cubeBodyRefs.current.get(c.id);
        if (rb) nudgeBody(rb, 3.2, c.letterIdx);
      });
      coneBodyRefs.current.forEach((rb) => nudgeBody(rb, 3.6));
      crateBodyRefs.current.forEach((rb) => nudgeBody(rb, 4.0));
    }
  });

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
            <meshStandardMaterial color={cube.color} roughness={0.82} metalness={0.05} />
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
            if ((other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle) {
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
            if ((other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle) {
              soundEngine.playVoxelPop(0.9);
            }
          }}
        >
          <CuboidCollider args={[0.39, 0.39, 0.39]} mass={0.45} />
          <mesh geometry={crateGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* F1 Speed Trap Gate Gantry at [0, 18] — Dual Separated LED Bars */}
      <group position={[SPEED_TRAP_COORDS[0], 0, SPEED_TRAP_COORDS[1]]}>
        <RigidBody
          type="fixed"
          colliders={false}
          userData={STATIC_OBSTACLE_USER_DATA}
        >
          <CuboidCollider args={[0.55, 2.8, 0.55]} position={[-5.6, 2.8, 0]} />
          <CuboidCollider args={[0.55, 2.8, 0.55]} position={[5.6, 2.8, 0]} />
        </RigidBody>
        <mesh geometry={gantryGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        {/* Upper Title Panel (Front +Z & Back -Z) */}
        <mesh position={[0, 5.55, 0.47]}>
          <planeGeometry args={[7.2, 0.78]} />
          <meshStandardMaterial
            map={topBannerTex}
            emissive="#FFFFFF"
            emissiveMap={topBannerTex}
            emissiveIntensity={0.55}
          />
        </mesh>
        <mesh position={[0, 5.55, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[7.2, 0.78]} />
          <meshStandardMaterial
            map={topBannerTex}
            emissive="#FFFFFF"
            emissiveMap={topBannerTex}
            emissiveIntensity={0.55}
          />
        </mesh>

        {/* Lower Live Best Speed Panel (Clean vertical separation) */}
        <mesh position={[0, 4.15, 0.47]}>
          <planeGeometry args={[7.2, 0.88]} />
          <meshStandardMaterial
            map={readoutTex}
            emissive="#FFFFFF"
            emissiveMap={readoutTex}
            emissiveIntensity={0.68}
          />
        </mesh>
        <mesh position={[0, 4.15, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[7.2, 0.88]} />
          <meshStandardMaterial
            map={readoutTex}
            emissive="#FFFFFF"
            emissiveMap={readoutTex}
            emissiveIntensity={0.68}
          />
        </mesh>
      </group>
    </group>
  );
}
