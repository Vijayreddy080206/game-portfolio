import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import {
  CHAMPIONSHIP_TROPHIES,
  LAUNCH_GANTRY_COORDS,
  NEURAL_MATRIX_CENTER,
  START_FINISH_COORDS,
  TIMELINE_MILESTONES,
} from '../../data/journeyData';
import { getTerrainHeight, WATER_LEVEL } from '../islandLayout';
import {
  buildVoxelGeometry,
  MATTE_VOXEL_MATERIAL,
  type VoxelBox,
} from '../../engine/voxelBuilder';
import { liveVehiclePose } from '../../engine/inputState';
import { soundEngine } from '../../engine/SoundEngine';
import { useWorldStore } from '../../store/useWorldStore';

const STATIC_USER_DATA = { isStaticObstacle: true };

export interface SectorGateDef {
  sector: 1 | 2 | 3;
  x: number;
  z: number;
  rotY: number;
  color: string;
  label: string;
}

export const SECTOR_GATES: SectorGateDef[] = [
  { sector: 1, x: -88, z: -68, rotY: -0.42, color: '#22D3EE', label: 'SECTOR 1' },
  { sector: 2, x: -44, z: -18, rotY: 0, color: '#A855F7', label: 'SECTOR 2' },
  { sector: 3, x: -64, z: 78, rotY: -1.18, color: '#FACC15', label: 'SECTOR 3' },
];

function createCheckeredLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cols = 16;
    const rows = 4;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#0F172A';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStartHeaderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#E10600';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START / FINISH · F1 TIME TRIAL', 256, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTimelineCardTexture(
  title: string,
  tag: string,
  detail: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 16);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 506, 250);

    ctx.fillStyle = accent;
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(tag, 28, 56);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 30px "Space Grotesk", sans-serif';
    const words = title.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).trim().length <= 22 && !line2) {
        line1 = (line1 + ' ' + w).trim();
      } else {
        line2 = (line2 + ' ' + w).trim();
      }
    }
    ctx.fillText(line1, 28, 108);
    if (line2) ctx.fillText(line2, 28, 146);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 21px "Space Grotesk", sans-serif';
    ctx.fillText(detail, 28, 212);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _dummy = new THREE.Object3D();
const _tileColor = new THREE.Color();

