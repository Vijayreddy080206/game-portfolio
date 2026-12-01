import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

/**
 * Houses the 5 Project Landmarks around the circuit:
 * - Hospital Readmission Med-Lab ([-20, 2])
 * - GenAI Knowledge Dome ([-59, -6])
 * - YouTube Multi-Agent Studio ([-55, -37])
 * - Ionic Pulse Wealth Tower ([59, -6])
 * - Hoshitha Boutique ([55, -37])
 */
export function TechLandmarks() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);

  const medCrossRef = useRef<THREE.Mesh>(null);
  const dataOrbitRef = useRef<THREE.Group>(null);
  const ytDishRef = useRef<THREE.Mesh>(null);
  const wealthBarsRef = useRef<THREE.Group>(null);
  const boutiqueWindowRef = useRef<THREE.MeshStandardMaterial>(null);

  const {
    medLabGeo,
    medCrossGeo,
    domeGeo,
    orbitCubeGeo,
    studioGeo,
    dishGeo,
    towerGeo,
    boutiqueGeo,
  } = useMemo(() => {
    // 1. Hospital Med-Lab ([-20, 2])
    const mBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 8.6, h: 0.2, d: 6.8, color: '#CBD5E1' },
      { x: 0, y: 1.9, z: 0, w: 7.4, h: 3.4, d: 5.6, color: '#F8FAFC' },
      { x: 0, y: 3.7, z: 0, w: 7.8, h: 0.35, d: 6.0, color: '#14B8A6' },
      // Entry canopy facing +Z toward pad [-20, 12]
      { x: 0, y: 1.5, z: 3.2, w: 3.0, h: 0.3, d: 1.4, color: '#0D9488' },
      { x: 0, y: 1.0, z: 2.85, w: 1.8, h: 2.0, d: 0.2, color: '#0F172A' },
      // Teal side accent bands
      { x: -3.72, y: 1.9, z: 0, w: 0.15, h: 0.6, d: 4.8, color: '#14B8A6' },
      { x: 3.72, y: 1.9, z: 0, w: 0.15, h: 0.6, d: 4.8, color: '#14B8A6' },
    ];
    const mcBoxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 1.8, h: 0.55, d: 0.55, color: '#EF4444' },
      { x: 0, y: 0, z: 0, w: 0.55, h: 1.8, d: 0.55, color: '#EF4444' },
    ];

    // 2. GenAI Knowledge Dome ([-59, -6])
    const dBoxes: VoxelBox[] = [
      { x: 0, y: 0.12, z: 0, w: 9.2, h: 0.24, d: 9.2, color: '#1E293B' },
      { x: 0, y: 1.4, z: 0, w: 7.6, h: 2.4, d: 7.6, color: '#312E81' },
      { x: 0, y: 3.1, z: 0, w: 6.0, h: 1.2, d: 6.0, color: '#4338CA' },
      { x: 0, y: 4.1, z: 0, w: 4.2, h: 0.9, d: 4.2, color: '#06B6D4' },
      { x: 0, y: 4.85, z: 0, w: 2.2, h: 0.6, d: 2.2, color: '#67E8F9' },
      // Cyan portal facing +X toward pad [-48, -6]
      { x: 3.85, y: 1.25, z: 0, w: 0.3, h: 2.3, d: 2.4, color: '#06B6D4' },
    ];
    const ocBoxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 0.72, h: 0.72, d: 0.72, color: '#22D3EE' },
    ];

    // 3. YouTube Multi-Agent Studio ([-55, -37])
    const sBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 8.8, h: 0.2, d: 7.6, color: '#18181B' },
      { x: 0, y: 2.2, z: 0, w: 7.4, h: 4.0, d: 6.4, color: '#27272A' },
      // Crimson facade facing +X toward [-42, -32]
      { x: 3.75, y: 2.4, z: 0, w: 0.25, h: 3.2, d: 5.4, color: '#DC2626' },
      // Giant voxel Play Button triangle stepped blocks on facade
      { x: 3.92, y: 2.4, z: -0.7, w: 0.28, h: 1.8, d: 0.55, color: '#F8FAFC' },
      { x: 3.92, y: 2.4, z: -0.1, w: 0.28, h: 1.2, d: 0.55, color: '#F8FAFC' },
      { x: 3.92, y: 2.4, z: 0.5, w: 0.28, h: 0.6, d: 0.55, color: '#F8FAFC' },
      // Rooftop trim
      { x: 0, y: 4.35, z: 0, w: 7.8, h: 0.3, d: 6.8, color: '#EF4444' },
    ];
    const dishBoxes: VoxelBox[] = [
      { x: 0, y: 0.5, z: 0, w: 0.24, h: 1.0, d: 0.24, color: '#CBD5E1' },
      { x: 0, y: 1.15, z: 0, w: 1.5, h: 0.9, d: 0.2, color: '#F8FAFC' },
      { x: 0, y: 1.15, z: 0.25, w: 0.35, h: 0.35, d: 0.4, color: '#EF4444' },
    ];

    // 4. Ionic Pulse Wealth Tower ([59, -6])
    const tBoxes: VoxelBox[] = [
      { x: 0, y: 0.14, z: 0, w: 9.6, h: 0.28, d: 9.6, color: '#1E293B' },
      // Sleek blue glass & gold skyscraper
      { x: 0, y: 4.2, z: 0, w: 6.4, h: 8.2, d: 6.4, color: '#1D4ED8' },
      { x: 0, y: 8.9, z: 0, w: 4.8, h: 1.4, d: 4.8, color: '#2563EB' },
      // Gold architectural ribs
      { x: -3.25, y: 4.2, z: -3.25, w: 0.35, h: 8.4, d: 0.35, color: '#D4AF37' },
      { x: 3.25, y: 4.2, z: -3.25, w: 0.35, h: 8.4, d: 0.35, color: '#D4AF37' },
      { x: -3.25, y: 4.2, z: 3.25, w: 0.35, h: 8.4, d: 0.35, color: '#D4AF37' },
      { x: 3.25, y: 4.2, z: 3.25, w: 0.35, h: 8.4, d: 0.35, color: '#D4AF37' },
      // Gold crown spire
      { x: 0, y: 10.2, z: 0, w: 0.45, h: 1.6, d: 0.45, color: '#FACC15' },
    ];

    // 5. Hoshitha Boutique ([55, -37])
    const bBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 8.6, h: 0.2, d: 7.4, color: '#E2E8F0' },
      { x: 0, y: 1.9, z: 0, w: 7.2, h: 3.5, d: 6.0, color: '#FFF1F2' },
      { x: 0, y: 3.85, z: 0, w: 7.6, h: 0.4, d: 6.4, color: '#F43F5E' },
      // Striped rose/gold awning facing -X toward [42, -32]
      { x: -3.9, y: 2.35, z: -2.0, w: 1.4, h: 0.32, d: 1.0, color: '#F43F5E' },
      { x: -3.9, y: 2.35, z: -1.0, w: 1.4, h: 0.32, d: 1.0, color: '#FDE047' },
      { x: -3.9, y: 2.35, z: 0.0, w: 1.4, h: 0.32, d: 1.0, color: '#F43F5E' },
      { x: -3.9, y: 2.35, z: 1.0, w: 1.4, h: 0.32, d: 1.0, color: '#FDE047' },
      { x: -3.9, y: 2.35, z: 2.0, w: 1.4, h: 0.32, d: 1.0, color: '#F43F5E' },
      // Boutique gold sign arch
      { x: -3.65, y: 3.2, z: 0, w: 0.25, h: 0.7, d: 4.2, color: '#D4AF37' },
    ];

    return {
      medLabGeo: buildVoxelGeometry(mBoxes),
      medCrossGeo: buildVoxelGeometry(mcBoxes),
      domeGeo: buildVoxelGeometry(dBoxes),
      orbitCubeGeo: buildVoxelGeometry(ocBoxes),
      studioGeo: buildVoxelGeometry(sBoxes),
      dishGeo: buildVoxelGeometry(dishBoxes),
      towerGeo: buildVoxelGeometry(tBoxes),
      boutiqueGeo: buildVoxelGeometry(bBoxes),
    };
  }, []);

  useEffect(() => {
    return () => {
      medLabGeo.dispose();
      medCrossGeo.dispose();
      domeGeo.dispose();
      orbitCubeGeo.dispose();
      studioGeo.dispose();
      dishGeo.dispose();
      towerGeo.dispose();
      boutiqueGeo.dispose();
    };
  }, [
    medLabGeo,
    medCrossGeo,
    domeGeo,
    orbitCubeGeo,
    studioGeo,
    dishGeo,
    towerGeo,
    boutiqueGeo,
  ]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (medCrossRef.current) {
      medCrossRef.current.rotation.y = t * 1.4;
    }
    if (dataOrbitRef.current) {
      dataOrbitRef.current.rotation.y = t * 0.85;
      dataOrbitRef.current.position.y = 5.9 + Math.sin(t * 2.1) * 0.22;
    }
    if (ytDishRef.current) {
      ytDishRef.current.rotation.y = Math.sin(t * 0.9) * 0.85;
    }
    if (wealthBarsRef.current) {
      wealthBarsRef.current.children.forEach((bar, i) => {
        const s = 0.7 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.1));
        bar.scale.y = s;
        bar.position.y = s * 0.9;
      });
    }
    if (boutiqueWindowRef.current) {
      boutiqueWindowRef.current.emissiveIntensity =
        timeOfDay === 'night' ? 2.1 : 0.45;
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
      {/* 1. Hospital Readmission Med-Lab ([-20, 2]) */}
      <group position={[-20, 0, 2]} {...clickBind('hospital-ml')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.9, 2.0, 3.0]} position={[0, 2.0, 0]} />
        </RigidBody>
        <mesh geometry={medLabGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={medCrossRef}
          geometry={medCrossGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0, 4.9, 0]}
          castShadow
        />
        {/* Clinic glowing windows */}
        <mesh position={[-2.1, 1.9, 2.83]}>
          <boxGeometry args={[1.3, 1.0, 0.08]} />
          <meshStandardMaterial
            color="#99F6E4"
            emissive="#2DD4BF"
            emissiveIntensity={isNight ? 2.0 : 0.4}
          />
        </mesh>
        <mesh position={[2.1, 1.9, 2.83]}>
          <boxGeometry args={[1.3, 1.0, 0.08]} />
          <meshStandardMaterial
            color="#99F6E4"
            emissive="#2DD4BF"
            emissiveIntensity={isNight ? 2.0 : 0.4}
          />
        </mesh>
      </group>

      {/* 2. GenAI Knowledge Dome ([-59, -6]) */}
      <group position={[-59, 0, -6]} {...clickBind('genai-rag')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[4.2, 2.5, 4.2]} position={[0, 2.5, 0]} />
        </RigidBody>
        <mesh geometry={domeGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <group ref={dataOrbitRef} position={[0, 5.9, 0]}>
          {[0, 1, 2, 3].map((idx) => {
            const ang = (idx * Math.PI) / 2;
            return (
              <mesh
                key={idx}
                geometry={orbitCubeGeo}
                material={MATTE_VOXEL_MATERIAL}
                position={[Math.cos(ang) * 2.5, 0, Math.sin(ang) * 2.5]}
                rotation={[ang, ang, 0]}
                castShadow
              />
            );
          })}
        </group>
        {/* Glowing Dome Portal */}
        <mesh position={[3.98, 1.25, 0]}>
          <boxGeometry args={[0.1, 2.0, 2.0]} />
          <meshStandardMaterial
            color="#67E8F9"
            emissive="#06B6D4"
            emissiveIntensity={isNight ? 2.5 : 0.8}
          />
        </mesh>
      </group>

      {/* 3. YouTube Multi-Agent Studio ([-55, -37]) */}
      <group position={[-55, 0, -37]} {...clickBind('youtube-agents')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.9, 2.3, 3.4]} position={[0, 2.3, 0]} />
        </RigidBody>
        <mesh geometry={studioGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={ytDishRef}
          geometry={dishGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0, 4.5, 0]}
          castShadow
        />
        {isNight && (
          <pointLight position={[4.8, 2.5, 0]} color="#F87171" intensity={6} distance={14} />
        )}
      </group>

      {/* 4. Ionic Pulse Wealth Tower ([59, -6]) */}
      <group position={[59, 0, -6]} {...clickBind('ionic-pulse')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.5, 4.5, 3.5]} position={[0, 4.5, 0]} />
        </RigidBody>
        <mesh geometry={towerGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Illuminated glass strips on tower facade */}
        <mesh position={[-3.23, 4.4, 0]}>
          <boxGeometry args={[0.08, 6.4, 4.4]} />
          <meshStandardMaterial
            color="#60A5FA"
            emissive="#3B82F6"
            emissiveIntensity={isNight ? 1.9 : 0.35}
          />
        </mesh>
        {/* Animated Bar-Chart Pillars in Tower Plaza */}
        <group ref={wealthBarsRef} position={[-4.2, 0.28, 0]}>
          <mesh position={[0, 0.9, -2.1]} castShadow>
            <boxGeometry args={[0.75, 1.8, 0.75]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.9, -0.7]} castShadow>
            <boxGeometry args={[0.75, 1.8, 0.75]} />
            <meshStandardMaterial color="#FACC15" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.9, 0.7]} castShadow>
            <boxGeometry args={[0.75, 1.8, 0.75]} />
            <meshStandardMaterial color="#22C55E" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.9, 2.1]} castShadow>
            <boxGeometry args={[0.75, 1.8, 0.75]} />
            <meshStandardMaterial color="#60A5FA" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* 5. Hoshitha Boutique ([55, -37]) */}
      <group position={[55, 0, -37]} {...clickBind('hoshitha-boutique')}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[3.8, 2.1, 3.2]} position={[0, 2.1, 0]} />
        </RigidBody>
        <mesh geometry={boutiqueGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Glowing display windows */}
        <mesh position={[-3.63, 1.2, 0]}>
          <boxGeometry args={[0.08, 1.6, 4.4]} />
          <meshStandardMaterial
            ref={boutiqueWindowRef}
            color="#FDE68A"
            emissive="#F59E0B"
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>
    </group>
  );
}
