import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
import { SPEED_TRAP_COORDS, VIJAY_LETTERS_COORDS } from '../../data/journeyData';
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
  const unlockAchievement = useWorldStore((s) => s.unlockAchievement);
  const cubeBodyRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const coneBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const crateBodyRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const wokenLettersRef = useRef<Set<number>>(new Set());
  const lastShockNonceRef = useRef(shockwaveState.nonce);

  // V I J A Y sculpted physics letters centered across [16, 67] directly ahead of Spawn Gantry [16, 74]
  const letterCubes = useMemo<CubeDef[]>(() => {
    const cubes: CubeDef[] = [];
    const cubeSize = 0.58;
    const step = 0.64;
    const letterGap = 1.05;
    let totalW = 0;
    LETTER_GRIDS.forEach((l, i) => {
      totalW += (l.rows[0].length - 1) * step;
      if (i < LETTER_GRIDS.length - 1) totalW += letterGap;
    });

    let cursorX = VIJAY_LETTERS_COORDS[0] - totalW * 0.5;

    LETTER_GRIDS.forEach((letter, lIdx) => {
      const cols = letter.rows[0].length;
      const rows = letter.rows.length;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (letter.rows[r][c] === '#') {
            const x = cursorX + c * step;
            const y = (rows - 1 - r) * step + cubeSize * 0.5 + 0.02;
            const z = VIJAY_LETTERS_COORDS[1];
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
      cursorX += (cols - 1) * step + letterGap;
    });
    return cubes;
  }, []);

  const wakeLetter = (letterIdx: number) => {
    if (wokenLettersRef.current.has(letterIdx)) return;
    wokenLettersRef.current.add(letterIdx);
    unlockAchievement('lights-out');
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

  // Tapered knockable cones cleanly placed along V6 road shoulders
  const conePositions = useMemo<[number, number, number][]>(
    () => [
      [-21.2, 0.5, 52],
      [-6.8, 0.5, 52],
      [-21.2, 0.5, 16],
      [-6.8, 0.5, 16],
      [-63.5, 0.5, -14],
      [-48.5, 0.5, -14],
      [-63.5, 0.5, -52],
      [-48.5, 0.5, -52],
      [23.8, 0.5, 42],
      [36.2, 0.5, 42],
      [69.5, 0.5, 16],
      [82.5, 0.5, 16],
      [20.5, 0.5, -54],
      [33.5, 0.5, -54],
    ],
    [],
  );

  // Stacked beveled crates near Circuit Infield corners
  const cratePositions = useMemo<[number, number, number][]>(
    () => [
      [-32, 0.4, 34],
      [-31.1, 0.4, 34],
      [-30.2, 0.4, 34],
      [-31.55, 1.2, 34],
      [-30.65, 1.2, 34],
      [-31.1, 2.0, 34],
      [-32, 0.4, -56],
      [-31.1, 0.4, -56],
      [-30.2, 0.4, -56],
      [-31.55, 1.2, -56],
      [-30.65, 1.2, -56],
      [-31.1, 2.0, -56],
    ],
    [],
  );

  const { letterGeo, coneGeo, crateGeo, gantryGeo } = useMemo(() => {
    const ltGeo = buildBeveledBoxGeo(0.58, 0.58, 0.58, 0.06, 1);

    const cnGeo = mergeColoredGeometries([
      { geo: buildBeveledBoxGeo(0.62, 0.14, 0.62, 0.04, 1), color: '#EA580C', y: -0.38 },
      { geo: new THREE.CylinderGeometry(0.11, 0.26, 0.72, 10), color: '#F97316', y: 0.04 },
      { geo: new THREE.CylinderGeometry(0.14, 0.19, 0.18, 10), color: '#F8FAFC', y: 0.08 },
    ]);

    const crGeo = mergeColoredGeometries([
      { geo: buildBeveledBoxGeo(0.78, 0.78, 0.78, 0.05, 1), color: '#C28246' },
      { geo: buildBeveledBoxGeo(0.81, 0.14, 0.81, 0.02, 1), color: '#8F5A2B' },
    ]);

    // Wide Speed Trap Gate spanning 14.5m Pit Straight (pillars at +-7.8m)
    const gParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(0.35, 0.42, 5.6, 8), color: '#1E1E24', x: -7.8, y: 2.8 },
      { geo: new THREE.CylinderGeometry(0.35, 0.42, 5.6, 8), color: '#1E1E24', x: 7.8, y: 2.8 },
      { geo: buildBeveledBoxGeo(1.15, 0.9, 1.15, 0.08, 2), color: '#E10600', x: -7.8, y: 0.45 },
      { geo: buildBeveledBoxGeo(1.15, 0.9, 1.15, 0.08, 2), color: '#E10600', x: 7.8, y: 0.45 },
      { geo: buildBeveledBoxGeo(16.4, 0.95, 0.9, 0.08, 2), color: '#18181B', y: 4.15 },
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.55, 8), color: '#334155', x: -3.6, y: 4.88 },
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.55, 8), color: '#334155', x: 3.6, y: 4.88 },
      { geo: buildBeveledBoxGeo(16.4, 0.85, 0.9, 0.08, 2), color: '#1E1E24', y: 5.55 },
      { geo: buildBeveledBoxGeo(1.6, 0.25, 0.96, 0.04, 1), color: '#E10600', x: -4.0, y: 6.1 },
      { geo: buildBeveledBoxGeo(1.6, 0.25, 0.96, 0.04, 1), color: '#F8FAFC', x: -2.0, y: 6.1 },
      { geo: buildBeveledBoxGeo(1.6, 0.25, 0.96, 0.04, 1), color: '#E10600', x: 0, y: 6.1 },
      { geo: buildBeveledBoxGeo(1.6, 0.25, 0.96, 0.04, 1), color: '#F8FAFC', x: 2.0, y: 6.1 },
      { geo: buildBeveledBoxGeo(1.6, 0.25, 0.96, 0.04, 1), color: '#E10600', x: 4.0, y: 6.1 },
    ];

    return {
      letterGeo: ltGeo,
      coneGeo: cnGeo,
      crateGeo: crGeo,
      gantryGeo: mergeColoredGeometries(gParts),
    };
  }, []);

  const topBannerTex = useMemo(() => createSpeedTrapTopTexture(), []);
  const readoutTex = useMemo(
    () => createSpeedTrapReadoutTexture(bestSpeedKmh),
    [bestSpeedKmh],
  );

  useEffect(() => {
    return () => {
      letterGeo.dispose();
      coneGeo.dispose();
      crateGeo.dispose();
      gantryGeo.dispose();
      topBannerTex.dispose();
    };
  }, [letterGeo, coneGeo, crateGeo, gantryGeo, topBannerTex]);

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
      {/* Freestanding Beveled 3D Physics Letters: V I J A Y at [16, 67] */}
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
          <mesh geometry={letterGeo} castShadow receiveShadow>
            <meshStandardMaterial color={cube.color} roughness={0.76} metalness={0.05} />
          </mesh>
        </RigidBody>
      ))}

      {/* Knockable Tapered Traffic Cones */}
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
          <mesh geometry={coneGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* Stacked Beveled Crates */}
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
          <mesh geometry={crateGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* Wide F1 Speed Trap Gate Gantry at [-14, 14] */}
      <group position={[SPEED_TRAP_COORDS[0], 0, SPEED_TRAP_COORDS[1]]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[0.55, 2.8, 0.55]} position={[-7.8, 2.8, 0]} />
          <CuboidCollider args={[0.55, 2.8, 0.55]} position={[7.8, 2.8, 0]} />
        </RigidBody>
        <mesh geometry={gantryGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

        <mesh position={[0, 5.55, 0.47]}>
          <planeGeometry args={[8.2, 0.78]} />
          <meshStandardMaterial
            map={topBannerTex}
            emissive="#FFFFFF"
            emissiveMap={topBannerTex}
            emissiveIntensity={0.55}
          />
        </mesh>
        <mesh position={[0, 5.55, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[8.2, 0.78]} />
          <meshStandardMaterial
            map={topBannerTex}
            emissive="#FFFFFF"
            emissiveMap={topBannerTex}
            emissiveIntensity={0.55}
          />
        </mesh>

        <mesh position={[0, 4.15, 0.47]}>
          <planeGeometry args={[8.2, 0.88]} />
          <meshStandardMaterial
            map={readoutTex}
            emissive="#FFFFFF"
            emissiveMap={readoutTex}
            emissiveIntensity={0.68}
          />
        </mesh>
        <mesh position={[0, 4.15, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[8.2, 0.88]} />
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
