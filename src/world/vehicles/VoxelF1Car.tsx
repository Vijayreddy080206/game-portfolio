import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';

interface VehicleVisualProps {
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  brakingRef: React.MutableRefObject<boolean>;
  boostingRef: React.MutableRefObject<boolean>;
}

export function VoxelF1Car({
  speedRef,
  steerRef,
  brakingRef,
  boostingRef,
}: VehicleVisualProps) {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const flWheelRef = useRef<THREE.Group>(null);
  const frWheelRef = useRef<THREE.Group>(null);
  const rlWheelRef = useRef<THREE.Mesh>(null);
  const rrWheelRef = useRef<THREE.Mesh>(null);
  const drsFlapRef = useRef<THREE.Mesh>(null);
  const flameLeftRef = useRef<THREE.Mesh>(null);
  const flameRightRef = useRef<THREE.Mesh>(null);
  const rainLightRef = useRef<THREE.MeshStandardMaterial>(null);

  const { chassisGeo, drsFlapGeo, wheelGeo } = useMemo(() => {
    const cGeo = buildVoxelGeometry([
      // Carbon floor & diffuser
      { x: 0, y: 0.16, z: 0.05, w: 1.38, h: 0.09, d: 2.55, color: '#1E1E24' },
      // Front wing assembly (-Z)
      { x: 0, y: 0.18, z: -1.38, w: 1.88, h: 0.1, d: 0.42, color: '#DC0000' },
      { x: -0.92, y: 0.28, z: -1.36, w: 0.08, h: 0.24, d: 0.48, color: '#1E1E24' },
      { x: 0.92, y: 0.28, z: -1.36, w: 0.08, h: 0.24, d: 0.48, color: '#1E1E24' },
      // Nose cone & chassis tub
      { x: 0, y: 0.34, z: -0.92, w: 0.42, h: 0.24, d: 0.92, color: '#DC0000' },
      { x: 0, y: 0.4, z: 0.04, w: 0.68, h: 0.34, d: 1.48, color: '#DC0000' },
      // White Scuderia accent stripe
      { x: 0, y: 0.58, z: -0.68, w: 0.26, h: 0.04, d: 0.56, color: '#F8FAFC' },
      // Sculpted sidepods
      { x: -0.54, y: 0.36, z: 0.16, w: 0.42, h: 0.28, d: 1.05, color: '#C40000' },
      { x: 0.54, y: 0.36, z: 0.16, w: 0.42, h: 0.28, d: 1.05, color: '#C40000' },
      // Airbox & engine cover fin
      { x: 0, y: 0.72, z: 0.36, w: 0.34, h: 0.38, d: 0.86, color: '#DC0000' },
      { x: 0, y: 0.86, z: 0.68, w: 0.08, h: 0.24, d: 0.64, color: '#1E1E24' },
      // Black Halo safety bar
      { x: 0, y: 0.68, z: -0.32, w: 0.1, h: 0.1, d: 0.36, color: '#1E1E24' },
      { x: -0.24, y: 0.66, z: -0.06, w: 0.08, h: 0.08, d: 0.48, color: '#1E1E24' },
      { x: 0.24, y: 0.66, z: -0.06, w: 0.08, h: 0.08, d: 0.48, color: '#1E1E24' },
      // Blocky F1 Driver helmet inside cockpit
      { x: 0, y: 0.62, z: -0.06, w: 0.32, h: 0.3, d: 0.34, color: '#FACC15' },
      { x: 0, y: 0.64, z: -0.23, w: 0.24, h: 0.12, d: 0.06, color: '#0F172A' },
      // Rear wing endplates & main plane (+Z)
      { x: -0.66, y: 0.62, z: 1.18, w: 0.08, h: 0.72, d: 0.48, color: '#1E1E24' },
      { x: 0.66, y: 0.62, z: 1.18, w: 0.08, h: 0.72, d: 0.48, color: '#1E1E24' },
      { x: 0, y: 0.76, z: 1.2, w: 1.28, h: 0.09, d: 0.38, color: '#DC0000' },
      // Suspension arms
      { x: 0, y: 0.28, z: -0.82, w: 1.32, h: 0.07, d: 0.12, color: '#1E1E24' },
      { x: 0, y: 0.28, z: 0.88, w: 1.32, h: 0.07, d: 0.12, color: '#1E1E24' },
    ]);

    const dGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0, w: 1.24, h: 0.07, d: 0.22, color: '#F8FAFC' },
    ]);

    const wGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0, w: 0.34, h: 0.58, d: 0.58, color: '#16161B' },
      { x: 0, y: 0, z: 0, w: 0.36, h: 0.36, d: 0.36, color: '#E10600' },
      { x: 0, y: 0, z: 0, w: 0.38, h: 0.22, d: 0.22, color: '#1E1E24' },
    ]);

    return { chassisGeo: cGeo, drsFlapGeo: dGeo, wheelGeo: wGeo };
  }, []);

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      drsFlapGeo.dispose();
      wheelGeo.dispose();
    };
  }, [chassisGeo, drsFlapGeo, wheelGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 1.55;
    const steer = steerRef.current * 0.42;

    if (flWheelRef.current) {
      flWheelRef.current.rotation.y = THREE.MathUtils.lerp(
        flWheelRef.current.rotation.y,
        steer,
        0.24,
      );
      const mesh = flWheelRef.current.children[0];
      if (mesh) mesh.rotation.x -= spin;
    }
    if (frWheelRef.current) {
      frWheelRef.current.rotation.y = THREE.MathUtils.lerp(
        frWheelRef.current.rotation.y,
        steer,
        0.24,
      );
      const mesh = frWheelRef.current.children[0];
      if (mesh) mesh.rotation.x -= spin;
    }
    if (rlWheelRef.current) rlWheelRef.current.rotation.x -= spin;
    if (rrWheelRef.current) rrWheelRef.current.rotation.x -= spin;

    const boost = boostingRef.current;
    if (drsFlapRef.current) {
      drsFlapRef.current.rotation.x = THREE.MathUtils.lerp(
        drsFlapRef.current.rotation.x,
        boost ? -0.62 : 0,
        0.2,
      );
    }

    const flicker = 0.85 + Math.random() * 0.55;
    if (flameLeftRef.current) {
      flameLeftRef.current.visible = boost;
      flameLeftRef.current.scale.set(1, 1, flicker * 1.6);
    }
    if (flameRightRef.current) {
      flameRightRef.current.visible = boost;
      flameRightRef.current.scale.set(1, 1, flicker * 1.6);
    }

    if (rainLightRef.current) {
      rainLightRef.current.emissiveIntensity = brakingRef.current
        ? 3.2
        : 0.9 + Math.sin(performance.now() * 0.012) * 0.5;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group position={[0, -0.45, 0]}>
      <mesh geometry={chassisGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Movable DRS Rear Wing Upper Flap */}
      <mesh
        ref={drsFlapRef}
        geometry={drsFlapGeo}
        material={MATTE_VOXEL_MATERIAL}
        position={[0, 0.91, 1.24]}
        castShadow
      />

      {/* 4 Wide Slick Tires */}
      <group ref={flWheelRef} position={[-0.78, 0.29, -0.82]}>
        <mesh geometry={wheelGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
      </group>
      <group ref={frWheelRef} position={[0.78, 0.29, -0.82]}>
        <mesh geometry={wheelGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
      </group>
      <mesh
        ref={rlWheelRef}
        geometry={wheelGeo}
        material={MATTE_VOXEL_MATERIAL}
        position={[-0.78, 0.29, 0.88]}
        castShadow
        receiveShadow
      />
      <mesh
        ref={rrWheelRef}
        geometry={wheelGeo}
        material={MATTE_VOXEL_MATERIAL}
        position={[0.78, 0.29, 0.88]}
        castShadow
        receiveShadow
      />

      {/* Night Nose Light */}
      <mesh position={[0, 0.36, -1.39]}>
        <boxGeometry args={[0.24, 0.08, 0.06]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive="#FEF08A"
          emissiveIntensity={isNight ? 3.2 : 0.7}
        />
      </mesh>
      {isNight && (
        <group position={[0, 0.42, -1.45]}>
          <pointLight color="#FEF08A" intensity={9} distance={20} decay={1.8} />
          <mesh position={[0, -0.15, -3.5]} rotation={[-Math.PI / 2 - 0.08, 0, 0]}>
            <coneGeometry args={[2.3, 6.8, 16, 1, true]} />
            <meshBasicMaterial
              color="#FEF08A"
              transparent
              opacity={0.14}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Glowing F1 Rear Rain Light */}
      <mesh position={[0, 0.32, 1.33]}>
        <boxGeometry args={[0.16, 0.14, 0.06]} />
        <meshStandardMaterial
          ref={rainLightRef}
          color="#FF1E1E"
          emissive="#FF0000"
          emissiveIntensity={1.2}
        />
      </mesh>

      {/* Twin Exhaust Boost Flames */}
      <mesh ref={flameLeftRef} position={[-0.14, 0.32, 1.48]} visible={false}>
        <boxGeometry args={[0.14, 0.12, 0.5]} />
        <meshBasicMaterial color="#38BDF8" />
      </mesh>
      <mesh ref={flameRightRef} position={[0.14, 0.32, 1.48]} visible={false}>
        <boxGeometry args={[0.14, 0.12, 0.5]} />
        <meshBasicMaterial color="#FB923C" />
      </mesh>
    </group>
  );
}
