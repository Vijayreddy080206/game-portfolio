import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  BallCollider,
  CuboidCollider,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { VOLLEYBALL_CENTER } from '../../data/journeyData';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { liveVehiclePose } from '../../engine/inputState';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

function createNiitBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14532D';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NIIT UNIVERSITY', 256, 54);
    ctx.fillStyle = '#BBF7D0';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('NEEMRANA · B.TECH CSE (DATA SCIENCE)', 256, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScoreboardTexture(score: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 502, 150);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 28px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NIIT VOLLEYBALL ARENA', 256, 52);
    ctx.fillStyle = '#4ADE80';
    ctx.font = 'bold 54px "JetBrains Mono", monospace';
    ctx.fillText(`POINTS: ${score}`, 256, 118);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function NiitVolleyballArena() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const volleyballScore = useWorldStore((s) => s.volleyballScore);
  const incrementVolleyballScore = useWorldStore((s) => s.incrementVolleyballScore);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const resetNonce = useWorldStore((s) => s.resetNonce);

  const ballRef = useRef<RapierRigidBody>(null);
  const flagRef = useRef<THREE.Mesh>(null);
  const wasWestRef = useRef(true);
  const scoreCooldownRef = useRef(0);
  const hitCooldownRef = useRef(0);
  const resetBallTimerRef = useRef<number | null>(null);

  const [cx, cz] = VOLLEYBALL_CENTER; // [23, -58]

  const { archGeo, courtGeo, ballGeo, niitBannerTex } = useMemo(() => {
    const aBoxes: VoxelBox[] = [
      { x: 0, y: 0.014, z: -72, w: 28, h: 0.025, d: 12, color: '#78B452' },
      { x: -7.2, y: 2.8, z: -67.5, w: 2.0, h: 5.6, d: 2.0, color: '#991B1B' },
      { x: 7.2, y: 2.8, z: -67.5, w: 2.0, h: 5.6, d: 2.0, color: '#991B1B' },
      { x: -7.2, y: 0.5, z: -67.5, w: 2.6, h: 1.0, d: 2.6, color: '#F5F5F0' },
      { x: 7.2, y: 0.5, z: -67.5, w: 2.6, h: 1.0, d: 2.6, color: '#F5F5F0' },
      { x: 0, y: 5.4, z: -67.5, w: 16.4, h: 1.3, d: 1.6, color: '#14532D' },
      { x: 0, y: 6.35, z: -67.5, w: 12.2, h: 0.65, d: 1.2, color: '#F5F5F0' },
      { x: 0, y: 6.95, z: -67.5, w: 3.4, h: 0.65, d: 1.0, color: '#22C55E' },
    ];

    const cBoxes: VoxelBox[] = [
      { x: 0, y: 0.02, z: 0, w: 16.4, h: 0.04, d: 10.4, color: '#E8C690' },
      { x: 0, y: 0.045, z: -4.8, w: 15.6, h: 0.02, d: 0.25, color: '#FFFFFF' },
      { x: 0, y: 0.045, z: 4.8, w: 15.6, h: 0.02, d: 0.25, color: '#FFFFFF' },
      { x: 7.7, y: 0.045, z: 0, w: 0.25, h: 0.02, d: 9.8, color: '#FFFFFF' },
      { x: -7.7, y: 0.045, z: 0, w: 0.25, h: 0.02, d: 9.8, color: '#FFFFFF' },
      // Retaining curbs (East, North, South)
      { x: 8.3, y: 0.35, z: 0, w: 0.4, h: 0.7, d: 10.6, color: '#22C55E' },
      { x: 0, y: 0.35, z: -5.2, w: 16.8, h: 0.7, d: 0.4, color: '#22C55E' },
      { x: 0, y: 0.35, z: 5.2, w: 16.8, h: 0.7, d: 0.4, color: '#22C55E' },
      // Central net posts & raised net band (height ~1.4m)
      { x: 0, y: 0.85, z: -4.9, w: 0.26, h: 1.7, d: 0.26, color: '#1E293B' },
      { x: 0, y: 0.85, z: 4.9, w: 0.26, h: 1.7, d: 0.26, color: '#1E293B' },
      { x: 0, y: 1.38, z: 0, w: 0.14, h: 0.22, d: 9.8, color: '#FFFFFF' },
      { x: 0, y: 0.95, z: 0, w: 0.08, h: 0.65, d: 9.6, color: '#CBD5E1' },
      // Scoreboard gantry behind North sideline
      { x: -2.4, y: 1.8, z: -6.8, w: 0.4, h: 3.6, d: 0.4, color: '#1E293B' },
      { x: 2.4, y: 1.8, z: -6.8, w: 0.4, h: 3.6, d: 0.4, color: '#1E293B' },
      { x: 0, y: 3.3, z: -6.8, w: 5.6, h: 1.7, d: 0.5, color: '#0F172A' },
    ];

    // Agile multi-panel voxel volleyball (1.05m scale)
    const bBoxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 0.96, h: 0.96, d: 0.96, color: '#FACC15' },
      { x: 0, y: 0, z: 0, w: 1.06, h: 0.66, d: 0.66, color: '#2563EB' },
      { x: 0, y: 0, z: 0, w: 0.66, h: 1.06, d: 0.66, color: '#F8FAFC' },
      { x: 0, y: 0, z: 0, w: 0.66, h: 0.66, d: 1.06, color: '#FACC15' },
    ];

    return {
      archGeo: buildVoxelGeometry(aBoxes),
      courtGeo: buildVoxelGeometry(cBoxes),
      ballGeo: buildVoxelGeometry(bBoxes),
      niitBannerTex: createNiitBannerTexture(),
    };
  }, []);

  const scoreTex = useMemo(
    () => createScoreboardTexture(volleyballScore),
    [volleyballScore],
  );

  useEffect(() => {
    return () => {
      archGeo.dispose();
      courtGeo.dispose();
      ballGeo.dispose();
      niitBannerTex.dispose();
    };
  }, [archGeo, courtGeo, ballGeo, niitBannerTex]);

  useEffect(() => {
    return () => {
      scoreTex.dispose();
    };
  }, [scoreTex]);

  // Reset volleyball cleanly on 'R'
  useEffect(() => {
    if (resetNonce === 0 || !ballRef.current) return;
    ballRef.current.setTranslation({ x: cx - 4.0, y: 1.4, z: cz }, true);
    ballRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    ballRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
    wasWestRef.current = true;
    resetBallTimerRef.current = null;
  }, [resetNonce, cx, cz]);

  const launchVolleyball = (ball: RapierRigidBody) => {
    if (hitCooldownRef.current > 0) return;
    hitCooldownRef.current = 0.35;
    const p = ball.translation();
    // Aim toward opponent East court center (cx + 4.8, cz) with parabolic arc over the 1.4m net
    const dx = cx + 4.8 - p.x;
    const dz = cz - p.z;
    const dist = Math.max(1, Math.hypot(dx, dz));
    const speedFactor = THREE.MathUtils.clamp(
      8.5 + liveVehiclePose.speedKmh * 0.04,
      8.5,
      11.5,
    );
    ball.setLinvel(
      {
        x: Math.max(8.2, (dx / dist) * speedFactor),
        y: 12.6,
        z: THREE.MathUtils.clamp((dz / dist) * 5.0 + (Math.random() - 0.5) * 1.4, -3.5, 3.5),
      },
      true,
    );
    ball.setAngvel({ x: 2.5, y: 1.5, z: -4.0 }, true);
    soundEngine.playVolleyballBoing();
  };

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (flagRef.current) {
      flagRef.current.rotation.z =
        Math.sin(clock.getElapsedTime() * 2.5) * 0.09;
    }

    if (scoreCooldownRef.current > 0) scoreCooldownRef.current -= dt;
    if (hitCooldownRef.current > 0) hitCooldownRef.current -= dt;

    const ball = ballRef.current;
    if (!ball) return;

    const p = ball.translation();

    // Auto-reset after a point scored
    if (resetBallTimerRef.current !== null) {
      resetBallTimerRef.current -= dt;
      if (resetBallTimerRef.current <= 0) {
        resetBallTimerRef.current = null;
        ball.setTranslation({ x: cx - 4.0, y: 1.8, z: cz }, true);
        ball.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.setAngvel({ x: 0, y: 0, z: 0 }, true);
        wasWestRef.current = true;
      }
      return;
    }

    // Track if ball is on player (West) half; assist launch if vehicle gets in bump range
    if (p.x < cx - 0.4) {
      wasWestRef.current = true;
      const vDist = Math.hypot(liveVehiclePose.x - p.x, liveVehiclePose.z - p.z);
      if (vDist < 1.85 && hitCooldownRef.current <= 0 && liveVehiclePose.speedKmh > 3) {
        launchVolleyball(ball);
      }
    }

    // Score as soon as ball crosses the net onto the East opponent half!
    if (
      wasWestRef.current &&
      scoreCooldownRef.current <= 0 &&
      p.x > cx + 1.0 &&
      p.x < cx + 8.6 &&
      Math.abs(p.z - cz) < 5.6
    ) {
      wasWestRef.current = false;
      scoreCooldownRef.current = 1.5;
      incrementVolleyballScore();
      soundEngine.playScoreChime();
      resetBallTimerRef.current = 1.25;
    }

    // Rescue ball if kicked far off court
    if (Math.hypot(p.x - cx, p.z - cz) > 15 || p.y < 0.05) {
      ball.setTranslation({ x: cx - 4.0, y: 1.6, z: cz }, true);
      ball.setLinvel({ x: 0, y: 0, z: 0 }, true);
      ball.setAngvel({ x: 0, y: 0, z: 0 }, true);
      wasWestRef.current = true;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group>
      {/* NIIT University Campus Arch framed behind NIIT plaza [26, -80] */}
      <group
        position={[26, 0, -12.5]}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playUiChime();
          openDrawer('niit-arch');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[1.3, 2.8, 1.3]} position={[-7.2, 2.8, -67.5]} />
          <CuboidCollider args={[1.3, 2.8, 1.3]} position={[7.2, 2.8, -67.5]} />
        </RigidBody>
        <mesh geometry={archGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        <mesh position={[0, 5.4, -66.68]}>
          <planeGeometry args={[10.4, 2.0]} />
          <meshStandardMaterial
            map={niitBannerTex}
            emissive="#BBF7D0"
            emissiveMap={niitBannerTex}
            emissiveIntensity={isNight ? 1.1 : 0.25}
          />
        </mesh>

        <mesh ref={flagRef} position={[0, 7.8, -67.5]} castShadow>
          <boxGeometry args={[0.14, 1.3, 0.14]} />
          <meshStandardMaterial color="#F8FAFC" />
          <mesh position={[0.6, 0.35, 0]}>
            <boxGeometry args={[1.1, 0.56, 0.08]} />
            <meshStandardMaterial color="#22C55E" roughness={0.8} />
          </mesh>
        </mesh>
      </group>

      {/* Playable Voxel Volleyball Court */}
      <group position={[cx, 0, cz]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[0.25, 0.5, 5.3]} position={[8.3, 0.4, 0]} />
          <CuboidCollider args={[8.4, 0.5, 0.25]} position={[0, 0.4, -5.2]} />
          <CuboidCollider args={[8.4, 0.5, 0.25]} position={[0, 0.4, 5.2]} />
          <CuboidCollider args={[0.12, 0.72, 4.9]} position={[0, 0.75, 0]} />
        </RigidBody>

        <mesh geometry={courtGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        <mesh position={[0, 3.3, -6.53]}>
          <planeGeometry args={[5.1, 1.5]} />
          <meshStandardMaterial
            map={scoreTex}
            emissive="#FFFFFF"
            emissiveMap={scoreTex}
            emissiveIntensity={0.75}
          />
        </mesh>

        {isNight && (
          <pointLight position={[0, 4.8, 0]} color="#F8FAFC" intensity={10} distance={20} />
        )}
      </group>

      {/* Bouncy Voxel Volleyball */}
      <RigidBody
        ref={ballRef}
        position={[cx - 4.0, 0.72, cz]}
        colliders={false}
        restitution={0.9}
        linearDamping={0.2}
        angularDamping={0.4}
        onCollisionEnter={(payload) => {
          const other = payload.other.rigidBody;
          const isVehicle =
            (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle === true;
          if (isVehicle && ballRef.current && liveVehiclePose.speedKmh > 3) {
            launchVolleyball(ballRef.current);
          } else if (other && other.isDynamic()) {
            soundEngine.playVolleyballBoing();
          }
        }}
      >
        <BallCollider args={[0.62]} mass={0.5} restitution={0.9} friction={0.2} />
        <mesh geometry={ballGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
      </RigidBody>
    </group>
  );
}
