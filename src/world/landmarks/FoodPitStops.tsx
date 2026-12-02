import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

export function FoodPitStops() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);

  const tiffinSteamRef = useRef<THREE.Group>(null);
  const coffeeSteamRef = useRef<THREE.Group>(null);
  const tumblerRef = useRef<THREE.Mesh>(null);
  const fairyLightsRef = useRef<THREE.Group>(null);

  const { tiffinGeo, dhabaGeo, coffeeGeo, tumblerGeo } = useMemo(() => {
    // 1. South Indian Tiffin Stall ([-24, 63.6], facing -Z toward [-24, 55.8])
    const tfBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 9.2, h: 0.2, d: 6.8, color: '#D6D3D1' },
      { x: 0, y: 1.45, z: 0.4, w: 6.8, h: 2.7, d: 4.5, color: '#FEF3C7' },
      { x: 0, y: 0.9, z: -2.0, w: 6.2, h: 1.0, d: 0.9, color: '#CBD5E1' },
      { x: -1.4, y: 1.45, z: -2.0, w: 1.8, h: 0.15, d: 0.7, color: '#334155' },
      // Striped awning
      { x: -2.5, y: 2.75, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#F59E0B' },
      { x: -0.85, y: 2.75, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#EA580C' },
      { x: 0.85, y: 2.75, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#F59E0B' },
      { x: 2.5, y: 2.75, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#EA580C' },
      { x: 0, y: 2.95, z: 0.4, w: 7.4, h: 0.38, d: 5.0, color: '#D97706' },
      { x: -3.1, y: 1.4, z: -2.6, w: 0.24, h: 2.7, d: 0.24, color: '#78350F' },
      { x: 3.1, y: 1.4, z: -2.6, w: 0.24, h: 2.7, d: 0.24, color: '#78350F' },
      // Outdoor courtyard benches & patio umbrellas
      { x: -5.4, y: 0.42, z: -1.4, w: 1.5, h: 0.24, d: 1.5, color: '#92400E' },
      { x: -5.4, y: 1.35, z: -1.4, w: 0.16, h: 1.85, d: 0.16, color: '#CBD5E1' },
      { x: -5.4, y: 2.35, z: -1.4, w: 2.3, h: 0.32, d: 2.3, color: '#F59E0B' },
      { x: 5.4, y: 0.42, z: -1.4, w: 1.5, h: 0.24, d: 1.5, color: '#92400E' },
      { x: 5.4, y: 1.35, z: -1.4, w: 0.16, h: 1.85, d: 0.16, color: '#CBD5E1' },
      { x: 5.4, y: 2.35, z: -1.4, w: 2.3, h: 0.32, d: 2.3, color: '#EA580C' },
    ];

    // 2. NH-44 Highway Dhaba ([-63, 22], facing +X toward [-54.5, 22])
    const dhBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 9.8, h: 0.2, d: 10.4, color: '#D97706' },
      { x: -1.6, y: 1.7, z: 0, w: 4.8, h: 3.2, d: 7.8, color: '#C87D55' },
      { x: -1.6, y: 3.55, z: 0, w: 5.8, h: 0.5, d: 8.6, color: '#92400E' },
      // Clay chimney on roof
      { x: -2.4, y: 4.2, z: -2.0, w: 0.85, h: 0.9, d: 0.85, color: '#78350F' },
      // Timber canopy facing +X
      { x: 2.2, y: 2.95, z: 0, w: 4.0, h: 0.32, d: 8.8, color: '#EA580C' },
      { x: 3.9, y: 1.48, z: -3.9, w: 0.32, h: 2.95, d: 0.32, color: '#78350F' },
      { x: 3.9, y: 1.48, z: 3.9, w: 0.32, h: 2.95, d: 0.32, color: '#78350F' },
      // Two woven charpais
      { x: 2.1, y: 0.46, z: -2.0, w: 2.3, h: 0.22, d: 1.25, color: '#FDE68A' },
      { x: 1.15, y: 0.22, z: -2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 3.05, y: 0.22, z: -2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 1.15, y: 0.22, z: -1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 3.05, y: 0.22, z: -1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.1, y: 0.46, z: 2.0, w: 2.3, h: 0.22, d: 1.25, color: '#FDE68A' },
      { x: 1.15, y: 0.22, z: 1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 3.05, y: 0.22, z: 1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 1.15, y: 0.22, z: 2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 3.05, y: 0.22, z: 2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
    ];

    // 3. Filter Coffee Stand ([63, 22], facing -X toward [54.5, 22])
    const cfBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 8.2, h: 0.2, d: 8.2, color: '#D6D3D1' },
      { x: 0.6, y: 1.55, z: 0, w: 5.0, h: 2.9, d: 5.6, color: '#5C3A21' },
      { x: -1.95, y: 1.5, z: 0, w: 0.35, h: 1.25, d: 4.5, color: '#F5E6CA' },
      { x: 0.4, y: 3.15, z: 0, w: 5.9, h: 0.42, d: 6.4, color: '#92400E' },
      { x: -2.5, y: 2.45, z: 0, w: 1.5, h: 0.28, d: 5.6, color: '#D4AF37' },
      // Café seating stool props
      { x: -2.6, y: 0.4, z: -2.4, w: 0.65, h: 0.6, d: 0.65, color: '#92400E' },
      { x: -2.6, y: 0.4, z: 2.4, w: 0.65, h: 0.6, d: 0.65, color: '#92400E' },
    ];

    const tmBoxes: VoxelBox[] = [
      { x: 0, y: 0.25, z: 0, w: 2.3, h: 0.5, d: 2.3, color: '#D4AF37' },
      { x: 0, y: 1.15, z: 0, w: 1.5, h: 1.5, d: 1.5, color: '#F59E0B' },
      { x: 0, y: 1.95, z: 0, w: 1.65, h: 0.22, d: 1.65, color: '#FDE047' },
      { x: 0, y: 2.08, z: 0, w: 1.3, h: 0.14, d: 1.3, color: '#FEF3C7' },
    ];

    return {
      tiffinGeo: buildVoxelGeometry(tfBoxes),
      dhabaGeo: buildVoxelGeometry(dhBoxes),
      coffeeGeo: buildVoxelGeometry(cfBoxes),
      tumblerGeo: buildVoxelGeometry(tmBoxes),
    };
  }, []);

  useEffect(() => {
    return () => {
      tiffinGeo.dispose();
      dhabaGeo.dispose();
      coffeeGeo.dispose();
      tumblerGeo.dispose();
    };
  }, [tiffinGeo, dhabaGeo, coffeeGeo, tumblerGeo]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (tiffinSteamRef.current) {
      tiffinSteamRef.current.children.forEach((cube, i) => {
        const phase = (t * 0.9 + i * 0.33) % 1;
        cube.position.y = 1.85 + phase * 1.95;
        cube.position.x = -1.4 + Math.sin(t * 2 + i) * 0.18;
        cube.scale.setScalar(1 - phase * 0.55);
      });
    }

    if (coffeeSteamRef.current) {
      coffeeSteamRef.current.children.forEach((cube, i) => {
        const phase = (t * 0.8 + i * 0.33) % 1;
        cube.position.y = 5.5 + phase * 2.2;
        cube.position.z = Math.cos(t * 2.2 + i) * 0.22;
        cube.scale.setScalar(1 - phase * 0.55);
      });
    }

    if (tumblerRef.current) {
      tumblerRef.current.rotation.y = t * 0.7;
    }

    if (fairyLightsRef.current) {
      fairyLightsRef.current.children.forEach((bulb, i) => {
        const mat = (bulb as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const twinkle = 0.65 + 0.35 * Math.sin(t * 4 + i * 0.8);
        const baseGlow =
          timeOfDay === 'night' ? 2.6 : timeOfDay === 'sunset' ? 1.6 : 0.75;
        mat.emissiveIntensity = baseGlow * twinkle;
      });
    }
  });

  const isLit = timeOfDay === 'night' || timeOfDay === 'sunset';
  const clickBind = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      soundEngine.playUiChime();
      openDrawer(id);
    },
    onPointerOver: () => {
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = 'auto';
    },
  });

  return (
    <group>
      {/* 1. South Indian Tiffin Stall ([5, 84]) */}
      <group position={[5, 0, 84]} rotation={[0, -Math.PI / 2, 0]} {...clickBind('tiffin-skills')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[3.7, 1.6, 2.8]} position={[0, 1.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.0, 7.6]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.24} depthWrite={false} />
        </mesh>
        <mesh geometry={tiffinGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Warm lit menu plaque */}
        <mesh position={[0, 2.1, -1.87]}>
          <boxGeometry args={[3.4, 0.55, 0.08]} />
          <meshStandardMaterial
            color="#FDE047"
            emissive="#F59E0B"
            emissiveIntensity={isLit ? 1.8 : 0.4}
          />
        </mesh>
        <group ref={tiffinSteamRef} position={[0, 0, -2.0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <boxGeometry args={[0.38, 0.38, 0.38]} />
              <meshStandardMaterial color="#FFFFFF" transparent opacity={0.78} roughness={0.9} />
            </mesh>
          ))}
        </group>
        {isLit && (
          <pointLight position={[0, 2.3, -2.2]} color="#FDE68A" intensity={6} distance={12} />
        )}
      </group>

      {/* 2. NH-44 Highway Dhaba ([-102.5, 38.5]) */}
      <group position={[-102.5, 0, 38.5]} {...clickBind('dhaba-certs')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[2.6, 1.8, 4.1]} position={[-1.6, 1.8, 0]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.9, 1.5, -3.9]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.9, 1.5, 3.9]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.6, 11.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={dhabaGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <group ref={fairyLightsRef} position={[4.05, 2.85, 0]}>
          {[-3.4, -2.2, -1.0, 0.2, 1.4, 2.6, 3.6].map((zOff, idx) => (
            <mesh key={idx} position={[0, -Math.abs(zOff % 1.2) * 0.12, zOff]}>
              <boxGeometry args={[0.24, 0.24, 0.24]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive={idx % 2 === 0 ? '#F59E0B' : '#FDE047'}
                emissiveIntensity={isLit ? 2.4 : 0.7}
              />
            </mesh>
          ))}
        </group>
        {isLit && (
          <pointLight position={[2.8, 2.6, 0]} color="#FBBF24" intensity={8} distance={16} />
        )}
      </group>

      {/* 3. Filter Coffee Stand ([95, 42]) */}
      <group position={[95, 0, 42]} {...clickBind('coffee-leadership')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[2.9, 1.6, 3.1]} position={[0.5, 1.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.0, 9.0]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={coffeeGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={tumblerRef}
          geometry={tumblerGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0.6, 3.35, 0]}
          castShadow
        />
        <group ref={coffeeSteamRef} position={[0.6, 0, 0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <boxGeometry args={[0.42, 0.42, 0.42]} />
              <meshStandardMaterial color="#FFFBEB" transparent opacity={0.75} roughness={0.9} />
            </mesh>
          ))}
        </group>
        {isLit && (
          <pointLight position={[-2.2, 2.4, 0]} color="#FDE68A" intensity={6} distance={12} />
        )}
      </group>
    </group>
  );
}
