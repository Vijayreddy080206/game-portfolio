import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

function createStartBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#B45309';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 34px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PULIVENDULA · AP 04', 256, 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('START GRID · NH-44 SOUTH', 256, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function PulivendulaSpawn() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const bannerFlagRef = useRef<THREE.Mesh>(null);

  const { courtyardGeo, bannerTex } = useMemo(() => {
    const boxes: VoxelBox[] = [
      // Warm terracotta courtyard tiles around [0, 68] (Spawn is [0, 64])
      { x: 0, y: 0.014, z: 68, w: 19, h: 0.025, d: 13, color: '#D98A63' },
      { x: -6.8, y: 0.02, z: 68, w: 3.8, h: 0.03, d: 11, color: '#E5A47E' },
      { x: 6.8, y: 0.02, z: 68, w: 3.8, h: 0.03, d: 11, color: '#E5A47E' },
      // AP 04 starting grid white stripes at z = 62.6
      { x: -1.8, y: 0.028, z: 62.6, w: 0.35, h: 0.02, d: 2.2, color: '#F8FAFC' },
      { x: 1.8, y: 0.028, z: 62.6, w: 0.35, h: 0.02, d: 2.2, color: '#F8FAFC' },
      { x: 0, y: 0.028, z: 61.6, w: 3.95, h: 0.02, d: 0.35, color: '#F8FAFC' },
      // Traditional South Indian archway pillars behind spawn (z = 72.5)
      { x: -5.8, y: 2.1, z: 72.5, w: 1.4, h: 4.2, d: 1.4, color: '#C87D55' },
      { x: 5.8, y: 2.1, z: 72.5, w: 1.4, h: 4.2, d: 1.4, color: '#C87D55' },
      { x: -5.8, y: 0.45, z: 72.5, w: 2.0, h: 0.9, d: 2.0, color: '#A55E3A' },
      { x: 5.8, y: 0.45, z: 72.5, w: 2.0, h: 0.9, d: 2.0, color: '#A55E3A' },
      { x: -5.8, y: 4.45, z: 72.5, w: 1.8, h: 0.55, d: 1.8, color: '#F59E0B' },
      { x: 5.8, y: 4.45, z: 72.5, w: 1.8, h: 0.55, d: 1.8, color: '#F59E0B' },
      // Sculpted lintel
      { x: 0, y: 4.25, z: 72.5, w: 12.8, h: 1.0, d: 1.2, color: '#B45309' },
      { x: 0, y: 5.0, z: 72.5, w: 9.2, h: 0.55, d: 0.95, color: '#D97706' },
      { x: 0, y: 5.55, z: 72.5, w: 2.2, h: 0.65, d: 0.8, color: '#FACC15' },
      // Courtyard warm clay walls & corner planters
      { x: -8.5, y: 0.45, z: 68, w: 0.9, h: 0.9, d: 8.4, color: '#C87D55' },
      { x: 8.5, y: 0.45, z: 68, w: 0.9, h: 0.9, d: 8.4, color: '#C87D55' },
      { x: -8.2, y: 0.4, z: 63.5, w: 1.5, h: 0.8, d: 1.5, color: '#A55E3A' },
      { x: 8.2, y: 0.4, z: 63.5, w: 1.5, h: 0.8, d: 1.5, color: '#A55E3A' },
      { x: -8.2, y: 1.15, z: 63.5, w: 1.2, h: 0.9, d: 1.2, color: '#72A843' },
      { x: 8.2, y: 1.15, z: 63.5, w: 1.2, h: 0.9, d: 1.2, color: '#72A843' },
    ];
    return {
      courtyardGeo: buildVoxelGeometry(boxes),
      bannerTex: createStartBannerTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      courtyardGeo.dispose();
      bannerTex.dispose();
    };
  }, [courtyardGeo, bannerTex]);

  useFrame(({ clock }) => {
    if (bannerFlagRef.current) {
      bannerFlagRef.current.rotation.z =
        Math.sin(clock.getElapsedTime() * 2.4) * 0.08;
    }
  });

  const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group position={[2, 0, 6]}>
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
        <CuboidCollider args={[0.9, 2.2, 0.9]} position={[-5.8, 2.2, 72.5]} />
        <CuboidCollider args={[0.9, 2.2, 0.9]} position={[5.8, 2.2, 72.5]} />
        <CuboidCollider args={[0.5, 0.5, 4.4]} position={[-8.5, 0.5, 68]} />
        <CuboidCollider args={[0.5, 0.5, 4.4]} position={[8.5, 0.5, 68]} />
      </RigidBody>

      <mesh geometry={courtyardGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      <mesh position={[0, 4.25, 71.88]}>
        <planeGeometry args={[8.4, 1.85]} />
        <meshStandardMaterial
          map={bannerTex}
          emissive="#FEF3C7"
          emissiveMap={bannerTex}
          emissiveIntensity={isNight ? 0.95 : 0.22}
        />
      </mesh>

      <mesh ref={bannerFlagRef} position={[0, 6.4, 72.5]} castShadow>
        <boxGeometry args={[0.14, 1.2, 0.14]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
        <mesh position={[0.55, 0.35, 0]}>
          <boxGeometry args={[1.0, 0.52, 0.08]} />
          <meshStandardMaterial color="#DC0000" roughness={0.8} />
        </mesh>
      </mesh>

      {isNight && (
        <>
          <pointLight position={[0, 3.4, 70]} color="#FDBA74" intensity={6} distance={16} />
          <mesh position={[-5.8, 3.6, 71.75]}>
            <boxGeometry args={[0.45, 0.45, 0.15]} />
            <meshStandardMaterial color="#FEF08A" emissive="#FACC15" emissiveIntensity={2.5} />
          </mesh>
          <mesh position={[5.8, 3.6, 71.75]}>
            <boxGeometry args={[0.45, 0.45, 0.15]} />
            <meshStandardMaterial color="#FEF08A" emissive="#FACC15" emissiveIntensity={2.5} />
          </mesh>
        </>
      )}
    </group>
  );
}
