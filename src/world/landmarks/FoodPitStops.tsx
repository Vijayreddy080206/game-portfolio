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

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

export function FoodPitStops() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);

  const tiffinSteamRef = useRef<THREE.Group>(null);
  const coffeeSteamRef = useRef<THREE.Group>(null);
  const tumblerRef = useRef<THREE.Mesh>(null);
  const fairyLightsRef = useRef<THREE.Group>(null);

  const { tiffinGeo, dhabaGeo, coffeeGeo, tumblerGeo } = useMemo(() => {
    // 1. South Indian Tiffin Stall ([50, 82], rotated +PI/2 so counter faces -X toward [40, 84])
    const tfParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.2, 0.2, 6.8, 0.05, 1), color: '#D6D3D1', y: 0.1 },
      { geo: buildBeveledBoxGeo(6.8, 2.7, 4.5, 0.12, 2), color: '#FEF3C7', y: 1.45, z: 0.4 },
      { geo: buildBeveledBoxGeo(6.2, 1.0, 0.9, 0.06, 2), color: '#CBD5E1', y: 0.9, z: -2.0 },
      { geo: new THREE.CylinderGeometry(0.85, 0.85, 0.12, 14), color: '#334155', x: -1.4, y: 1.46, z: -2.0 },
      // Striped canopy awning
      { geo: buildBeveledBoxGeo(1.6, 0.34, 2.6, 0.05, 1), color: '#F59E0B', x: -2.5, y: 2.75, z: -1.6 },
      { geo: buildBeveledBoxGeo(1.6, 0.34, 2.6, 0.05, 1), color: '#EA580C', x: -0.85, y: 2.75, z: -1.6 },
      { geo: buildBeveledBoxGeo(1.6, 0.34, 2.6, 0.05, 1), color: '#F59E0B', x: 0.85, y: 2.75, z: -1.6 },
      { geo: buildBeveledBoxGeo(1.6, 0.34, 2.6, 0.05, 1), color: '#EA580C', x: 2.5, y: 2.75, z: -1.6 },
      { geo: buildBeveledBoxGeo(7.4, 0.38, 5.0, 0.08, 2), color: '#D97706', y: 2.95, z: 0.4 },
      { geo: new THREE.CylinderGeometry(0.11, 0.12, 2.7, 8), color: '#78350F', x: -3.1, y: 1.4, z: -2.6 },
      { geo: new THREE.CylinderGeometry(0.11, 0.12, 2.7, 8), color: '#78350F', x: 3.1, y: 1.4, z: -2.6 },
      // Conical patio umbrellas & round seating tables
      { geo: new THREE.CylinderGeometry(0.8, 0.8, 0.2, 10), color: '#92400E', x: -5.4, y: 0.42, z: -1.4 },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 1.85, 8), color: '#CBD5E1', x: -5.4, y: 1.35, z: -1.4 },
      { geo: new THREE.ConeGeometry(1.5, 0.6, 8), color: '#F59E0B', x: -5.4, y: 2.45, z: -1.4 },
      { geo: new THREE.CylinderGeometry(0.8, 0.8, 0.2, 10), color: '#92400E', x: 5.4, y: 0.42, z: -1.4 },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 1.85, 8), color: '#CBD5E1', x: 5.4, y: 1.35, z: -1.4 },
      { geo: new THREE.ConeGeometry(1.5, 0.6, 8), color: '#EA580C', x: 5.4, y: 2.45, z: -1.4 },
    ];

    // 2. NH-44 Highway Dhaba ([52.5, 52.5], facing +X toward [62, 56])
    const dhParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.8, 0.2, 10.4, 0.06, 1), color: '#D97706', y: 0.1 },
      { geo: buildBeveledBoxGeo(4.8, 3.2, 7.8, 0.12, 2), color: '#C87D55', x: -1.6, y: 1.7 },
      { geo: buildBeveledBoxGeo(5.8, 0.5, 8.6, 0.1, 2), color: '#92400E', x: -1.6, y: 3.55 },
      { geo: new THREE.CylinderGeometry(0.36, 0.48, 0.95, 8), color: '#78350F', x: -2.4, y: 4.2, z: -2.0 },
      { geo: buildBeveledBoxGeo(4.0, 0.32, 8.8, 0.08, 2), color: '#EA580C', x: 2.2, y: 2.95 },
      { geo: new THREE.CylinderGeometry(0.14, 0.16, 2.95, 8), color: '#78350F', x: 3.9, y: 1.48, z: -3.9 },
      { geo: new THREE.CylinderGeometry(0.14, 0.16, 2.95, 8), color: '#78350F', x: 3.9, y: 1.48, z: 3.9 },
      // Two woven charpais
      { geo: buildBeveledBoxGeo(2.3, 0.22, 1.25, 0.05, 1), color: '#FDE68A', x: 2.1, y: 0.46, z: -2.0 },
      { geo: buildBeveledBoxGeo(2.3, 0.22, 1.25, 0.05, 1), color: '#FDE68A', x: 2.1, y: 0.46, z: 2.0 },
    ];
    for (const cz of [-2.0, 2.0]) {
      for (const lx of [1.15, 3.05]) {
        for (const lz of [-0.5, 0.5]) {
          dhParts.push({
            geo: new THREE.CylinderGeometry(0.08, 0.08, 0.45, 6),
            color: '#78350F',
            x: lx,
            y: 0.22,
            z: cz + lz,
          });
        }
      }
    }

    // 3. Filter Coffee Pavilion ([101.5, 52.5], facing -X toward [92, 56])
    const cfParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(8.2, 0.2, 8.2, 0.05, 1), color: '#D6D3D1', y: 0.1 },
      { geo: buildBeveledBoxGeo(5.0, 2.9, 5.6, 0.12, 2), color: '#5C3A21', x: 0.6, y: 1.55 },
      { geo: buildBeveledBoxGeo(0.35, 1.25, 4.5, 0.05, 1), color: '#F5E6CA', x: -1.95, y: 1.5 },
      { geo: buildBeveledBoxGeo(5.9, 0.42, 6.4, 0.1, 2), color: '#92400E', x: 0.4, y: 3.15 },
      { geo: buildBeveledBoxGeo(1.5, 0.28, 5.6, 0.06, 2), color: '#D4AF37', x: -2.5, y: 2.45 },
      { geo: new THREE.CylinderGeometry(0.34, 0.28, 0.6, 10), color: '#92400E', x: -2.6, y: 0.4, z: -2.4 },
      { geo: new THREE.CylinderGeometry(0.34, 0.28, 0.6, 10), color: '#92400E', x: -2.6, y: 0.4, z: 2.4 },
    ];

    // Round sculptural brass Davarah Tumbler atop Filter Coffee roof
    const tmParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(1.15, 0.85, 0.5, 14), color: '#D4AF37', y: 0.25 },
      { geo: new THREE.CylinderGeometry(0.85, 0.68, 1.5, 14), color: '#F59E0B', y: 1.15 },
      { geo: new THREE.CylinderGeometry(0.95, 0.85, 0.22, 14), color: '#FDE047', y: 1.95 },
      { geo: new THREE.CylinderGeometry(0.75, 0.75, 0.14, 14), color: '#FEF3C7', y: 2.08 },
    ];

    return {
      tiffinGeo: mergeColoredGeometries(tfParts),
      dhabaGeo: mergeColoredGeometries(dhParts),
      coffeeGeo: mergeColoredGeometries(cfParts),
      tumblerGeo: mergeColoredGeometries(tmParts),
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
    if (tumblerRef.current) {
      tumblerRef.current.rotation.y = t * 0.85;
    }

    const animateSteam = (grp: THREE.Group | null, baseY: number) => {
      if (!grp) return;
      grp.children.forEach((p, idx) => {
        const cycle = (t * 0.75 + idx * 0.33) % 1;
        p.position.y = baseY + cycle * 2.1;
        p.position.x = Math.sin(t * 2 + idx) * 0.24;
        const sc = 0.45 + Math.sin(cycle * Math.PI) * 0.65;
        p.scale.setScalar(sc);
      });
    };
    animateSteam(tiffinSteamRef.current, 1.85);
    animateSteam(coffeeSteamRef.current, 5.4);

    if (fairyLightsRef.current) {
      fairyLightsRef.current.children.forEach((child, idx) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const base = timeOfDay === 'night' ? 2.4 : timeOfDay === 'sunset' ? 1.6 : 0.7;
        mat.emissiveIntensity = base + Math.sin(t * 3 + idx * 0.9) * 0.35;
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
      {/* 1. South Indian Tiffin Stall ([50, 0, 82]) facing -X toward [40, 84] */}
      <group position={[50, 0, 82]} rotation={[0, Math.PI / 2, 0]} {...clickBind('tiffin-skills')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[3.7, 1.6, 2.8]} position={[0, 1.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.0, 7.6]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.24} depthWrite={false} />
        </mesh>
        <mesh geometry={tiffinGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh position={[0, 2.1, -1.87]}>
          <boxGeometry args={[3.4, 0.55, 0.08]} />
          <meshStandardMaterial color="#FDE047" emissive="#F59E0B" emissiveIntensity={isLit ? 1.8 : 0.4} />
        </mesh>
        <group ref={tiffinSteamRef} position={[0, 0, -2.0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <icosahedronGeometry args={[0.24, 1]} />
              <meshStandardMaterial color="#FFFFFF" transparent opacity={0.78} roughness={0.9} />
            </mesh>
          ))}
        </group>
        {isLit && (
          <pointLight position={[0, 2.3, -2.2]} color="#FDE68A" intensity={6} distance={12} />
        )}
      </group>

      {/* 2. NH-44 Highway Dhaba ([52.5, 0, 52.5]) facing +X toward [62, 56] */}
      <group position={[52.5, 0, 52.5]} {...clickBind('dhaba-certs')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[2.6, 1.8, 4.1]} position={[-1.6, 1.8, 0]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.9, 1.5, -3.9]} />
          <CuboidCollider args={[0.3, 1.5, 0.3]} position={[3.9, 1.5, 3.9]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.6, 11.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={dhabaGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <group ref={fairyLightsRef} position={[4.05, 2.85, 0]}>
          {[-3.4, -2.2, -1.0, 0.2, 1.4, 2.6, 3.6].map((zOff, idx) => (
            <mesh key={idx} position={[0, -Math.abs(zOff % 1.2) * 0.12, zOff]}>
              <octahedronGeometry args={[0.16, 0]} />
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

      {/* 3. Filter Coffee Pavilion ([101.5, 0, 52.5]) facing -X toward [92, 56] */}
      <group position={[101.5, 0, 52.5]} {...clickBind('coffee-leadership')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[2.9, 1.6, 3.1]} position={[0.5, 1.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.0, 9.0]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={coffeeGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={tumblerRef}
          geometry={tumblerGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
          position={[0.6, 3.35, 0]}
          castShadow
        />
        <group ref={coffeeSteamRef} position={[0.6, 0, 0]}>
          {[0, 1, 2].map((idx) => (
            <mesh key={idx}>
              <icosahedronGeometry args={[0.26, 1]} />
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
