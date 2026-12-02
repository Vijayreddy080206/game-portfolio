import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { BOWLING_CENTER, DOMINO_CENTER } from '../../data/journeyData';
import { STUNT_RAMPS } from '../islandLayout';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { liveVehiclePose, shockwaveState } from '../../engine/inputState';

const HURDLE_POSITIONS: [number, number, number][] = [
  [48, 0, 14],
  [-18, 0, 48],
  [-74, 0, -20],
];

const STATIC_USER_DATA = { isStaticObstacle: true };

const DOMINO_COLORS = [
  '#E10600',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
];

function createBowlingSignTexture(knocked: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = knocked >= 8 ? '#FACC15' : '#FB7185';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NH-44 VOXEL BOWLING', 256, 48);
    ctx.fillStyle = knocked >= 8 ? '#FDE047' : '#FCA5A5';
    ctx.font = 'bold 40px "JetBrains Mono", monospace';
    ctx.fillText(
      knocked >= 10 ? 'STRIKE! 10 / 10' : `PINS DOWN: ${knocked} / 10`,
      256,
      98,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function PlaygroundToys() {
  const resetNonce = useWorldStore((s) => s.resetNonce);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);

  const pinRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const dominoRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const plankRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const turbineBladesRef = useRef<THREE.Group>(null);
  const lastShockNonceRef = useRef(shockwaveState.nonce);

  const [pinsDown, setPinsDown] = useState(0);
  const strikeAnnouncedRef = useRef(false);
  const dominoAnnouncedRef = useRef(false);
  const pinCheckTimerRef = useRef(0);
  const resetPadCooldownRef = useRef(0);
  const dominoPadCooldownRef = useRef(0);

  const [bx, bz] = BOWLING_CENTER; // [26, 26]
  const [dx, dz] = DOMINO_CENTER; // [26, 39]

  // 10 classic triangle bowling pins
  const pinPositions = useMemo<[number, number, number][]>(() => {
    const pins: [number, number, number][] = [];
    const baseX = bx + 3.2;
    const rows = 4;
    const spacingZ = 0.85;
    const spacingX = 0.82;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= r; c++) {
        pins.push([
          baseX + r * spacingX,
          0.58,
          bz + (c - r * 0.5) * spacingZ,
        ]);
      }
    }
    return pins;
  }, [bx, bz]);

  // 16 tall colorful voxel dominoes arranged along a sweeping S-curve
  const dominoDefs = useMemo(() => {
    const list: {
      idx: number;
      pos: [number, number, number];
      rotY: number;
      color: string;
    }[] = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const px = dx - 7.5 + t * 15.0;
      const pz = dz + Math.sin(t * Math.PI * 1.4) * 2.6;
      const nextT = Math.min(1, (i + 1) / (count - 1));
      const nx = dx - 7.5 + nextT * 15.0;
      const nz = dz + Math.sin(nextT * Math.PI * 1.4) * 2.6;
      const angle = i < count - 1 ? Math.atan2(nx - px, nz - pz) : list[i - 1].rotY;
      list.push({
        idx: i,
        pos: [px, 0.96, pz],
        rotY: angle,
        color: DOMINO_COLORS[i % DOMINO_COLORS.length],
      });
    }
    return list;
  }, [dx, dz]);

  const hurdlePlanks = useMemo(() => {
    const list: { id: string; pos: [number, number, number] }[] = [];
    HURDLE_POSITIONS.forEach(([hx, , hz], hIdx) => {
      [0.45, 0.95, 1.45].forEach((py, pIdx) => {
        list.push({ id: `${hIdx}-${pIdx}`, pos: [hx, py, hz] });
      });
    });
    return list;
  }, []);

  const { rampGeo, alleyGeo, pinGeo, postGeo, plankGeo, turbineGeo, bladesGeo } =
    useMemo(() => {
      const rBoxes: VoxelBox[] = [
        { x: 0, y: 0.14, z: 1.8, w: 3.5, h: 0.28, d: 1.2, color: '#F59E0B' },
        { x: 0, y: 0.28, z: 0.7, w: 3.5, h: 0.56, d: 1.2, color: '#EA580C' },
        { x: 0, y: 0.43, z: -0.4, w: 3.5, h: 0.86, d: 1.2, color: '#DC2626' },
        { x: 0, y: 0.56, z: -1.5, w: 3.5, h: 1.12, d: 1.2, color: '#E10600' },
        { x: -1.89, y: 0.48, z: 0.2, w: 0.24, h: 0.3, d: 4.4, color: '#F8FAFC' },
        { x: 1.89, y: 0.48, z: 0.2, w: 0.24, h: 0.3, d: 4.4, color: '#F8FAFC' },
        { x: 0, y: 0.59, z: 0.7, w: 1.2, h: 0.05, d: 0.45, color: '#FEF08A' },
        { x: 0, y: 1.15, z: -1.5, w: 1.4, h: 0.05, d: 0.45, color: '#FEF08A' },
      ];

      const aBoxes: VoxelBox[] = [
        { x: 0, y: 0.02, z: 0, w: 14.2, h: 0.04, d: 5.0, color: '#D9A066' },
        { x: -0.1, y: 0.045, z: -1.6, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
        { x: -0.1, y: 0.045, z: 0, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
        { x: -0.1, y: 0.045, z: 1.6, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
        { x: -0.05, y: 0.28, z: -2.7, w: 14.1, h: 0.56, d: 0.4, color: '#1E1B4B' },
        { x: -0.05, y: 0.28, z: 2.7, w: 14.1, h: 0.56, d: 0.4, color: '#1E1B4B' },
        { x: 7.28, y: 0.38, z: 0, w: 0.48, h: 0.76, d: 5.8, color: '#EF4444' },
        { x: 1.0, y: 1.75, z: -3.6, w: 0.35, h: 3.5, d: 0.35, color: '#1E293B' },
        { x: 5.4, y: 1.75, z: -3.6, w: 0.35, h: 3.5, d: 0.35, color: '#1E293B' },
        { x: 3.2, y: 3.1, z: -3.6, w: 5.2, h: 1.45, d: 0.46, color: '#1E1B4B' },
      ];

      const pBoxes: VoxelBox[] = [
        { x: 0, y: -0.22, z: 0, w: 0.36, h: 0.46, d: 0.36, color: '#F8FAFC' },
        { x: 0, y: 0.1, z: 0, w: 0.28, h: 0.18, d: 0.28, color: '#DC2626' },
        { x: 0, y: 0.28, z: 0, w: 0.22, h: 0.2, d: 0.22, color: '#F8FAFC' },
        { x: 0, y: 0.44, z: 0, w: 0.26, h: 0.18, d: 0.26, color: '#F8FAFC' },
      ];

      const psGeo = buildVoxelGeometry([
        { x: -2.3, y: 0.85, z: 0, w: 0.36, h: 1.7, d: 0.36, color: '#78350F' },
        { x: 2.3, y: 0.85, z: 0, w: 0.36, h: 1.7, d: 0.36, color: '#78350F' },
      ]);

      const plGeo = buildVoxelGeometry([
        { x: -1.4, y: 0, z: 0, w: 1.4, h: 0.28, d: 0.24, color: '#F97316' },
        { x: 0, y: 0, z: 0, w: 1.4, h: 0.28, d: 0.24, color: '#F8FAFC' },
        { x: 1.4, y: 0, z: 0, w: 1.4, h: 0.28, d: 0.24, color: '#F97316' },
      ]);

      // North-East Hill Wind Turbine Tower
      const tbGeo = buildVoxelGeometry([
        { x: 0, y: 0.45, z: 0, w: 1.8, h: 0.9, d: 1.8, color: '#94A3B8' },
        { x: 0, y: 4.5, z: 0, w: 0.72, h: 8.2, d: 0.72, color: '#F8FAFC' },
        { x: 0, y: 8.6, z: 0.25, w: 1.0, h: 0.9, d: 1.6, color: '#E2E8F0' },
      ]);

      // 3-Blade Wind Turbine Rotor
      const blBoxes: VoxelBox[] = [
        { x: 0, y: 0, z: 0, w: 0.55, h: 0.55, d: 0.5, color: '#E10600' },
        { x: 0, y: 2.1, z: 0.15, w: 0.38, h: 3.8, d: 0.12, color: '#F8FAFC' },
        { x: -1.8, y: -1.05, z: 0.15, w: 3.2, h: 0.38, d: 0.12, color: '#F8FAFC' },
        { x: 1.8, y: -1.05, z: 0.15, w: 3.2, h: 0.38, d: 0.12, color: '#F8FAFC' },
      ];

      return {
        rampGeo: buildVoxelGeometry(rBoxes),
        alleyGeo: buildVoxelGeometry(aBoxes),
        pinGeo: buildVoxelGeometry(pBoxes),
        postGeo: psGeo,
        plankGeo: plGeo,
        turbineGeo: tbGeo,
        bladesGeo: buildVoxelGeometry(blBoxes),
      };
    }, []);

  const bowlingSignTex = useMemo(
    () => createBowlingSignTexture(pinsDown),
    [pinsDown],
  );

  useEffect(() => {
    return () => {
      rampGeo.dispose();
      alleyGeo.dispose();
      pinGeo.dispose();
      postGeo.dispose();
      plankGeo.dispose();
      turbineGeo.dispose();
      bladesGeo.dispose();
    };
  }, [rampGeo, alleyGeo, pinGeo, postGeo, plankGeo, turbineGeo, bladesGeo]);

  useEffect(() => {
    return () => {
      bowlingSignTex.dispose();
    };
  }, [bowlingSignTex]);

  const resetPins = () => {
    pinPositions.forEach((pos, idx) => {
      const rb = pinRefs.current.get(idx);
      if (rb) {
        rb.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    setPinsDown(0);
    strikeAnnouncedRef.current = false;
  };

  const resetDominoes = () => {
    const q = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 1, 0);
    dominoDefs.forEach((d) => {
      const rb = dominoRefs.current.get(d.idx);
      if (rb) {
        q.setFromAxisAngle(axis, d.rotY);
        rb.setTranslation({ x: d.pos[0], y: d.pos[1], z: d.pos[2] }, true);
        rb.setRotation(q, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    dominoAnnouncedRef.current = false;
  };

  useEffect(() => {
    if (resetNonce === 0) return;
    resetPins();
    resetDominoes();
    hurdlePlanks.forEach((pl) => {
      const rb = plankRefs.current.get(pl.id);
      if (rb) {
        rb.setTranslation({ x: pl.pos[0], y: pl.pos[1], z: pl.pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
  }, [resetNonce]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (resetPadCooldownRef.current > 0) resetPadCooldownRef.current -= dt;
    if (dominoPadCooldownRef.current > 0) dominoPadCooldownRef.current -= dt;

    if (turbineBladesRef.current) {
      turbineBladesRef.current.rotation.z -= dt * 1.35;
    }

    // Apply H-horn shockwave to pins, dominoes & hurdles
    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      const sx = shockwaveState.x;
      const sz = shockwaveState.z;
      const push = (rb: RapierRigidBody, force: number) => {
        const t = rb.translation();
        const dx2 = t.x - sx;
        const dz2 = t.z - sz;
        const d = Math.hypot(dx2, dz2);
        if (d < 9.0 && d > 0.05) {
          const f = (1 - d / 9.0) * force;
          rb.applyImpulse(
            { x: (dx2 / d) * f, y: f * 0.45, z: (dz2 / d) * f },
            true,
          );
        }
      };
      pinRefs.current.forEach((rb) => push(rb, 3.8));
      dominoRefs.current.forEach((rb) => push(rb, 3.6));
      plankRefs.current.forEach((rb) => push(rb, 4.4));
    }

    // Check bowling & domino states (~4 Hz)
    pinCheckTimerRef.current += dt;
    if (pinCheckTimerRef.current >= 0.25) {
      pinCheckTimerRef.current = 0;
      let knocked = 0;
      pinRefs.current.forEach((rb) => {
        const rot = rb.rotation();
        const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
        const pos = rb.translation();
        if (upY < 0.72 || pos.y < 0.35) knocked++;
      });
      if (knocked !== pinsDown) {
        setPinsDown(knocked);
        if (knocked >= 8 && !strikeAnnouncedRef.current) {
          strikeAnnouncedRef.current = true;
          soundEngine.playScoreChime();
          triggerGpRadio(
            knocked >= 10
              ? 'GP: STRIKE! All 10 bowling pins scattered!'
              : `GP: Big spare! ${knocked}/10 bowling pins knocked down!`,
          );
        }
      }

      if (!dominoAnnouncedRef.current) {
        let fallenDominoes = 0;
        dominoRefs.current.forEach((rb) => {
          const rot = rb.rotation();
          const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
          if (upY < 0.65) fallenDominoes++;
        });
        if (fallenDominoes >= 12) {
          dominoAnnouncedRef.current = true;
          soundEngine.playScoreChime();
          triggerGpRadio('GP: Domino chain complete! 16-tile cascade cleared!');
        }
      }
    }

    // Bowling reset pad
    const distReset = Math.hypot(
      liveVehiclePose.x - (bx - 8.2),
      liveVehiclePose.z - bz,
    );
    if (distReset < 2.2 && resetPadCooldownRef.current <= 0 && pinsDown > 0) {
      resetPadCooldownRef.current = 2.0;
      resetPins();
      soundEngine.playUiChime();
      triggerGpRadio('GP: Bowling pins racked fresh for another roll!');
    }

    // Domino reset pad ([dx - 10, dz])
    const distDominoReset = Math.hypot(
      liveVehiclePose.x - (dx - 10),
      liveVehiclePose.z - dz,
    );
    if (distDominoReset < 2.1 && dominoPadCooldownRef.current <= 0) {
      dominoPadCooldownRef.current = 2.5;
      resetDominoes();
      soundEngine.playUiChime();
    }
  });

  return (
    <group>
      {/* 3 Voxel Stunt Ramps */}
      {STUNT_RAMPS.map((ramp) => (
        <group key={ramp.id} position={[ramp.x, 0, ramp.z]} rotation={[0, ramp.rotY, 0]}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider
              args={[1.95, 0.16, 2.35]}
              position={[0, 0.44, 0.15]}
              rotation={[0.24, 0, 0]}
              friction={0}
            />
          </RigidBody>
          <mesh geometry={rampGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </group>
      ))}

      {/* North-East Headland Wind Turbine at [92, 0, -56] */}
      <group position={[92, 0, -56]} rotation={[0, -0.5, 0]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[0.9, 4.5, 0.9]} position={[0, 4.5, 0]} />
        </RigidBody>
        <mesh geometry={turbineGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <group ref={turbineBladesRef} position={[0, 8.6, 1.08]}>
          <mesh geometry={bladesGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
        </group>
      </group>

      {/* 10-Pin Voxel Bowling Alley at [26, 26] */}
      <group position={[bx, 0, bz]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[7.4, 0.28, 0.22]} position={[0, 0.28, -2.7]} />
          <CuboidCollider args={[7.4, 0.28, 0.22]} position={[0, 0.28, 2.7]} />
          <CuboidCollider args={[0.25, 0.45, 2.9]} position={[7.3, 0.45, 0]} />
        </RigidBody>
        <mesh geometry={alleyGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        <mesh position={[3.2, 3.1, -3.35]}>
          <planeGeometry args={[4.8, 1.2]} />
          <meshStandardMaterial
            map={bowlingSignTex}
            emissive="#FFFFFF"
            emissiveMap={bowlingSignTex}
            emissiveIntensity={0.65}
          />
        </mesh>

        {/* Bowling Reset Pad */}
        <group
          position={[-8.2, 0.036, 0]}
          onClick={(e) => {
            e.stopPropagation();
            resetPins();
            soundEngine.playUiChime();
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.4, 1.75, 24]} />
            <meshStandardMaterial color="#FB7185" emissive="#E11D48" emissiveIntensity={0.9} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
            <circleGeometry args={[1.38, 24]} />
            <meshStandardMaterial color="#FB7185" transparent opacity={0.22} />
          </mesh>
        </group>
      </group>

      {/* 10 Dynamic Rapier Bowling Pins */}
      {pinPositions.map((pos, idx) => (
        <RigidBody
          key={`pin-${idx}`}
          ref={(el) => {
            if (el) pinRefs.current.set(idx, el);
            else pinRefs.current.delete(idx);
          }}
          position={pos}
          colliders={false}
          restitution={0.45}
          friction={0.4}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if (
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle ||
              (other && other.isDynamic())
            ) {
              soundEngine.playPinStrike();
            }
          }}
        >
          <CylinderCollider args={[0.48, 0.19]} mass={0.28} />
          <mesh geometry={pinGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* 16-Tile Curved Domino Chain at [26, 39] */}
      <group
        position={[dx - 10, 0.036, dz]}
        onClick={(e) => {
          e.stopPropagation();
          resetDominoes();
          soundEngine.playUiChime();
        }}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.2, 1.55, 24]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
          <circleGeometry args={[1.18, 24]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.22} />
        </mesh>
      </group>

      {dominoDefs.map((dom) => (
        <RigidBody
          key={`dom-${dom.idx}`}
          ref={(el) => {
            if (el) dominoRefs.current.set(dom.idx, el);
            else dominoRefs.current.delete(dom.idx);
          }}
          position={dom.pos}
          rotation={[0, dom.rotY, 0]}
          colliders={false}
          restitution={0.25}
          friction={0.45}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if (
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle ||
              (other && other.isDynamic())
            ) {
              soundEngine.playVoxelPop(0.75);
            }
          }}
        >
          <CuboidCollider args={[0.42, 0.94, 0.15]} mass={0.35} />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.84, 1.88, 0.3]} />
            <meshStandardMaterial color={dom.color} roughness={0.82} metalness={0.05} />
          </mesh>
        </RigidBody>
      ))}

      {/* 3 Breakable Wooden Hurdles */}
      {HURDLE_POSITIONS.map((pos, hIdx) => (
        <group key={`hurdle-posts-${hIdx}`} position={pos}>
          <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
            <CuboidCollider args={[0.2, 0.85, 0.2]} position={[-2.3, 0.85, 0]} />
            <CuboidCollider args={[0.2, 0.85, 0.2]} position={[2.3, 0.85, 0]} />
          </RigidBody>
          <mesh geometry={postGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </group>
      ))}
      {hurdlePlanks.map((pl) => (
        <RigidBody
          key={pl.id}
          ref={(el) => {
            if (el) plankRefs.current.set(pl.id, el);
            else plankRefs.current.delete(pl.id);
          }}
          position={pl.pos}
          colliders={false}
          restitution={0.3}
          friction={0.5}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if ((other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle) {
              soundEngine.playVoxelPop(1.0);
            }
          }}
        >
          <CuboidCollider args={[2.1, 0.14, 0.12]} mass={0.32} />
          <mesh geometry={plankGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}
    </group>
  );
}