export function ExperienceZones() {
  const gamePhase = useWorldStore((s) => s.gamePhase);
  const worldReady = useWorldStore((s) => s.worldReady);
  const loadProgress = useWorldStore((s) => s.loadProgress);
  const collectedTrophies = useWorldStore((s) => s.collectedTrophies);
  const activeTimelineIndex = useWorldStore((s) => s.activeTimelineIndex);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);

  const trophyGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const timelineTotemRefs = useRef<(THREE.Group | null)[]>([]);
  const matrixTilesRef = useRef<THREE.InstancedMesh>(null);
  const matrixBarsRef = useRef<THREE.InstancedMesh>(null);
  const tileEnergiesRef = useRef<Float32Array>(new Float32Array(25));
  const lastActiveCellRef = useRef<number>(-1);

  const {
    launchGantryGeo,
    sectorArchGeo,
    trophyGeo,
    tileGeo,
    holoBarGeo,
    totemPostGeo,
    checkeredTex,
    startHeaderTex,
    timelineTextures,
  } = useMemo(() => {
    // 5-Light F1 Race Launch Gantry
    const lgBoxes: VoxelBox[] = [
      { x: -5.5, y: 2.8, z: 0, w: 0.65, h: 5.6, d: 0.65, color: '#18181B' },
      { x: 5.5, y: 2.8, z: 0, w: 0.65, h: 5.6, d: 0.65, color: '#18181B' },
      { x: 0, y: 5.2, z: 0, w: 11.6, h: 0.85, d: 0.72, color: '#1E1E24' },
      { x: 0, y: 5.75, z: 0, w: 7.4, h: 0.35, d: 0.78, color: '#E10600' },
    ];
    for (const bx of [-3.2, -1.6, 0, 1.6, 3.2]) {
      lgBoxes.push({
        x: bx,
        y: 4.55,
        z: 0,
        w: 0.78,
        h: 1.0,
        d: 0.48,
        color: '#0F172A',
      });
    }

    // Checkered Start/Finish & Sector Timing Arch Frame
    const sgGeo = buildVoxelGeometry([
      { x: -5.3, y: 2.3, z: 0, w: 0.45, h: 4.6, d: 0.45, color: '#1E293B' },
      { x: 5.3, y: 2.3, z: 0, w: 0.45, h: 4.6, d: 0.45, color: '#1E293B' },
      { x: 0, y: 4.5, z: 0, w: 11.1, h: 0.4, d: 0.45, color: '#0F172A' },
    ]);

    // Spinning Voxel Championship Cup
    const tGeo = buildVoxelGeometry([
      { x: 0, y: 0.14, z: 0, w: 0.72, h: 0.28, d: 0.72, color: '#18181B' },
      { x: 0, y: 0.38, z: 0, w: 0.32, h: 0.26, d: 0.32, color: '#D4AF37' },
      { x: 0, y: 0.68, z: 0, w: 0.68, h: 0.44, d: 0.68, color: '#FACC15' },
      { x: 0, y: 0.94, z: 0, w: 0.82, h: 0.14, d: 0.82, color: '#FDE047' },
      { x: -0.48, y: 0.72, z: 0, w: 0.22, h: 0.36, d: 0.18, color: '#D4AF37' },
      { x: 0.48, y: 0.72, z: 0, w: 0.22, h: 0.36, d: 0.18, color: '#D4AF37' },
    ]);

    const tTileGeo = new THREE.BoxGeometry(2.05, 0.08, 2.05);
    tTileGeo.computeBoundingBox();
    tTileGeo.computeBoundingSphere();

    const hBarGeo = new THREE.BoxGeometry(0.65, 1.0, 0.65);
    hBarGeo.computeBoundingBox();
    hBarGeo.computeBoundingSphere();

    const pGeo = buildVoxelGeometry([
      { x: 0, y: 0.85, z: 0, w: 0.35, h: 1.7, d: 0.35, color: '#1E293B' },
      { x: 0, y: 2.35, z: -0.1, w: 4.2, h: 2.15, d: 0.22, color: '#0F172A' },
    ]);

    return {
      launchGantryGeo: buildVoxelGeometry(lgBoxes),
      sectorArchGeo: sgGeo,
      trophyGeo: tGeo,
      tileGeo: tTileGeo,
      holoBarGeo: hBarGeo,
      totemPostGeo: pGeo,
      checkeredTex: createCheckeredLineTexture(),
      startHeaderTex: createStartHeaderTexture(),
      timelineTextures: TIMELINE_MILESTONES.map((m) =>
        createTimelineCardTexture(m.title, m.tag, m.detail, m.accentColor),
      ),
    };
  }, []);

  useEffect(() => {
    return () => {
      launchGantryGeo.dispose();
      sectorArchGeo.dispose();
      trophyGeo.dispose();
      tileGeo.dispose();
      holoBarGeo.dispose();
      totemPostGeo.dispose();
      checkeredTex.dispose();
      startHeaderTex.dispose();
      timelineTextures.forEach((t) => t.dispose());
    };
  }, [
    launchGantryGeo,
    sectorArchGeo,
    trophyGeo,
    tileGeo,
    holoBarGeo,
    totemPostGeo,
    checkeredTex,
    startHeaderTex,
    timelineTextures,
  ]);

  const litLightsCount = useMemo(() => {
    if (gamePhase !== 'preloader') return 0;
    if (worldReady) return 5;
    if (loadProgress >= 80) return 4;
    if (loadProgress >= 60) return 3;
    if (loadProgress >= 40) return 2;
    return 1;
  }, [gamePhase, worldReady, loadProgress]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // 1. Rotate & bob spinning Championship Trophies
    for (let i = 0; i < CHAMPIONSHIP_TROPHIES.length; i++) {
      const grp = trophyGroupRefs.current[i];
      if (!grp || !grp.visible) continue;
      grp.rotation.y = t * 1.9 + i * 0.8;
      grp.children[0].position.y = 0.65 + Math.sin(t * 2.8 + i) * 0.22;
    }

    // 2. Smooth pop-up hover animation for Journey Timeline Totems
    for (let i = 0; i < TIMELINE_MILESTONES.length; i++) {
      const totem = timelineTotemRefs.current[i];
      if (!totem) continue;
      const active = activeTimelineIndex === i;
      const targetScale = active ? 1.16 : 0.94;
      const cur = totem.scale.x;
      const next = THREE.MathUtils.lerp(cur, targetScale, 1 - Math.exp(-8 * dt));
      totem.scale.setScalar(next);
      totem.position.y = THREE.MathUtils.lerp(
        totem.position.y,
        active ? 0.35 : 0,
        1 - Math.exp(-8 * dt),
      );
    }

    // 3. Interactive 5x5 "Neural Pulse" Data-Science Floor Matrix [-64, 0.5]
    if (matrixTilesRef.current && matrixBarsRef.current) {
      const [mx, mz] = NEURAL_MATRIX_CENTER;
      const spacing = 2.4;
      let closestCell = -1;
      let closestDist = 3.2;

      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const idx = r * 5 + c;
          const tx = mx + (c - 2) * spacing;
          const tz = mz + (r - 2) * spacing;
          const d = Math.hypot(liveVehiclePose.x - tx, liveVehiclePose.z - tz);
          if (d < closestDist) {
            closestDist = d;
            closestCell = idx;
          }
        }
      }

      if (closestCell !== -1 && closestCell !== lastActiveCellRef.current) {
        lastActiveCellRef.current = closestCell;
        const activeR = Math.floor(closestCell / 5);
        const activeC = closestCell % 5;
        soundEngine.playNeuralPulse(activeR, activeC);
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 5; c++) {
            const manhattan = Math.abs(r - activeR) + Math.abs(c - activeC);
            if (manhattan <= 2) {
              const boost = manhattan === 0 ? 1.0 : manhattan === 1 ? 0.65 : 0.32;
              const i = r * 5 + c;
              tileEnergiesRef.current[i] = Math.max(tileEnergiesRef.current[i], boost);
            }
          }
        }
      } else if (closestCell === -1) {
        lastActiveCellRef.current = -1;
      }

      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const idx = r * 5 + c;
          const e = Math.max(0, tileEnergiesRef.current[idx] - dt * 1.4);
          tileEnergiesRef.current[idx] = e;
          const tx = mx + (c - 2) * spacing;
          const tz = mz + (r - 2) * spacing;
          const ambientWave = (Math.sin(t * 2.2 + r * 0.7 + c * 0.6) + 1) * 0.5;
          const energy = Math.min(1, e + ambientWave * 0.16);

          _dummy.position.set(tx, 0.045 + energy * 0.06, tz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          matrixTilesRef.current.setMatrixAt(idx, _dummy.matrix);

          if (e > 0.45) {
            _tileColor.set('#22D3EE');
          } else if (e > 0.15) {
            _tileColor.set('#F59E0B');
          } else {
            _tileColor.set('#1E293B').lerp(new THREE.Color('#0284C7'), ambientWave * 0.45);
          }
          matrixTilesRef.current.setColorAt(idx, _tileColor);

          // Holographic data column rising subtly at edge or softly beneath glowing aura
          const barH = 0.08 + energy * (e > 0.25 ? 1.55 : 0.24);
          _dummy.position.set(tx, 0.05 + barH * 0.5, tz);
          _dummy.scale.set(0.32, barH, 0.32);
          _dummy.updateMatrix();
          matrixBarsRef.current.setMatrixAt(idx, _dummy.matrix);
          matrixBarsRef.current.setColorAt(idx, _tileColor);
        }
      }

      matrixTilesRef.current.instanceMatrix.needsUpdate = true;
      matrixBarsRef.current.instanceMatrix.needsUpdate = true;
      if (matrixTilesRef.current.instanceColor) {
        matrixTilesRef.current.instanceColor.needsUpdate = true;
      }
      if (matrixBarsRef.current.instanceColor) {
        matrixBarsRef.current.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* 1. 5-Light F1 Race Launch Gantry [2, 62] */}
      <group position={[LAUNCH_GANTRY_COORDS[0], 0, LAUNCH_GANTRY_COORDS[1]]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[0.45, 2.8, 0.45]} position={[-5.5, 2.8, 0]} />
          <CuboidCollider args={[0.45, 2.8, 0.45]} position={[5.5, 2.8, 0]} />
        </RigidBody>
        <mesh geometry={launchGantryGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {[-3.2, -1.6, 0, 1.6, 3.2].map((bx, idx) => {
          const lit = idx < litLightsCount;
          return (
            <mesh key={`f1-l-${idx}`} position={[bx, 4.55, 0.26]}>
              <boxGeometry args={[0.56, 0.56, 0.1]} />
              <meshStandardMaterial
                color={lit ? '#EF4444' : '#3F1D1D'}
                emissive={lit ? '#EF4444' : '#000000'}
                emissiveIntensity={lit ? 3.4 : 0}
              />
            </mesh>
          );
        })}
      </group>

      {/* 2. Checkered Start / Finish Line & Header Arch [2, 58] */}
      <group position={[START_FINISH_COORDS[0], 0, START_FINISH_COORDS[1]]}>
        <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[9.4, 2.2]} />
          <meshStandardMaterial map={checkeredTex} roughness={0.8} />
        </mesh>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[0.35, 2.3, 0.35]} position={[-5.3, 2.3, 0]} />
          <CuboidCollider args={[0.35, 2.3, 0.35]} position={[5.3, 2.3, 0]} />
        </RigidBody>
        <mesh geometry={sectorArchGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
        <mesh position={[0, 4.5, 0.25]}>
          <planeGeometry args={[7.4, 1.05]} />
          <meshStandardMaterial
            map={startHeaderTex}
            emissive="#FFFFFF"
            emissiveMap={startHeaderTex}
            emissiveIntensity={0.45}
          />
        </mesh>
      </group>

      {/* 3. Sector 1 / 2 / 3 F1 Circuit Timing Gates */}
      {SECTOR_GATES.map((sg) => (
        <group key={`sg-${sg.sector}`} position={[sg.x, 0, sg.z]} rotation={[0, sg.rotY, 0]}>
          <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
            <CuboidCollider args={[0.35, 2.3, 0.35]} position={[-5.3, 2.3, 0]} />
            <CuboidCollider args={[0.35, 2.3, 0.35]} position={[5.3, 2.3, 0]} />
          </RigidBody>
          <mesh geometry={sectorArchGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
          <mesh position={[0, 4.5, 0]} castShadow>
            <boxGeometry args={[4.4, 0.56, 0.52]} />
            <meshStandardMaterial
              color={sg.color}
              emissive={sg.color}
              emissiveIntensity={1.2}
            />
          </mesh>
          <mesh position={[0, 0.034, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[9.0, 0.55]} />
            <meshStandardMaterial
              color={sg.color}
              emissive={sg.color}
              emissiveIntensity={1.1}
              transparent
              opacity={0.78}
            />
          </mesh>
        </group>
      ))}

      {/* 4. Glowing Journey Timeline Boulevard (x = 34, z = 50..0) */}
      <group>
        {/* Flush dual neon outer rails + golden timeline center rail */}
        <mesh position={[29.4, 0.032, 25]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.26, 54]} />
          <meshStandardMaterial color="#38BDF8" emissive="#06B6D4" emissiveIntensity={1.25} />
        </mesh>
        <mesh position={[38.6, 0.032, 25]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.26, 54]} />
          <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={1.25} />
        </mesh>
        <mesh position={[34.0, 0.03, 25]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.22, 54]} />
          <meshStandardMaterial color="#FACC15" emissive="#D4AF37" emissiveIntensity={0.95} />
        </mesh>

        {/* 6 Interactive Holographic Milestone Totems along west shoulder x = 27.2 */}
        {TIMELINE_MILESTONES.map((ms, idx) => {
          const isActive = activeTimelineIndex === idx;
          return (
            <group
              key={ms.id}
              ref={(el) => {
                timelineTotemRefs.current[idx] = el;
              }}
              position={[ms.x - 6.8, 0, ms.z]}
              rotation={[0, 0.35, 0]}
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playUiChime();
                triggerGpRadio(`GP · ${ms.tag}: ${ms.title} — ${ms.detail}`);
              }}
              onPointerOver={() => {
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
              }}
            >
              <mesh geometry={totemPostGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
              <mesh position={[0, 2.35, 0.05]}>
                <planeGeometry args={[3.9, 1.95]} />
                <meshStandardMaterial
                  map={timelineTextures[idx]}
                  emissive="#FFFFFF"
                  emissiveMap={timelineTextures[idx]}
                  emissiveIntensity={isActive ? 0.95 : 0.35}
                />
              </mesh>
              <mesh position={[6.8, 0.035, 0]} rotation={[-Math.PI / 2, 0, -0.35]}>
                <ringGeometry args={[1.1, 1.45, 24]} />
                <meshStandardMaterial
                  color={ms.accentColor}
                  emissive={ms.accentColor}
                  emissiveIntensity={isActive ? 1.8 : 0.7}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* 5. Interactive 5x5 "Neural Pulse" Data-Science Floor Matrix [-64, 0.5] */}
      <group>
        <mesh
          position={[NEURAL_MATRIX_CENTER[0], 0.025, NEURAL_MATRIX_CENTER[1]]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[12.8, 12.8]} />
          <meshStandardMaterial color="#0F172A" roughness={0.75} />
        </mesh>
        <instancedMesh
          ref={matrixTilesRef}
          args={[tileGeo, undefined, 25]}
          frustumCulled={false}
          receiveShadow
        >
          <meshStandardMaterial roughness={0.35} metalness={0.15} />
        </instancedMesh>
        <instancedMesh
          ref={matrixBarsRef}
          args={[holoBarGeo, undefined, 25]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            transparent
            opacity={0.38}
            roughness={0.2}
          />
        </instancedMesh>
      </group>

      {/* 6. 8 Spinning Golden Championship Cups */}
      {CHAMPIONSHIP_TROPHIES.map((trp, idx) => {
        const collected = collectedTrophies.includes(trp.id);
        const baseY = trp.hintY ?? Math.max(WATER_LEVEL + 0.15, getTerrainHeight(trp.x, trp.z));
        return (
          <group
            key={`trophy-${trp.id}`}
            ref={(el) => {
              trophyGroupRefs.current[idx] = el;
            }}
            position={[trp.x, baseY, trp.z]}
            visible={!collected}
          >
            <mesh geometry={trophyGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
            <mesh position={[0, -0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.05, 1.38, 24]} />
              <meshStandardMaterial
                color="#FACC15"
                emissive="#FACC15"
                emissiveIntensity={1.6}
                transparent
                opacity={0.78}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
