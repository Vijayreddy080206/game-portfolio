import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { LANDMARKS, type LandmarkItem } from '../../data/journeyData';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL } from '../../engine/voxelBuilder';
import { soundEngine } from '../../engine/SoundEngine';
import { useWorldStore } from '../../store/useWorldStore';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function createBillboardTexture(lm: LandmarkItem): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep studio slate card background
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 320);

    // Accent border & top strip
    ctx.fillStyle = lm.accentColor;
    ctx.fillRect(0, 0, 512, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 316);

    // Category pill
    const catLabel =
      lm.category === 'project'
        ? 'FLAGSHIP PROJECT'
        : lm.category === 'finale'
          ? 'CAMPUS FINALE'
          : 'PIT-STOP HUB';
    ctx.fillStyle = lm.accentColor;
    ctx.fillRect(26, 30, 178, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(catLabel, 38, 45);

    // Zone text
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(lm.zone.toUpperCase(), 486, 45);

    // Project Title (wrapped cleanly)
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 31px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    const lines = wrapTextLines(ctx, lm.title, 460, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 26, 98 + idx * 38);
    });

    // Visual mini-diagram / accent bar
    const barY = lines.length > 1 ? 168 : 148;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(26, barY, 460, 14);
    ctx.fillStyle = lm.accentColor;
    ctx.fillRect(26, barY, 260, 14);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(294, barY, 96, 14);

    // Top Tech Stack pills (fitted cleanly without mid-word ellipsis)
    const pills = lm.techStack.slice(0, 3);
    let px = 26;
    const py = 204;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    for (const pill of pills) {
      const label = pill.length > 18 ? pill.split(' ')[0] : pill;
      const w = ctx.measureText(label).width + 20;
      if (px + w > 488) break;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(px, py, w, 34);
      ctx.strokeStyle = lm.accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, w, 34);
      ctx.fillStyle = '#E2E8F0';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + 10, py + 17);
      px += w + 8;
    }

    // Bottom interaction cue
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 266, 512, 54);
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PARK ON BAY OR CLICK TO INSPECT  →', 256, 294);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function ProjectBillboards() {
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const timeOfDay = useWorldStore((s) => s.timeOfDay);

  const frameGeo = useMemo(
    () =>
      buildVoxelGeometry([
        // Two sturdy dark steel legs
        { x: -1.45, y: 0.9, z: 0, w: 0.24, h: 1.8, d: 0.24, color: '#1E293B' },
        { x: 1.45, y: 0.9, z: 0, w: 0.24, h: 1.8, d: 0.24, color: '#1E293B' },
        { x: -1.45, y: 0.1, z: 0, w: 0.55, h: 0.2, d: 0.55, color: '#475569' },
        { x: 1.45, y: 0.1, z: 0, w: 0.55, h: 0.2, d: 0.55, color: '#475569' },
      ]),
    [],
  );

  const boardBackingGeo = useMemo(
    () =>
      buildVoxelGeometry([
        { x: 0, y: 0, z: -0.1, w: 4.3, h: 2.75, d: 0.18, color: '#1E293B' },
      ]),
    [],
  );

  const textures = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    LANDMARKS.forEach((lm) => {
      map.set(lm.id, createBillboardTexture(lm));
    });
    return map;
  }, []);

  useEffect(() => {
    return () => {
      frameGeo.dispose();
      boardBackingGeo.dispose();
      textures.forEach((t) => t.dispose());
    };
  }, [frameGeo, boardBackingGeo, textures]);

  const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {LANDMARKS.map((lm) => {
        const bx = lm.coords[0] + lm.billboardOffset[0];
        const bz = lm.coords[1] + lm.billboardOffset[1];
        const tex = textures.get(lm.id);

        return (
          <group
            key={`bb-${lm.id}`}
            position={[bx, 0, bz]}
            rotation={[0, Math.PI / 4, 0]}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playUiChime();
              openDrawer(lm.id);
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
              <CuboidCollider args={[1.7, 1.5, 0.35]} position={[0, 1.5, 0]} />
            </RigidBody>

            <mesh
              geometry={frameGeo}
              material={MATTE_VOXEL_MATERIAL}
              castShadow
              receiveShadow
            />

            {/* Tilted Easel Screen angled ~22° upward toward isometric camera */}
            <group position={[0, 2.35, 0.05]} rotation={[-0.36, 0, 0]}>
              <mesh
                geometry={boardBackingGeo}
                material={MATTE_VOXEL_MATERIAL}
                castShadow
              />
              {tex && (
                <mesh position={[0, 0, 0.01]}>
                  <planeGeometry args={[4.05, 2.52]} />
                  <meshStandardMaterial
                    map={tex}
                    emissive="#FFFFFF"
                    emissiveMap={tex}
                    emissiveIntensity={isNight ? 0.58 : 0.28}
                    roughness={0.6}
                  />
                </mesh>
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
}
