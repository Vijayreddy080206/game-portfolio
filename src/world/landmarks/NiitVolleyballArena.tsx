import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  BallCollider,
  CuboidCollider,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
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

  const [cx, cz] = VOLLEYBALL_CENTER; // [44, -82]

  const { archGeo, courtGeo, ballGeo, niitBannerTex } = useMemo(() => {
    const aParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(26, 0.04, 10, 0.02, 1), color: '#68B04A', y: 0.02, z: -2.0 },
      { geo: new THREE.CylinderGeometry(0.95, 1.15, 5.6, 8), color: '#991B1B', x: -7.2, y: 2.8 },
      { geo: new THREE.CylinderGeometry(0.95, 1.15, 5.6, 8), color: '#991B1B', x: 7.2, y: 2.8 },
      { geo: buildBeveledBoxGeo(2.6, 1.0, 2.6, 0.1, 2), color: '#F5F5F0', x: -7.2, y: 0.5 },
      { geo: buildBeveledBoxGeo(2.6, 1.0, 2.6, 0.1, 2), color: '#F5F5F0', x: 7.2, y: 0.5 },
      { geo: buildBeveledBoxGeo(16.4, 1.3, 1.6, 0.1, 2), color: '#14532D', y: 5.4 },
      { geo: buildBeveledBoxGeo(12.2, 0.65, 1.2, 0.08, 2), color: '#F5F5F0', y: 6.35 },
      { geo: buildBeveledBoxGeo(3.4, 0.65, 1.0, 0.08, 2), color: '#22C55E', y: 6.95 },
    ];

    const cParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(16.4, 0.04, 10.4, 0.02, 1), color: '#E8C690', y: 0.02 },
      { geo: buildBeveledBoxGeo(15.6, 0.02, 0.25, 0.01, 1), color: '#FFFFFF', y: 0.045, z: -4.8 },
      { geo: buildBeveledBoxGeo(15.6, 0.02, 0.25, 0.01, 1), color: '#FFFFFF', y: 0.045, z: 4.8 },
      { geo: buildBeveledBoxGeo(0.25, 0.02, 9.8, 0.01, 1), color: '#FFFFFF', x: 7.7, y: 0.045 },
      { geo: buildBeveledBoxGeo(0.25, 0.02, 9.8, 0.01, 1), color: '#FFFFFF', x: -7.7, y: 0.045 },
      // East, North & South retaining curbs (West -X open for easy entry)
      { geo: buildBeveledBoxGeo(0.5, 0.85, 10.6, 0.06, 2), color: '#065F46', x: 8.3, y: 0.42 },
      { geo: buildBeveledBoxGeo(16.8, 0.85, 0.5, 0.06, 2), color: '#065F46', y: 0.42, z: -5.2 },
      { geo: buildBeveledBoxGeo(16.8, 0.85, 0.5, 0.06, 2), color: '#065F46', y: 0.42, z: 5.2 },
      // Cylindrical Net Poles + Crisp Net
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 2.7, 10), color: '#1E293B', y: 1.35, z: -4.9 },
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 2.7, 10), color: '#1E293B', y: 1.35, z: 4.9 },
      { geo: buildBeveledBoxGeo(0.1, 0.15, 10.0, 0.02, 1), color: '#F8FAFC', y: 2.55 },
      { geo: buildBeveledBoxGeo(0.06, 1.0, 9.8, 0.01, 1), color: '#E2E8F0', y: 1.95 },
      // Scoreboard stanchion
      { geo: new THREE.CylinderGeometry(0.16, 0.18, 3.0, 8), color: '#1E293B', y: 1.5, z: -6.2 },
      { geo: buildBeveledBoxGeo(5.3, 1.7, 0.35, 0.06, 2), color: '#0F172A', y: 3.3, z: -6.2 },
    ];

    // Stylized spherical textured volleyball (white / blue / gold panels)
    const bGeo = mergeColoredGeometries([
      { geo: new THREE.IcosahedronGeometry(0.62, 2), color: '#F8FAFC' },
      { geo: new THREE.CylinderGeometry(0.635, 0.635, 0.24, 14), color: '#2563EB' },
      { geo: new THREE.CylinderGeometry(0.635, 0.635, 0.2, 14), color: '#FACC15', rz: Math.PI / 2 },
    ]);

    return {
      archGeo: mergeColoredGeometries(aParts),
      courtGeo: mergeColoredGeometries(cParts),
      ballGeo: bGeo,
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

  useEffect(() => {
    if (resetNonce === 0 || !ballRef.current) return;
    resetBallTimerRef.current = null;
    ballRef.current.setTranslation({ x: cx - 4.0, y: 1.2, z: cz }, true);
    ballRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    ballRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
    wasWestRef.current = true;
  }, [resetNonce, cx, cz]);

  const launchVolleyball = (ball: RapierRigidBody) => {
    if (hitCooldownRef.current > 0) return;
    hitCooldownRef.current = 0.6;
    const p = ball.translation();
    const zNudge = Math.max(-2.6, Math.min(2.6, (cz - p.z) * 0.5));
    ball.setLinvel({ x: 8.8, y: 10.6, z: zNudge }, true);
    ball.setAngvel({ x: 3.5, y: 2.0, z: -4.5 }, true);
    soundEngine.playVolleyballBoing();
  };

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (scoreCooldownRef.current > 0) scoreCooldownRef.current -= dt;
    if (hitCooldownRef.current > 0) hitCooldownRef.current -= dt;

    if (flagRef.current) {
      flagRef.current.rotation.z =
        Math.sin(clock.getElapsedTime() * 2.6 + 1.0) * 0.09;
    }

    const ball = ballRef.current;
    if (!ball) return;
    const p = ball.translation();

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

    if (p.x < cx - 0.4) {
      wasWestRef.current = true;
      const vDist = Math.hypot(liveVehiclePose.x - p.x, liveVehiclePose.z - p.z);
      if (vDist < 1.9 && hitCooldownRef.current <= 0 && liveVehiclePose.speedKmh > 3) {
        launchVolleyball(ball);
      }
    }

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
      {/* NIIT University Campus Arch anchored at [26, 0, -86] behind [22, -74] bay */}
      <group
        position={[26, 0, -86]}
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
          <CuboidCollider args={[1.3, 2.8, 1.3]} position={[-7.2, 2.8, 0]} />
          <CuboidCollider args={[1.3, 2.8, 1.3]} position={[7.2, 2.8, 0]} />
        </RigidBody>
        <mesh geometry={archGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

        <mesh position={[0, 5.4, 0.84]}>
          <planeGeometry args={[10.4, 2.0]} />
          <meshStandardMaterial
            map={niitBannerTex}
            emissive="#BBF7D0"
            emissiveMap={niitBannerTex}
            emissiveIntensity={isNight ? 1.1 : 0.25}
          />
        </mesh>

        <mesh ref={flagRef} position={[0, 7.8, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 1.3, 6]} />
          <meshStandardMaterial color="#F8FAFC" />
          <mesh position={[0.6, 0.35, 0]}>
            <boxGeometry args={[1.1, 0.56, 0.08]} />
            <meshStandardMaterial color="#22C55E" roughness={0.8} />
          </mesh>
        </mesh>
      </group>

      {/* Playable Volleyball Arena at [44, -82] */}
      <group position={[cx, 0, cz]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[0.25, 0.5, 5.3]} position={[8.3, 0.4, 0]} />
          <CuboidCollider args={[8.4, 0.5, 0.25]} position={[0, 0.4, -5.2]} />
          <CuboidCollider args={[8.4, 0.5, 0.25]} position={[0, 0.4, 5.2]} />
          <CuboidCollider args={[0.12, 0.72, 4.9]} position={[0, 0.75, 0]} />
        </RigidBody>

        <mesh geometry={courtGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

        <mesh position={[0, 3.3, -6.02]}>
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

      {/* Bouncy Low-Poly Volleyball */}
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
        <mesh geometry={ballGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
      </RigidBody>
    </group>
  );
}
