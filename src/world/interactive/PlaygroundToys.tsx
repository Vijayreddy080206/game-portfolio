import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { BOWLING_CENTER } from '../../data/journeyData';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { liveVehiclePose, shockwaveState } from '../../engine/inputState';

export interface StuntRampDef {
  id: string;
  x: number;
  z: number;
  rotY: number; // rotation around Y so ramp ascends along local -Z
}

export const STUNT_RAMPS: StuntRampDef[] = [
  // Center-East connector heading +X toward Ionic Pulse
  { id: 'ramp-east', x: 24, z: -6, rotY: -Math.PI / 2 },
  // South-East straight heading +X
  { id: 'ramp-south', x: 22, z: 48, rotY: -Math.PI / 2 },
  // West Loop straight heading -Z toward YT Studio
  { id: 'ramp-west', x: -46, z: -19, rotY: 0 },
];

const HURDLE_POSITIONS: [number, number, number][] = [
  [22, 0, 12],
  [-22, 0, 26],
  [22, 0, -26],
];

const STATIC_USER_DATA = { isStaticObstacle: true };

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
  const plankRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const lastShockNonceRef = useRef(shockwaveState.nonce);
  const [pinsDown, setPinsDown] = useState(0);
  const strikeAnnouncedRef = useRef(false);
  const pinCheckTimerRef = useRef(0);
  const resetPadCooldownRef = useRef(0);

  const [bx, bz] = BOWLING_CENTER; // [24, 24]

  // 10 classic triangle bowling pin positions on the East end of the alley
  const pinPositions = useMemo<[number, number, number][]>(() => {
    const pins: [number, number, number][] = [];
    const baseX = bx + 3.2;
    const rows = 4;
    const spacingZ = 0.85;
    const spacingX = 0.82;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= r; c++) {
        const px = baseX + r * spacingX;
        const pz = bz + (c - r * 0.5) * spacingZ;
        pins.push([px, 0.58, pz]);
      }
    }
    return pins;
  }, [bx, bz]);

  // 3 breakable wooden hurdles (each has 3 dynamic planks between 2 posts)
  const hurdlePlanks = useMemo(() => {
    const list: { id: string; pos: [number, number, number] }[] = [];
    HURDLE_POSITIONS.forEach(([hx, , hz], hIdx) => {
      [0.45, 0.95, 1.45].forEach((py, pIdx) => {
        list.push({
          id: `${hIdx}-${pIdx}`,
          pos: [hx, py, hz],
        });
      });
    });
    return list;
  }, []);

  const { rampGeo, alleyGeo, pinGeo, postGeo, plankGeo } = useMemo(() => {
    // Stepped voxel stunt ramp (non-overlapping curbs at x=±1.88 outside w=3.5 deck)
    const rBoxes: VoxelBox[] = [
      { x: 0, y: 0.14, z: 1.8, w: 3.5, h: 0.28, d: 1.2, color: '#F59E0B' },
      { x: 0, y: 0.28, z: 0.7, w: 3.5, h: 0.56, d: 1.2, color: '#EA580C' },
      { x: 0, y: 0.43, z: -0.4, w: 3.5, h: 0.86, d: 1.2, color: '#DC2626' },
      { x: 0, y: 0.56, z: -1.5, w: 3.5, h: 1.12, d: 1.2, color: '#E10600' },
      // Side safety curbs (strictly outside x=±1.75)
      { x: -1.89, y: 0.48, z: 0.2, w: 0.24, h: 0.3, d: 4.4, color: '#F8FAFC' },
      { x: 1.89, y: 0.48, z: 0.2, w: 0.24, h: 0.3, d: 4.4, color: '#F8FAFC' },
      // Chevron arrow accents sitting cleanly above deck
      { x: 0, y: 0.59, z: 0.7, w: 1.2, h: 0.05, d: 0.45, color: '#FEF08A' },
      { x: 0, y: 1.15, z: -1.5, w: 1.4, h: 0.05, d: 0.45, color: '#FEF08A' },
    ];

    // Bowling Alley base, clean non-overlapping gutters & North-edge scoreboard facing South (+Z)
    const aBoxes: VoxelBox[] = [
      { x: 0, y: 0.02, z: 0, w: 14.2, h: 0.04, d: 5.0, color: '#D9A066' },
      { x: -0.1, y: 0.045, z: -1.6, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
      { x: -0.1, y: 0.045, z: 0, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
      { x: -0.1, y: 0.045, z: 1.6, w: 13.6, h: 0.015, d: 0.16, color: '#B87D44' },
      // North, South gutters stopping before East endstop (x <= 7.05)
      { x: -0.05, y: 0.28, z: -2.7, w: 14.1, h: 0.56, d: 0.4, color: '#1E1B4B' },
      { x: -0.05, y: 0.28, z: 2.7, w: 14.1, h: 0.56, d: 0.4, color: '#1E1B4B' },
      { x: 7.28, y: 0.38, z: 0, w: 0.48, h: 0.76, d: 5.8, color: '#EF4444' },
      // Overhead scoreboard stand on North edge (z = -3.6) facing South (+Z) toward camera
      { x: 1.0, y: 1.75, z: -3.6, w: 0.35, h: 3.5, d: 0.35, color: '#1E293B' },
      { x: 5.4, y: 1.75, z: -3.6, w: 0.35, h: 3.5, d: 0.35, color: '#1E293B' },
      { x: 3.2, y: 3.1, z: -3.6, w: 5.2, h: 1.45, d: 0.46, color: '#1E1B4B' },
    ];

    // Classic white & red striped voxel bowling pin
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

    return {
      rampGeo: buildVoxelGeometry(rBoxes),
      alleyGeo: buildVoxelGeometry(aBoxes),
      pinGeo: buildVoxelGeometry(pBoxes),
      postGeo: psGeo,
      plankGeo: plGeo,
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
    };
  }, [rampGeo, alleyGeo, pinGeo, postGeo, plankGeo]);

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

  useEffect(() => {
    if (resetNonce === 0) return;
    resetPins();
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

    // 1. Apply H-horn shockwave to pins & hurdle planks
    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      const sx = shockwaveState.x;
      const sz = shockwaveState.z;
      const push = (rb: RapierRigidBody, force: number) => {
        const t = rb.translation();
        const dx = t.x - sx;
        const dz = t.z - sz;
        const d = Math.hypot(dx, dz);
        if (d < 9.0 && d > 0.05) {
          const f = (1 - d / 9.0) * force;
          rb.applyImpulse(
            { x: (dx / d) * f, y: f * 0.45, z: (dz / d) * f },
            true,
          );
        }
      };
      pinRefs.current.forEach((rb) => push(rb, 3.8));
      plankRefs.current.forEach((rb) => push(rb, 4.4));
    }

    // 2. Check bowling pins fallen state (~4 Hz)
    pinCheckTimerRef.current += dt;
    if (pinCheckTimerRef.current >= 0.25) {
      pinCheckTimerRef.current = 0;
      let knocked = 0;
      pinRefs.current.forEach((rb) => {
        const rot = rb.rotation();
        // Up-vector Y component of quaternion: 1 - 2*(x^2 + z^2)
        const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
        const pos = rb.translation();
        if (upY < 0.72 || pos.y < 0.35) {
          knocked++;
        }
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
    }

    // 3. Bowling reset pad check ([bx - 8.2, bz])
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
  });

  return (
    <group>
      {/* 3 Voxel Stunt Ramps */}
      {STUNT_RAMPS.map((ramp) => (
        <group key={ramp.id} position={[ramp.x, 0, ramp.z]} rotation={[0, ramp.rotY, 0]}>
          <RigidBody type="fixed" colliders={false}>
            {/* Smooth sloped wedge collider */}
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

      {/* 10-Pin Voxel Bowling Alley at [24, 24] */}
      <group position={[bx, 0, bz]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[7.4, 0.28, 0.22]} position={[0, 0.28, -2.7]} />
          <CuboidCollider args={[7.4, 0.28, 0.22]} position={[0, 0.28, 2.7]} />
          <CuboidCollider args={[0.25, 0.45, 2.9]} position={[7.3, 0.45, 0]} />
        </RigidBody>
        <mesh geometry={alleyGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        {/* Bowling Scoreboard facing South (+Z) toward camera */}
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
          position={[-8.2, 0.03, 0]}
          onClick={(e) => {
            e.stopPropagation();
            resetPins();
            soundEngine.playUiChime();
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.4, 1.75, 24]} />
            <meshStandardMaterial
              color="#FB7185"
              emissive="#E11D48"
              emissiveIntensity={0.9}
            />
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

      {/* 3 Breakable Wooden Hurdles / Barricades */}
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
