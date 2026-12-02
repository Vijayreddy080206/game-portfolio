import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { launchControlState } from '../../engine/inputState';

interface VehicleVisualProps {
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  brakingRef: React.MutableRefObject<boolean>;
  boostingRef: React.MutableRefObject<boolean>;
}

function createPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, 34, 96);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('IND', 17, 56);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 90);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AP 04 0802', 145, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function VoxelDucati({
  speedRef,
  steerRef,
  brakingRef,
  boostingRef,
}: VehicleVisualProps) {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const liveryMode = useWorldStore((s) => s.liveryMode);
  const isLotus = liveryMode === 'lotus';
  const frontAssemblyRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Mesh>(null);
  const rearWheelRef = useRef<THREE.Mesh>(null);
  const flameLeftRef = useRef<THREE.Mesh>(null);
  const flameRightRef = useRef<THREE.Mesh>(null);
  const brakeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { chassisGeo, frontForkGeo, wheelGeo, riderGeo, plateTex } = useMemo(() => {
    const primary = isLotus ? '#141418' : '#DC0000';
    const secondary = isLotus ? '#D4AF37' : '#C40000';
    const stripe = isLotus ? '#FACC15' : '#F8FAFC';

    const cGeo = buildVoxelGeometry([
      // Matte carbon trellis frame & engine block
      { x: 0, y: 0.48, z: 0.05, w: 0.42, h: 0.42, d: 1.05, color: '#1E1E24' },
      { x: 0, y: 0.34, z: 0.56, w: 0.24, h: 0.14, d: 0.72, color: '#27272F' },
      // Twin under-seat / side exhausts
      { x: -0.24, y: 0.42, z: 0.72, w: 0.12, h: 0.14, d: 0.68, color: isLotus ? '#D4AF37' : '#475569' },
      { x: 0.24, y: 0.42, z: 0.72, w: 0.12, h: 0.14, d: 0.68, color: isLotus ? '#D4AF37' : '#475569' },
      // Sculpted tank & side fairings
      { x: 0, y: 0.82, z: -0.18, w: 0.54, h: 0.34, d: 0.74, color: primary },
      { x: 0, y: 0.995, z: -0.18, w: 0.16, h: 0.03, d: 0.72, color: stripe },
      { x: -0.26, y: 0.62, z: -0.24, w: 0.14, h: 0.34, d: 0.58, color: secondary },
      { x: 0.26, y: 0.62, z: -0.24, w: 0.14, h: 0.34, d: 0.58, color: secondary },
      // Matte black seat + tail cowl
      { x: 0, y: 0.76, z: 0.34, w: 0.38, h: 0.14, d: 0.48, color: '#1E1E24' },
      { x: 0, y: 0.86, z: 0.72, w: 0.36, h: 0.18, d: 0.44, color: primary },
      { x: 0, y: 0.96, z: 0.72, w: 0.16, h: 0.03, d: 0.4, color: stripe },
      // Rear fender & plate holder
      { x: 0, y: 0.64, z: 0.98, w: 0.24, h: 0.18, d: 0.14, color: '#1E1E24' },
    ]);

    const fGeo = buildVoxelGeometry([
      { x: -0.18, y: 0.58, z: 0, w: 0.09, h: 0.68, d: 0.09, color: '#D4AF37' },
      { x: 0.18, y: 0.58, z: 0, w: 0.09, h: 0.68, d: 0.09, color: '#D4AF37' },
      { x: 0, y: 0.86, z: -0.1, w: 0.48, h: 0.34, d: 0.42, color: primary },
      { x: 0, y: 0.88, z: -0.32, w: 0.22, h: 0.18, d: 0.04, color: stripe },
      { x: 0, y: 1.07, z: -0.02, w: 0.36, h: 0.16, d: 0.22, color: '#1E293B' },
      { x: 0, y: 0.98, z: 0.1, w: 0.78, h: 0.07, d: 0.08, color: '#1E1E24' },
      { x: -0.39, y: 0.98, z: 0.1, w: 0.1, h: 0.09, d: 0.1, color: secondary },
      { x: 0.39, y: 0.98, z: 0.1, w: 0.1, h: 0.09, d: 0.1, color: secondary },
      { x: 0, y: 0.48, z: -0.06, w: 0.26, h: 0.08, d: 0.34, color: primary },
    ]);

    const wGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0, w: 0.24, h: 0.62, d: 0.62, color: '#17171C' },
      { x: 0, y: 0, z: 0, w: 0.26, h: 0.34, d: 0.34, color: '#2F333D' },
      { x: 0, y: 0, z: 0, w: 0.28, h: 0.12, d: 0.38, color: '#D4AF37' },
      { x: 0, y: 0, z: 0, w: 0.28, h: 0.38, d: 0.12, color: '#D4AF37' },
    ]);

    const rGeo = buildVoxelGeometry([
      { x: -0.22, y: 0.56, z: 0.16, w: 0.16, h: 0.42, d: 0.22, color: '#1E1E24' },
      { x: 0.22, y: 0.56, z: 0.16, w: 0.16, h: 0.42, d: 0.22, color: '#1E1E24' },
      { x: 0, y: 1.12, z: 0.14, w: 0.52, h: 0.54, d: 0.34, color: primary },
      { x: 0, y: 1.14, z: 0.16, w: 0.18, h: 0.48, d: 0.36, color: stripe },
      { x: -0.28, y: 1.06, z: -0.22, w: 0.14, h: 0.16, d: 0.52, color: '#1E1E24' },
      { x: 0.28, y: 1.06, z: -0.22, w: 0.14, h: 0.16, d: 0.52, color: '#1E1E24' },
      { x: 0, y: 1.56, z: -0.02, w: 0.42, h: 0.42, d: 0.44, color: primary },
      { x: 0, y: 1.76, z: -0.02, w: 0.18, h: 0.06, d: 0.42, color: stripe },
      { x: 0, y: 1.56, z: -0.23, w: 0.34, h: 0.18, d: 0.08, color: '#0F172A' },
    ]);

    return {
      chassisGeo: cGeo,
      frontForkGeo: fGeo,
      wheelGeo: wGeo,
      riderGeo: rGeo,
      plateTex: createPlateTexture(),
    };
  }, [isLotus]);

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      frontForkGeo.dispose();
      wheelGeo.dispose();
      riderGeo.dispose();
      plateTex.dispose();
    };
  }, [chassisGeo, frontForkGeo, wheelGeo, riderGeo, plateTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 1.45;
    if (frontWheelRef.current) frontWheelRef.current.rotation.x -= spin;
    if (rearWheelRef.current) rearWheelRef.current.rotation.x -= spin;
    if (frontAssemblyRef.current) {
      frontAssemblyRef.current.rotation.y = THREE.MathUtils.lerp(
        frontAssemblyRef.current.rotation.y,
        steerRef.current * 0.42,
        0.22,
      );
    }

    const boost = boostingRef.current || launchControlState.revLevel > 0.72 || launchControlState.autoDriveTimer > 0;
    const flicker = 0.85 + Math.random() * 0.5;
    if (flameLeftRef.current) {
      flameLeftRef.current.visible = boost;
      flameLeftRef.current.scale.set(1, 1, flicker * 1.5);
    }
    if (flameRightRef.current) {
      flameRightRef.current.visible = boost;
      flameRightRef.current.scale.set(1, 1, flicker * 1.5);
    }

    if (brakeMatRef.current) {
      brakeMatRef.current.emissiveIntensity = brakingRef.current ? 2.6 : 0.7;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group position={[0, -0.45, 0]}>
      {/* Main Chassis */}
      <mesh geometry={chassisGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
      {/* Rider */}
      <mesh geometry={riderGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Rear Wheel */}
      <mesh
        ref={rearWheelRef}
        geometry={wheelGeo}
        material={MATTE_VOXEL_MATERIAL}
        position={[0, 0.31, 0.82]}
        castShadow
        receiveShadow
      />

      {/* Steerable Front Fork & Wheel */}
      <group ref={frontAssemblyRef} position={[0, 0, -0.74]}>
        <mesh geometry={frontForkGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={frontWheelRef}
          geometry={wheelGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0, 0.31, -0.08]}
          castShadow
          receiveShadow
        />
        {/* Glowing Headlight Block */}
        <mesh position={[0, 0.84, -0.32]}>
          <boxGeometry args={[0.28, 0.14, 0.08]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#FEF08A"
            emissiveIntensity={isNight ? 3.2 : 0.9}
          />
        </mesh>
        {/* Night Headlight Cone & Light */}
        {isNight && (
          <group position={[0, 0.78, -0.42]}>
            <pointLight color="#FEF08A" intensity={8} distance={18} decay={1.8} />
            <mesh position={[0, -0.32, -3.2]} rotation={[-Math.PI / 2 - 0.12, 0, 0]}>
              <coneGeometry args={[2.1, 6.2, 16, 1, true]} />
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
      </group>

      {/* AP 04 0802 Rear Plate */}
      <mesh position={[0, 0.64, 1.06]}>
        <planeGeometry args={[0.42, 0.16]} />
        <meshStandardMaterial map={plateTex} roughness={0.6} />
      </mesh>

      {/* Brake Tail Light */}
      <mesh position={[0, 0.85, 0.95]}>
        <boxGeometry args={[0.26, 0.09, 0.06]} />
        <meshStandardMaterial
          ref={brakeMatRef}
          color="#FF1E1E"
          emissive="#FF0000"
          emissiveIntensity={0.7}
        />
      </mesh>

      {/* Twin Boost Exhaust Flames */}
      <mesh ref={flameLeftRef} position={[-0.24, 0.42, 1.24]} visible={false}>
        <boxGeometry args={[0.12, 0.12, 0.44]} />
        <meshBasicMaterial color={isLotus ? '#FACC15' : '#38BDF8'} />
      </mesh>
      <mesh ref={flameRightRef} position={[0.24, 0.42, 1.24]} visible={false}>
        <boxGeometry args={[0.12, 0.12, 0.44]} />
        <meshBasicMaterial color={isLotus ? '#D4AF37' : '#FB923C'} />
      </mesh>
    </group>
  );
}
