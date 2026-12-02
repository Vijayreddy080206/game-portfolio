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
    const parts: ColoredGeometryPart[] = [
      // Concrete pit apron & skirt
      { geo: buildBeveledBoxGeo(10.0, 0.16, 11.4, 0.04, 1), color: '#475569', y: 0.08 },
      // Entrance step apron facing -X toward [-4, 24] bay
      { geo: buildBeveledBoxGeo(1.6, 0.18, 7.6, 0.04, 1), color: '#94A3B8', x: -4.2, y: 0.12 },
      // Beveled Scuderia red & carbon pit building
      { geo: buildBeveledBoxGeo(6.0, 4.3, 9.8, 0.12, 2), color: '#DC0000', x: 1.5, y: 2.25 },
      { geo: buildBeveledBoxGeo(6.8, 0.5, 10.6, 0.1, 2), color: '#F8FAFC', x: 1.5, y: 4.6 },
      { geo: buildBeveledBoxGeo(6.0, 0.42, 9.8, 0.08, 2), color: '#1E1E24', x: 1.5, y: 5.05 },
      // Rooftop AC pods
      { geo: buildBeveledBoxGeo(1.8, 0.55, 1.6, 0.08, 1), color: '#94A3B8', x: 2.2, y: 5.5, z: -2.6 },
      { geo: buildBeveledBoxGeo(1.8, 0.55, 1.6, 0.08, 1), color: '#64748B', x: 2.2, y: 5.5, z: 2.6 },
      // Sleek cantilevered pit canopy over -X bay + cylindrical support columns
      { geo: buildBeveledBoxGeo(3.8, 0.38, 10.0, 0.08, 2), color: '#F8FAFC', x: -2.5, y: 3.45 },
      { geo: new THREE.CylinderGeometry(0.22, 0.24, 3.4, 10), color: '#1E1E24', x: -4.0, y: 1.7, z: -4.4 },
      { geo: new THREE.CylinderGeometry(0.22, 0.24, 3.4, 10), color: '#1E1E24', x: -4.0, y: 1.7, z: 4.4 },
      { geo: buildBeveledBoxGeo(0.34, 0.28, 10.0, 0.06, 1), color: '#E10600', x: -4.25, y: 3.68 },
      // Garage bays
      { geo: buildBeveledBoxGeo(0.25, 2.9, 3.3, 0.03, 1), color: '#111827', x: -1.52, y: 1.6, z: -2.2 },
      { geo: buildBeveledBoxGeo(0.25, 2.9, 3.3, 0.03, 1), color: '#111827', x: -1.52, y: 1.6, z: 2.2 },
      { geo: buildBeveledBoxGeo(0.3, 1.15, 2.2, 0.04, 1), color: '#0F172A', x: -0.7, y: 1.75, z: -2.2 },
      { geo: buildBeveledBoxGeo(0.3, 1.15, 2.2, 0.04, 1), color: '#0F172A', x: -0.7, y: 1.75, z: 2.2 },
      // True round cylindrical Pirelli tire stacks (Soft Red / Medium Yellow / Hard White)
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#16161B', x: -3.2, y: 0.32, z: -3.4 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#E10600', x: -3.2, y: 0.66, z: -3.4 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#16161B', x: -3.2, y: 1.0, z: -3.4 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#16161B', x: -3.2, y: 0.32, z: 3.4 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#FACC15', x: -3.2, y: 0.66, z: 3.4 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), color: '#F8FAFC', x: -3.2, y: 1.0, z: 3.4 },
    ];

    const rParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(0.12, 0.14, 1.3, 8), color: '#94A3B8', y: 0.65 },
      { geo: new THREE.ConeGeometry(0.75, 0.55, 12), color: '#F8FAFC', y: 1.45, z: 0.05, rx: Math.PI / 2 },
      { geo: new THREE.IcosahedronGeometry(0.22, 1), color: '#E10600', y: 1.45, z: 0.25 },
    ];

    return {
      garageGeo: mergeColoredGeometries(parts),
      radarGeo: mergeColoredGeometries(rParts),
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
      {/* F1 Pit Strategy Garage anchored at [6, 0, 20] beside [-4, 24] bay */}
      <group
        position={[6, 0, 20]}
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
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[3.3, 2.6, 5.1]} position={[1.4, 2.6, 0]} />
          <CuboidCollider args={[0.35, 1.8, 0.35]} position={[-4.0, 1.8, -4.4]} />
          <CuboidCollider args={[0.35, 1.8, 0.35]} position={[-4.0, 1.8, 4.4]} />
        </RigidBody>

        <mesh position={[1.4, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.8, 12.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>

        <mesh geometry={garageGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

        <group ref={radarRef} position={[1.5, 5.25, 0]}>
          <mesh geometry={radarGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow />
        </group>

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

      {/* Animated Pit-Swap Ground Chevrons guiding into [-24, 24] */}
      <group ref={chevronsRef} position={[PIT_SWAP_COORDS[0], 0.036, PIT_SWAP_COORDS[1]]}>
        {[-3.2, 0, 3.2].map((zOff, idx) => (
          <mesh key={idx} position={[3.8, 0, zOff]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.9, 0.45]} />
            <meshStandardMaterial color="#FACC15" emissive="#FACC15" emissiveIntensity={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
