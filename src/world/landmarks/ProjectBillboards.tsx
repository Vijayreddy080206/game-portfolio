import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { LANDMARKS, type LandmarkItem } from '../../data/journeyData';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
} from '../../engine/voxelBuilder';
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
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = lm.accentColor;
    ctx.fillRect(0, 0, 1024, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 1018, 506);

    const catLabel =
      lm.category === 'project'
        ? 'FLAGSHIP PROJECT'
        : lm.category === 'finale'
          ? 'CAMPUS FINALE'
          : 'PIT-STOP HUB';
    ctx.fillStyle = lm.accentColor;
    ctx.beginPath();
    ctx.roundRect(48, 48, 280, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(catLabel, 188, 73);

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(lm.zone.toUpperCase(), 976, 73);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 54px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    const lines = wrapTextLines(ctx, lm.title, 924, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 48, 162 + idx * 64);
    });

    const barY = lines.length > 1 ? 276 : 244;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(48, barY, 928, 20, 10);
    ctx.fill();
    ctx.fillStyle = lm.accentColor;
    ctx.beginPath();
    ctx.roundRect(48, barY, 540, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(606, barY, 180, 20, 10);
    ctx.fill();

    const pills = lm.techStack.slice(0, 3);
    let px = 48;
    const py = 330;
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    for (const pill of pills) {
      const label = pill.length > 20 ? pill.split(' ')[0] : pill;
      const w = ctx.measureText(label).width + 38;
      if (px + w > 976) break;
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(px, py, w, 54, 10);
      ctx.fill();
      ctx.strokeStyle = lm.accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(px, py, w, 54, 10);
      ctx.stroke();
      ctx.fillStyle = '#F1F5F9';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(label, px + 19, py + 28);
      px += w + 16;
    }

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 424, 1024, 88);
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PARK ON BAY OR CLICK TO INSPECT  →', 512, 468);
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
      mergeColoredGeometries([
        { geo: new THREE.CylinderGeometry(0.11, 0.14, 1.9, 8), color: '#1E293B', x: -1.65, y: 0.95 },
        { geo: new THREE.CylinderGeometry(0.11, 0.14, 1.9, 8), color: '#1E293B', x: 1.65, y: 0.95 },
        { geo: buildBeveledBoxGeo(0.62, 0.2, 0.62, 0.04, 1), color: '#475569', x: -1.65, y: 0.1 },
        { geo: buildBeveledBoxGeo(0.62, 0.2, 0.62, 0.04, 1), color: '#475569', x: 1.65, y: 0.1 },
      ]),
    [],
  );

  const boardBackingGeo = useMemo(
    () =>
      mergeColoredGeometries([
        { geo: buildBeveledBoxGeo(4.92, 2.58, 0.2, 0.06, 2), color: '#1E293B', z: -0.1 },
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
            <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
              <CuboidCollider args={[1.9, 1.5, 0.35]} position={[0, 1.5, 0]} />
            </RigidBody>

            <mesh geometry={frameGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

            <group position={[0, 2.38, 0.05]} rotation={[-0.36, 0, 0]}>
              <mesh geometry={boardBackingGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow />
              {tex && (
                <mesh position={[0, 0, 0.015]}>
                  <planeGeometry args={[4.66, 2.33]} />
                  <meshStandardMaterial
                    map={tex}
                    emissive="#FFFFFF"
                    emissiveMap={tex}
                    emissiveIntensity={isNight ? 0.65 : 0.26}
                    roughness={0.55}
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
