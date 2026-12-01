import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

export function F1StrategyGarage() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const radarRef = useRef<THREE.Group>(null);

  const { garageGeo, radarGeo } = useMemo(() => {
    const boxes: VoxelBox[] = [
      // Pit garage concrete apron
      { x: 0, y: 0.08, z: 0, w: 9.2, h: 0.16, d: 10.6, color: '#475569' },
      // Main Scuderia red & white pit building
      { x: 1.5, y: 2.1, z: 0, w: 5.8, h: 4.0, d: 9.4, color: '#DC0000' },
      { x: 1.5, y: 4.25, z: 0, w: 6.4, h: 0.45, d: 10.0, color: '#F8FAFC' },
      { x: 1.5, y: 4.65, z: 0, w: 5.8, h: 0.35, d: 9.4, color: '#1E1E24' },
      // Overhanging pit canopy toward road (-X)
      { x: -2.4, y: 3.3, z: 0, w: 3.6, h: 0.35, d: 9.6, color: '#F8FAFC' },
      { x: -3.9, y: 1.65, z: -4.2, w: 0.4, h: 3.3, d: 0.4, color: '#1E1E24' },
      { x: -3.9, y: 1.65, z: 4.2, w: 0.4, h: 3.3, d: 0.4, color: '#1E1E24' },
      // Red/white canopy trim
      { x: -4.1, y: 3.52, z: 0, w: 0.3, h: 0.25, d: 9.6, color: '#E10600' },
      // Garage bay doors (open dark bays)
      { x: -1.45, y: 1.55, z: -2.1, w: 0.25, h: 2.8, d: 3.2, color: '#111827' },
      { x: -1.45, y: 1.55, z: 2.1, w: 0.25, h: 2.8, d: 3.2, color: '#111827' },
      // Pit wall telemetry monitors inside bay
      { x: -0.6, y: 1.7, z: -2.1, w: 0.3, h: 1.1, d: 2.2, color: '#0F172A' },
      { x: -0.6, y: 1.7, z: 2.1, w: 0.3, h: 1.1, d: 2.2, color: '#0F172A' },
      // Tire stacks beside garage
      { x: -3.2, y: 0.35, z: -3.1, w: 0.9, h: 0.35, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.72, z: -3.1, w: 0.9, h: 0.35, d: 0.9, color: '#E10600' },
      { x: -3.2, y: 1.09, z: -3.1, w: 0.9, h: 0.35, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.35, z: 3.1, w: 0.9, h: 0.35, d: 0.9, color: '#16161B' },
      { x: -3.2, y: 0.72, z: 3.1, w: 0.9, h: 0.35, d: 0.9, color: '#FACC15' },
    ];

    const rBoxes: VoxelBox[] = [
      { x: 0, y: 0.6, z: 0, w: 0.24, h: 1.2, d: 0.24, color: '#94A3B8' },
      { x: 0, y: 1.35, z: 0, w: 1.4, h: 0.8, d: 0.2, color: '#F8FAFC' },
      { x: 0, y: 1.35, z: 0.2, w: 0.5, h: 0.3, d: 0.35, color: '#E10600' },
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

  useFrame((_, delta) => {
    if (radarRef.current) {
      radarRef.current.rotation.y += delta * 1.4;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group
      position={[12, 0, 6]}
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
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[3.2, 2.4, 4.9]} position={[1.3, 2.4, 0]} />
        <CuboidCollider args={[0.35, 1.7, 0.35]} position={[-3.9, 1.7, -4.2]} />
        <CuboidCollider args={[0.35, 1.7, 0.35]} position={[-3.9, 1.7, 4.2]} />
      </RigidBody>

      <mesh geometry={garageGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Rotating Telemetry Radar Dish on Roof */}
      <group ref={radarRef} position={[1.5, 4.85, 0]}>
        <mesh geometry={radarGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
      </group>

      {/* Pit Wall Glowing Telemetry Screens */}
      <mesh position={[-0.78, 1.72, -2.1]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.9, 0.85]} />
        <meshStandardMaterial
          color="#22D3EE"
          emissive="#06B6D4"
          emissiveIntensity={isNight ? 2.2 : 0.9}
        />
      </mesh>
      <mesh position={[-0.78, 1.72, 2.1]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.9, 0.85]} />
        <meshStandardMaterial
          color="#F87171"
          emissive="#EF4444"
          emissiveIntensity={isNight ? 2.2 : 0.9}
        />
      </mesh>

      {isNight && (
        <pointLight position={[-2.5, 3.0, 0]} color="#FEF08A" intensity={7} distance={14} />
      )}
    </group>
  );
}
