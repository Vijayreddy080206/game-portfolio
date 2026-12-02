import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { PIT_SWAP_COORDS } from '../../data/journeyData';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

export function F1StrategyGarage() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const radarRef = useRef<THREE.Group>(null);
  const chevronsRef = useRef<THREE.Group>(null);

  const { garageGeo, radarGeo } = useMemo(() => {
    const boxes: VoxelBox[] = [
      // Base concrete pit apron & contact skirt
      { x: 0, y: 0.08, z: 0, w: 9.8, h: 0.16, d: 11.4, color: '#475569' },
      // Entrance step apron facing -X toward [8.5, 6] pull-off bay
      { x: -4.2, y: 0.12, z: 0, w: 1.6, h: 0.18, d: 7.4, color: '#94A3B8' },
      // Main Scuderia red & white pit building
      { x: 1.5, y: 2.25, z: 0, w: 6.0, h: 4.3, d: 9.8, color: '#DC0000' },
      { x: 1.5, y: 4.6, z: 0, w: 6.8, h: 0.5, d: 10.6, color: '#F8FAFC' },
      { x: 1.5, y: 5.05, z: 0, w: 6.0, h: 0.4, d: 9.8, color: '#1E1E24' },
      // Rooftop AC units & telemetry antenna box
      { x: 2.2, y: 5.5, z: -2.6, w: 1.8, h: 0.55, d: 1.6, color: '#94A3B8' },
      { x: 2.2, y: 5.5, z: 2.6, w: 1.8, h: 0.55, d: 1.6, color: '#64748B' },
      // Overhanging pit canopy toward pull-off bay (-X)
      { x: -2.5, y: 3.45, z: 0, w: 3.8, h: 0.38, d: 10.0, color: '#F8FAFC' },
      { x: -4.0, y: 1.7, z: -4.4, w: 0.42, h: 3.4, d: 0.42, color: '#1E1E24' },
      { x: -4.0, y: 1.7, z: 4.4, w: 0.42, h: 3.4, d: 0.42, color: '#1E1E24' },
      { x: -4.25, y: 3.68, z: 0, w: 0.34, h: 0.28, d: 10.0, color: '#E10600' },
      // Garage bay doors (dark bays)
      { x: -1.52, y: 1.6, z: -2.2, w: 0.25, h: 2.9, d: 3.3, color: '#111827' },
      { x: -1.52, y: 1.6, z: 2.2, w: 0.25, h: 2.9, d: 3.3, color: '#111827' },
      // Pit wall timing screens inside bay
      { x: -0.7, y: 1.75, z: -2.2, w: 0.3, h: 1.15, d: 2.2, color: '#0F172A' },
      { x: -0.7, y: 1.75, z: 2.2, w: 0.3, h: 1.15, d: 2.2, color: '#0F172A' },
      // Three Pirelli tire stacks (Soft Red / Medium Yellow / Hard White)
      { x: -3.2, y: 0.32, z: -3.4, w: 0.9, h: 0.32, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.66, z: -3.4, w: 0.9, h: 0.32, d: 0.9, color: '#E10600' },
      { x: -3.2, y: 1.0, z: -3.4, w: 0.9, h: 0.32, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.32, z: 3.4, w: 0.9, h: 0.32, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.66, z: 3.4, w: 0.9, h: 0.32, d: 0.9, color: '#FACC15' },
      { x: -3.2, y: 1.0, z: 3.4, w: 0.9, h: 0.32, d: 0.9, color: '#F8FAFC' },
    ];

    const rBoxes: VoxelBox[] = [
      { x: 0, y: 0.65, z: 0, w: 0.26, h: 1.3, d: 0.26, color: '#94A3B8' },
      { x: 0, y: 1.45, z: 0, w: 1.5, h: 0.85, d: 0.22, color: '#F8FAFC' },
      { x: 0, y: 1.45, z: 0.2, w: 0.55, h: 0.34, d: 0.36, color: '#E10600' },
    ];

    return {
      garageGeo: buildVoxelGeometry(boxes),
      radarGeo: buildVoxelGeometry(rBoxes),
    };
  }, []);

  useEffect(() => {
    return () => {
      garageGeo.dispose();
      radarGeo.dispose();
    };
  }, [garageGeo, radarGeo]);

  useFrame(({ clock }, delta) => {
    if (radarRef.current) {
      radarRef.current.rotation.y += delta * 1.4;
    }
    if (chevronsRef.current) {
      const t = clock.getElapsedTime();
      chevronsRef.current.children.forEach((child, idx) => {
        const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4.5 - idx * 1.1));
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = pulse * 1.4;
      });
    }
  });

  const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* F1 Garage anchored at [21.5, 0, 16] beside [12, 20] Pull-Off Bay */}
      <group
        position={[21.5, 0, 16]}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playUiChime();
          openDrawer('f1-strategy');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <RigidBody
          type="fixed"
          colliders={false}
          userData={STATIC_OBSTACLE_USER_DATA}
        >
          <CuboidCollider args={[3.3, 2.6, 5.1]} position={[1.4, 2.6, 0]} />
          <CuboidCollider args={[0.35, 1.8, 0.35]} position={[-4.0, 1.8, -4.4]} />
          <CuboidCollider args={[0.35, 1.8, 0.35]} position={[-4.0, 1.8, 4.4]} />
        </RigidBody>

        {/* Contact shadow skirt */}
        <mesh position={[1.4, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.8, 12.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>

        <mesh geometry={garageGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

        <group ref={radarRef} position={[1.5, 5.25, 0]}>
          <mesh geometry={radarGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
        </group>

        {/* Pit Wall Telemetry Screens */}
        <mesh position={[-0.88, 1.76, -2.2]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.9, 0.9]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#06B6D4"
            emissiveIntensity={isNight ? 2.2 : 0.95}
          />
        </mesh>
        <mesh position={[-0.88, 1.76, 2.2]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.9, 0.9]} />
          <meshStandardMaterial
            color="#F87171"
            emissive="#EF4444"
            emissiveIntensity={isNight ? 2.2 : 0.95}
          />
        </mesh>

        {/* Upper Scuderia glowing sign strip */}
        <mesh position={[-1.53, 4.6, 0]}>
          <boxGeometry args={[0.08, 0.25, 8.6]} />
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#FACC15"
            emissiveIntensity={isNight ? 2.0 : 0.4}
          />
        </mesh>

        {isNight && (
          <pointLight position={[-2.5, 3.2, 0]} color="#FEF08A" intensity={7} distance={16} />
        )}
      </group>

      {/* Animated Pit-Swap Ground Chevrons guiding into [-9.5, 6] */}
      <group ref={chevronsRef} position={[PIT_SWAP_COORDS[0], 0.036, PIT_SWAP_COORDS[1]]}>
        {[-3.2, 0, 3.2].map((zOff, idx) => (
          <mesh
            key={idx}
            position={[3.8, 0, zOff]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.9, 0.45]} />
            <meshStandardMaterial
              color="#FACC15"
              emissive="#FACC15"
              emissiveIntensity={0.8}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
