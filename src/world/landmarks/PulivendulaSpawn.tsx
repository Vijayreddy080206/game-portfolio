import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
import { SPAWN_COORDS } from '../../data/journeyData';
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
    const parts: ColoredGeometryPart[] = [
      // Warm terracotta sandstone courtyard tiles around origin [0, 0] -> world [16, 82]
      { geo: buildBeveledBoxGeo(19.5, 0.04, 13.5, 0.02, 1), color: '#D98A63', y: 0.02 },
      { geo: buildBeveledBoxGeo(4.0, 0.045, 11.4, 0.02, 1), color: '#E5A47E', x: -6.8, y: 0.024 },
      { geo: buildBeveledBoxGeo(4.0, 0.045, 11.4, 0.02, 1), color: '#E5A47E', x: 6.8, y: 0.024 },
      // AP 04 starting grid stripes ahead at local z = -1.2 .. -2.2
      { geo: buildBeveledBoxGeo(0.35, 0.03, 2.2, 0.01, 1), color: '#F8FAFC', x: -1.8, y: 0.032, z: -1.4 },
      { geo: buildBeveledBoxGeo(0.35, 0.03, 2.2, 0.01, 1), color: '#F8FAFC', x: 1.8, y: 0.032, z: -1.4 },
      { geo: buildBeveledBoxGeo(3.95, 0.03, 0.35, 0.01, 1), color: '#F8FAFC', y: 0.032, z: -2.4 },
      // Traditional South Indian courtyard archway pillars behind spawn (local z = +4.6 -> world z = 86.6)
      { geo: new THREE.CylinderGeometry(0.72, 0.85, 4.2, 8), color: '#C87D55', x: -5.8, y: 2.1, z: 4.6 },
      { geo: new THREE.CylinderGeometry(0.72, 0.85, 4.2, 8), color: '#C87D55', x: 5.8, y: 2.1, z: 4.6 },
      { geo: buildBeveledBoxGeo(2.0, 0.9, 2.0, 0.08, 2), color: '#A55E3A', x: -5.8, y: 0.45, z: 4.6 },
      { geo: buildBeveledBoxGeo(2.0, 0.9, 2.0, 0.08, 2), color: '#A55E3A', x: 5.8, y: 0.45, z: 4.6 },
      { geo: buildBeveledBoxGeo(1.8, 0.55, 1.8, 0.08, 2), color: '#F59E0B', x: -5.8, y: 4.45, z: 4.6 },
      { geo: buildBeveledBoxGeo(1.8, 0.55, 1.8, 0.08, 2), color: '#F59E0B', x: 5.8, y: 4.45, z: 4.6 },
      // Sculpted warm lintel & mandala spire
      { geo: buildBeveledBoxGeo(13.0, 1.0, 1.25, 0.1, 2), color: '#B45309', y: 4.25, z: 4.6 },
      { geo: buildBeveledBoxGeo(9.4, 0.56, 0.98, 0.08, 2), color: '#D97706', y: 5.0, z: 4.6 },
      { geo: new THREE.ConeGeometry(1.4, 0.85, 8), color: '#FACC15', y: 5.7, z: 4.6 },
      // Flanking terracotta dwarf walls + curved pot planters
      { geo: buildBeveledBoxGeo(0.9, 0.9, 8.4, 0.08, 2), color: '#C87D55', x: -8.6, y: 0.45 },
      { geo: buildBeveledBoxGeo(0.9, 0.9, 8.4, 0.08, 2), color: '#C87D55', x: 8.6, y: 0.45 },
      { geo: new THREE.CylinderGeometry(0.8, 0.65, 0.8, 8), color: '#A55E3A', x: -8.3, y: 0.4, z: -4.4 },
      { geo: new THREE.CylinderGeometry(0.8, 0.65, 0.8, 8), color: '#A55E3A', x: 8.3, y: 0.4, z: -4.4 },
      { geo: new THREE.IcosahedronGeometry(0.7, 1), color: '#6BB045', x: -8.3, y: 1.15, z: -4.4 },
      { geo: new THREE.IcosahedronGeometry(0.7, 1), color: '#6BB045', x: 8.3, y: 1.15, z: -4.4 },
    ];
    return {
      courtyardGeo: mergeColoredGeometries(parts),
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
    <group position={[SPAWN_COORDS[0], 0, SPAWN_COORDS[2]]}>
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
        <CuboidCollider args={[0.95, 2.2, 0.95]} position={[-5.8, 2.2, 4.6]} />
        <CuboidCollider args={[0.95, 2.2, 0.95]} position={[5.8, 2.2, 4.6]} />
        <CuboidCollider args={[0.5, 0.5, 4.4]} position={[-8.6, 0.5, 0]} />
        <CuboidCollider args={[0.5, 0.5, 4.4]} position={[8.6, 0.5, 0]} />
      </RigidBody>

      <mesh geometry={courtyardGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

      <mesh position={[0, 4.25, 3.96]}>
        <planeGeometry args={[8.4, 1.85]} />
        <meshStandardMaterial
          map={bannerTex}
          emissive="#FEF3C7"
          emissiveMap={bannerTex}
          emissiveIntensity={isNight ? 0.95 : 0.22}
        />
      </mesh>

      <mesh ref={bannerFlagRef} position={[0, 6.45, 4.6]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 1.2, 6]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
        <mesh position={[0.55, 0.35, 0]}>
          <boxGeometry args={[1.0, 0.52, 0.08]} />
          <meshStandardMaterial color="#DC0000" roughness={0.8} />
        </mesh>
      </mesh>

      {isNight && (
        <>
          <pointLight position={[0, 3.4, 2]} color="#FDBA74" intensity={6} distance={16} />
          <mesh position={[-5.8, 3.6, 3.85]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#FEF08A" emissive="#FACC15" emissiveIntensity={2.5} />
          </mesh>
          <mesh position={[5.8, 3.6, 3.85]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#FEF08A" emissive="#FACC15" emissiveIntensity={2.5} />
          </mesh>
        </>
      )}
    </group>
  );
}
