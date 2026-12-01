import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

export function FoodPitStops() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);

  const tiffinSteamRef = useRef<THREE.Group>(null);
  const coffeeSteamRef = useRef<THREE.Group>(null);
  const tumblerRef = useRef<THREE.Mesh>(null);
  const fairyLightsRef = useRef<THREE.Group>(null);

  const { tiffinGeo, dhabaGeo, coffeeGeo, tumblerGeo } = useMemo(() => {
    // 1. South Indian Tiffin Stall ([-24, 59], facing -Z toward [-24, 48])
    const tfBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 8.4, h: 0.2, d: 6.4, color: '#D6D3D1' },
      { x: 0, y: 1.4, z: 0.4, w: 6.6, h: 2.6, d: 4.4, color: '#FEF3C7' },
      // Stainless tawa counter
      { x: 0, y: 0.9, z: -2.0, w: 6.0, h: 1.0, d: 0.9, color: '#CBD5E1' },
      { x: -1.4, y: 1.45, z: -2.0, w: 1.8, h: 0.15, d: 0.7, color: '#334155' },
      // Yellow/orange striped awning
      { x: -2.5, y: 2.7, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#F59E0B' },
      { x: -0.85, y: 2.7, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#EA580C' },
      { x: 0.85, y: 2.7, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#F59E0B' },
      { x: 2.5, y: 2.7, z: -1.6, w: 1.6, h: 0.35, d: 2.6, color: '#EA580C' },
      // Roof
      { x: 0, y: 2.85, z: 0.4, w: 7.0, h: 0.35, d: 4.8, color: '#D97706' },
      // Corner support poles
      { x: -3.1, y: 1.4, z: -2.6, w: 0.22, h: 2.6, d: 0.22, color: '#78350F' },
      { x: 3.1, y: 1.4, z: -2.6, w: 0.22, h: 2.6, d: 0.22, color: '#78350F' },
    ];

    // 2. NH-44 Highway Dhaba ([-59, 22], facing +X toward [-46, 22])
    const dhBoxes: VoxelBox[] = [
      // Earthy terrace
      { x: 0, y: 0.1, z: 0, w: 9.4, h: 0.2, d: 10.0, color: '#D97706' },
      // Main rustic dhaba hut
      { x: -1.6, y: 1.65, z: 0, w: 4.6, h: 3.1, d: 7.6, color: '#C87D55' },
      { x: -1.6, y: 3.4, z: 0, w: 5.4, h: 0.45, d: 8.4, color: '#92400E' },
      // Canopy extension toward road (+X)
      { x: 2.1, y: 2.9, z: 0, w: 3.8, h: 0.3, d: 8.6, color: '#EA580C' },
      { x: 3.8, y: 1.45, z: -3.8, w: 0.3, h: 2.9, d: 0.3, color: '#78350F' },
      { x: 3.8, y: 1.45, z: 3.8, w: 0.3, h: 2.9, d: 0.3, color: '#78350F' },
      // Two mini charpais (woven cots) under the canopy
      { x: 2.0, y: 0.45, z: -2.0, w: 2.2, h: 0.22, d: 1.2, color: '#FDE68A' },
      { x: 1.1, y: 0.22, z: -2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.9, y: 0.22, z: -2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 1.1, y: 0.22, z: -1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.9, y: 0.22, z: -1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.0, y: 0.45, z: 2.0, w: 2.2, h: 0.22, d: 1.2, color: '#FDE68A' },
      { x: 1.1, y: 0.22, z: 1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.9, y: 0.22, z: 1.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 1.1, y: 0.22, z: 2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
      { x: 2.9, y: 0.22, z: 2.5, w: 0.2, h: 0.45, d: 0.2, color: '#78350F' },
    ];

    // 3. Filter Coffee Stand ([59, 22], facing -X toward [46, 22])
    const cfBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 7.4, h: 0.2, d: 7.4, color: '#D6D3D1' },
      // Espresso-brown kiosk
      { x: 0.6, y: 1.5, z: 0, w: 4.8, h: 2.8, d: 5.4, color: '#5C3A21' },
      { x: -1.85, y: 1.45, z: 0, w: 0.35, h: 1.2, d: 4.4, color: '#F5E6CA' }, // serving window
      { x: 0.4, y: 3.05, z: 0, w: 5.6, h: 0.4, d: 6.2, color: '#92400E' },
      { x: -2.4, y: 2.4, z: 0, w: 1.4, h: 0.25, d: 5.4, color: '#D4AF37' },
    ];

    // Giant Brass Tumbler + Davara on roof
    const tmBoxes: VoxelBox[] = [
      // Davara (brass saucer)
      { x: 0, y: 0.25, z: 0, w: 2.2, h: 0.5, d: 2.2, color: '#D4AF37' },
      // Tumbler body
      { x: 0, y: 1.15, z: 0, w: 1.45, h: 1.5, d: 1.45, color: '#F59E0B' },
      { x: 0, y: 1.95, z: 0, w: 1.6, h: 0.22, d: 1.6, color: '#FDE047' },
      // Frothy coffee foam top
      { x: 0, y: 2.08, z: 0, w: 1.25, h: 0.14, d: 1.25, color: '#FEF3C7' },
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
        cube.position.y = 1.8 + phase * 1.9;
        cube.position.x = -1.4 + Math.sin(t * 2 + i) * 0.18;
        const s = 1 - phase * 0.55;
        cube.scale.setScalar(s);
      });
    }

    if (coffeeSteamRef.current) {
      coffeeSteamRef.current.children.forEach((cube, i) => {
        const phase = (t * 0.8 + i * 0.33) % 1;
        cube.position.y = 5.4 + phase * 2.2;
        cube.position.z = Math.cos(t * 2.2 + i) * 0.22;
        const s = 1 - phase * 0.55;
        cube.scale.setScalar(s);
      });
    }

    if (tumblerRef.current) {
      tumblerRef.current.rotation.y = t * 0.7;
    }

    if (fairyLightsRef.current) {
      fairyLightsRef.current.children.forEach((bulb, i) => {
        const mat = (bulb as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const twinkle = 0.65 + 0.35 * Math.sin(t * 4 + i * 0.8);
        mat.emissiveIntensity = (timeOfDay === 'night' ? 2.6 : 0.75) * twinkle;
      });
    }
  });

  const isNight = timeOfDay === 'night';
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
      {/* 1. South Indian Tiffin Stall ([-24, 59]) */}
      <group position={[-24, 0, 59]} {...clickBind('tiffin-skills')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.5, 1.5, 2.6]} position={[0, 1.5, 0]} />
        </RigidBody>
        <mesh geometry={tiffinGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <group ref={tiffinSteamRef} position={[0, 0, -2.0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <boxGeometry args={[0.38, 0.38, 0.38]} />
              <meshStandardMaterial color="#FFFFFF" transparent opacity={0.78} roughness={0.9} />
            </mesh>
          ))}
        </group>
        {isNight && (
          <pointLight position={[0, 2.3, -2.2]} color="#FDE68A" intensity={6} distance={12} />
        )}
      </group>

      {/* 2. NH-44 Highway Dhaba ([-59, 22]) */}
      <group position={[-59, 0, 22]} {...clickBind('dhaba-certs')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[2.5, 1.8, 4.0]} position={[-1.6, 1.8, 0]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.8, 1.5, -3.8]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.8, 1.5, 3.8]} />
        </RigidBody>
        <mesh geometry={dhabaGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Glowing Fairy-Light Voxel String along canopy edge */}
        <group ref={fairyLightsRef} position={[3.95, 2.8, 0]}>
          {[-3.4, -2.2, -1.0, 0.2, 1.4, 2.6, 3.6].map((zOff, idx) => (
            <mesh key={idx} position={[0, -Math.abs(zOff % 1.2) * 0.12, zOff]}>
              <boxGeometry args={[0.22, 0.22, 0.22]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive={idx % 2 === 0 ? '#F59E0B' : '#FDE047'}
                emissiveIntensity={isNight ? 2.4 : 0.7}
              />
            </mesh>
          ))}
        </group>
        {isNight && (
          <pointLight position={[2.8, 2.6, 0]} color="#FBBF24" intensity={8} distance={16} />
        )}
      </group>

      {/* 3. Filter Coffee Stand ([59, 22]) */}
      <group position={[59, 0, 22]} {...clickBind('coffee-leadership')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[2.8, 1.6, 3.0]} position={[0.5, 1.6, 0]} />
        </RigidBody>
        <mesh geometry={coffeeGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Giant Rotating Brass Tumbler on Roof */}
        <mesh
          ref={tumblerRef}
          geometry={tumblerGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0.6, 3.25, 0]}
          castShadow
        />
        {/* Rising Coffee Steam */}
        <group ref={coffeeSteamRef} position={[0.6, 0, 0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <boxGeometry args={[0.42, 0.42, 0.42]} />
              <meshStandardMaterial color="#FFFBEB" transparent opacity={0.75} roughness={0.9} />
            </mesh>
          ))}
        </group>
        {isNight && (
          <pointLight position={[-2.2, 2.4, 0]} color="#FDE68A" intensity={6} distance={12} />
        )}
      </group>
    </group>
  );
}
