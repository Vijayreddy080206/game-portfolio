import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
import { BOWLING_CENTER, DOMINO_CENTER } from '../../data/journeyData';
import { STUNT_RAMPS } from '../islandLayout';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';
import { liveVehiclePose, shockwaveState } from '../../engine/inputState';

const HURDLE_POSITIONS: [number, number, number][] = [
  [68, 0, -24],
  [-76, 0, 54],
  [30, 0, -48],
];

const STATIC_USER_DATA = { isStaticObstacle: true };

const DOMINO_COLORS = [
  '#E10600',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
];

function createBowlingSignTexture(knocked: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = knocked >= 8 ? '#FACC15' : '#FB7185';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NH-44 LOW-POLY BOWLING', 256, 48);
    ctx.fillStyle = knocked >= 8 ? '#FDE047' : '#FCA5A5';
    ctx.font = 'bold 40px "JetBrains Mono", monospace';
    ctx.fillText(
      knocked >= 10 ? 'STRIKE! 10 / 10' : `PINS DOWN: ${knocked} / 10`,
      256,
      98,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function PlaygroundToys() {
  const resetNonce = useWorldStore((s) => s.resetNonce);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);
  const unlockAchievement = useWorldStore((s) => s.unlockAchievement);

  const pinRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const dominoRefs = useRef<Map<number, RapierRigidBody>>(new Map());
  const plankRefs = useRef<Map<string, RapierRigidBody>>(new Map());
  const turbineBladesRef = useRef<THREE.Group>(null);
  const lastShockNonceRef = useRef(shockwaveState.nonce);

  const [pinsDown, setPinsDown] = useState(0);
  const strikeAnnouncedRef = useRef(false);
  const dominoAnnouncedRef = useRef(false);
  const pinCheckTimerRef = useRef(0);
  const resetPadCooldownRef = useRef(0);
  const dominoPadCooldownRef = useRef(0);

  const [bx, bz] = BOWLING_CENTER; // [76, 62]
  const [dx, dz] = DOMINO_CENTER; // [76, 74]

  // 10 classic triangle bowling pins
  const pinPositions = useMemo<[number, number, number][]>(() => {
    const pins: [number, number, number][] = [];
    const baseX = bx + 3.2;
    const rows = 4;
    const spacingZ = 0.85;
    const spacingX = 0.82;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= r; c++) {
        pins.push([
          baseX + r * spacingX,
          0.58,
          bz + (c - r * 0.5) * spacingZ,
        ]);
      }
    }
    return pins;
  }, [bx, bz]);

  // 18 colorful beveled dominoes arranged along a sweeping S-curve
  const dominoDefs = useMemo(() => {
    const list: {
      idx: number;
      pos: [number, number, number];
      rotY: number;
      color: string;
    }[] = [];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const px = dx - 8.5 + t * 17.0;
      const pz = dz + Math.sin(t * Math.PI * 1.5) * 2.8;
      const nextT = Math.min(1, (i + 1) / (count - 1));
      const nx = dx - 8.5 + nextT * 17.0;
      const nz = dz + Math.sin(nextT * Math.PI * 1.5) * 2.8;
      const angle = i < count - 1 ? Math.atan2(nx - px, nz - pz) : list[i - 1].rotY;
      list.push({
        idx: i,
        pos: [px, 0.96, pz],
        rotY: angle,
        color: DOMINO_COLORS[i % DOMINO_COLORS.length],
      });
    }
    return list;
  }, [dx, dz]);

  const hurdlePlanks = useMemo(() => {
    const list: { id: string; pos: [number, number, number] }[] = [];
    HURDLE_POSITIONS.forEach(([hx, , hz], hIdx) => {
      [0.45, 0.95, 1.45].forEach((py, pIdx) => {
        list.push({ id: `${hIdx}-${pIdx}`, pos: [hx, py, hz] });
      });
    });
    return list;
  }, []);

  const { rampGeo, alleyGeo, pinGeo, postGeo, plankGeo, turbineGeo, bladesGeo } =
    useMemo(() => {
      // Smooth continuous wedge launch ramp profile via ExtrudeGeometry (zero stairsteps!)
      const rampShape = new THREE.Shape();
      rampShape.moveTo(-2.6, 0);
      rampShape.lineTo(2.4, 0);
      rampShape.lineTo(2.4, 1.25);
      rampShape.quadraticCurveTo(0.2, 0.45, -2.6, 0.04);
      rampShape.closePath();
      const rawWedge = new THREE.ExtrudeGeometry(rampShape, {
        depth: 3.6,
        bevelEnabled: false,
        curveSegments: 8,
      });
      rawWedge.center();
      rawWedge.rotateY(Math.PI / 2); // +Z backward -> -Z forward launch!

      const rParts: ColoredGeometryPart[] = [
        { geo: rawWedge, color: '#EA580C', y: 0.62 },
        { geo: buildBeveledBoxGeo(0.24, 0.36, 4.8, 0.05, 1), color: '#F8FAFC', x: -1.89, y: 0.48, z: 0.1 },
        { geo: buildBeveledBoxGeo(0.24, 0.36, 4.8, 0.05, 1), color: '#F8FAFC', x: 1.89, y: 0.48, z: 0.1 },
        { geo: buildBeveledBoxGeo(1.4, 0.06, 0.55, 0.02, 1), color: '#FEF08A', y: 1.26, z: -2.0 },
      ];

      const aParts: ColoredGeometryPart[] = [
        { geo: buildBeveledBoxGeo(14.2, 0.04, 5.0, 0.02, 1), color: '#D9A066', y: 0.02 },
        { geo: buildBeveledBoxGeo(13.6, 0.015, 0.16, 0.01, 1), color: '#B87D44', x: -0.1, y: 0.045, z: -1.6 },
        { geo: buildBeveledBoxGeo(13.6, 0.015, 0.16, 0.01, 1), color: '#B87D44', x: -0.1, y: 0.045, z: 0 },
        { geo: buildBeveledBoxGeo(13.6, 0.015, 0.16, 0.01, 1), color: '#B87D44', x: -0.1, y: 0.045, z: 1.6 },
        { geo: buildBeveledBoxGeo(14.1, 0.56, 0.4, 0.05, 1), color: '#1E1B4B', x: -0.05, y: 0.28, z: -2.7 },
        { geo: buildBeveledBoxGeo(14.1, 0.56, 0.4, 0.05, 1), color: '#1E1B4B', x: -0.05, y: 0.28, z: 2.7 },
        { geo: buildBeveledBoxGeo(0.48, 0.76, 5.8, 0.06, 1), color: '#EF4444', x: 7.28, y: 0.38 },
        { geo: new THREE.CylinderGeometry(0.16, 0.18, 3.5, 8), color: '#1E293B', x: 1.0, y: 1.75, z: -3.6 },
        { geo: new THREE.CylinderGeometry(0.16, 0.18, 3.5, 8), color: '#1E293B', x: 5.4, y: 1.75, z: -3.6 },
        { geo: buildBeveledBoxGeo(5.2, 1.45, 0.46, 0.06, 1), color: '#1E1B4B', x: 3.2, y: 3.1, z: -3.6 },
      ];

      // Sculpted cylindrical bowling bottle pin
      const pParts: ColoredGeometryPart[] = [
        { geo: new THREE.CylinderGeometry(0.2, 0.16, 0.46, 12), color: '#F8FAFC', y: -0.22 },
        { geo: new THREE.CylinderGeometry(0.11, 0.17, 0.2, 12), color: '#DC2626', y: 0.1 },
        { geo: new THREE.CylinderGeometry(0.1, 0.11, 0.18, 12), color: '#F8FAFC', y: 0.28 },
        { geo: new THREE.IcosahedronGeometry(0.14, 1), color: '#F8FAFC', y: 0.43 },
      ];

      const psGeo = mergeColoredGeometries([
        { geo: new THREE.CylinderGeometry(0.16, 0.2, 1.7, 8), color: '#78350F', x: -2.3, y: 0.85 },
        { geo: new THREE.CylinderGeometry(0.16, 0.2, 1.7, 8), color: '#78350F', x: 2.3, y: 0.85 },
      ]);

      const plGeo = mergeColoredGeometries([
        { geo: buildBeveledBoxGeo(1.4, 0.28, 0.24, 0.04, 1), color: '#F97316', x: -1.4 },
        { geo: buildBeveledBoxGeo(1.4, 0.28, 0.24, 0.04, 1), color: '#F8FAFC', x: 0 },
        { geo: buildBeveledBoxGeo(1.4, 0.28, 0.24, 0.04, 1), color: '#F97316', x: 1.4 },
      ]);

      // Sculpted tapered Wind Turbine Tower (cylindrical mast + aerodynamic nacelle)
      const tbGeo = mergeColoredGeometries([
        { geo: new THREE.CylinderGeometry(0.85, 1.15, 0.9, 10), color: '#94A3B8', y: 0.45 },
        { geo: new THREE.CylinderGeometry(0.26, 0.45, 8.2, 10), color: '#F8FAFC', y: 4.5 },
        { geo: buildBeveledBoxGeo(0.95, 0.85, 1.65, 0.14, 2), color: '#E2E8F0', y: 8.6, z: 0.25 },
      ]);

      const blParts: ColoredGeometryPart[] = [
        { geo: new THREE.ConeGeometry(0.32, 0.65, 10), color: '#E10600', z: 0.15, rx: Math.PI / 2 },
        { geo: new THREE.ConeGeometry(0.24, 3.85, 4), color: '#F8FAFC', y: 2.0, z: 0.1, sz: 0.35 },
        { geo: new THREE.ConeGeometry(0.24, 3.85, 4), color: '#F8FAFC', x: -1.73, y: -1.0, z: 0.1, rz: (Math.PI * 2) / 3, sz: 0.35 },
        { geo: new THREE.ConeGeometry(0.24, 3.85, 4), color: '#F8FAFC', x: 1.73, y: -1.0, z: 0.1, rz: (-Math.PI * 2) / 3, sz: 0.35 },
      ];

      return {
        rampGeo: mergeColoredGeometries(rParts),
        alleyGeo: mergeColoredGeometries(aParts),
        pinGeo: mergeColoredGeometries(pParts),
        postGeo: psGeo,
        plankGeo: plGeo,
        turbineGeo: tbGeo,
        bladesGeo: mergeColoredGeometries(blParts),
      };
    }, []);

  const bowlingSignTex = useMemo(
    () => createBowlingSignTexture(pinsDown),
    [pinsDown],
  );

  useEffect(() => {
    return () => {
      rampGeo.dispose();
      alleyGeo.dispose();
      pinGeo.dispose();
      postGeo.dispose();
      plankGeo.dispose();
      turbineGeo.dispose();
      bladesGeo.dispose();
    };
  }, [rampGeo, alleyGeo, pinGeo, postGeo, plankGeo, turbineGeo, bladesGeo]);

  useEffect(() => {
    return () => {
      bowlingSignTex.dispose();
    };
  }, [bowlingSignTex]);

  const resetPins = () => {
    pinPositions.forEach((pos, idx) => {
      const rb = pinRefs.current.get(idx);
      if (rb) {
        rb.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    setPinsDown(0);
    strikeAnnouncedRef.current = false;
  };

  const resetDominoes = () => {
    const q = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 1, 0);
    dominoDefs.forEach((d) => {
      const rb = dominoRefs.current.get(d.idx);
      if (rb) {
        q.setFromAxisAngle(axis, d.rotY);
        rb.setTranslation({ x: d.pos[0], y: d.pos[1], z: d.pos[2] }, true);
        rb.setRotation(q, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
    dominoAnnouncedRef.current = false;
  };

  useEffect(() => {
    if (resetNonce === 0) return;
    resetPins();
    resetDominoes();
    hurdlePlanks.forEach((pl) => {
      const rb = plankRefs.current.get(pl.id);
      if (rb) {
        rb.setTranslation({ x: pl.pos[0], y: pl.pos[1], z: pl.pos[2] }, true);
        rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    });
  }, [resetNonce]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (resetPadCooldownRef.current > 0) resetPadCooldownRef.current -= dt;
    if (dominoPadCooldownRef.current > 0) dominoPadCooldownRef.current -= dt;

    if (turbineBladesRef.current) {
      turbineBladesRef.current.rotation.z -= dt * 1.45;
    }

    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      const sx = shockwaveState.x;
      const sz = shockwaveState.z;
      const push = (rb: RapierRigidBody, force: number) => {
        const t = rb.translation();
        const dx2 = t.x - sx;
        const dz2 = t.z - sz;
        const d = Math.hypot(dx2, dz2);
        if (d < 9.0 && d > 0.05) {
          const f = (1 - d / 9.0) * force;
          rb.applyImpulse(
            { x: (dx2 / d) * f, y: f * 0.45, z: (dz2 / d) * f },
            true,
          );
        }
      };
      pinRefs.current.forEach((rb) => push(rb, 3.8));
      dominoRefs.current.forEach((rb) => push(rb, 3.6));
      plankRefs.current.forEach((rb) => push(rb, 4.4));
    }

    pinCheckTimerRef.current += dt;
    if (pinCheckTimerRef.current >= 0.25) {
      pinCheckTimerRef.current = 0;
      let knocked = 0;
      pinRefs.current.forEach((rb) => {
        const rot = rb.rotation();
        const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
        const pos = rb.translation();
        if (upY < 0.72 || pos.y < 0.35) knocked++;
      });
      if (knocked !== pinsDown) {
        setPinsDown(knocked);
        if (knocked >= 8 && !strikeAnnouncedRef.current) {
          strikeAnnouncedRef.current = true;
          soundEngine.playScoreChime();
          unlockAchievement('strike-master');
          triggerGpRadio(
            knocked >= 10
              ? 'GP: STRIKE! All 10 bowling pins scattered! (Strike Master unlocked)'
              : `GP: Big spare! ${knocked}/10 pins knocked down! (Strike Master unlocked)`,
          );
        }
      }

      if (!dominoAnnouncedRef.current) {
        let fallenDominoes = 0;
        dominoRefs.current.forEach((rb) => {
          const rot = rb.rotation();
          const upY = 1 - 2 * (rot.x * rot.x + rot.z * rot.z);
          if (upY < 0.65) fallenDominoes++;
        });
        if (fallenDominoes >= 12) {
          dominoAnnouncedRef.current = true;
          soundEngine.playScoreChime();
          unlockAchievement('domino-architect');
          triggerGpRadio('GP: Domino chain complete! 18-tile cascade cleared! (Domino Architect unlocked)');
        }
      }
    }

    const distReset = Math.hypot(
      liveVehiclePose.x - (bx - 8.2),
      liveVehiclePose.z - bz,
    );
    if (distReset < 2.2 && resetPadCooldownRef.current <= 0 && pinsDown > 0) {
      resetPadCooldownRef.current = 2.0;
      resetPins();
      soundEngine.playUiChime();
      triggerGpRadio('GP: Bowling pins racked fresh for another roll!');
    }

    const distDominoReset = Math.hypot(
      liveVehiclePose.x - (dx - 11.2),
      liveVehiclePose.z - dz,
    );
    if (distDominoReset < 2.2 && dominoPadCooldownRef.current <= 0) {
      dominoPadCooldownRef.current = 2.5;
      resetDominoes();
      soundEngine.playUiChime();
      triggerGpRadio('GP: All 18 colorful dominoes stood back up cleanly!');
    }
  });

  return (
    <group>
      {/* Wind Turbine Spire at NE Headland [104, 0, -64] */}
      <group position={[104, 0, -64]} rotation={[0, -0.55, 0]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CylinderCollider args={[4.4, 0.72]} position={[0, 4.4, 0]} />
        </RigidBody>
        <mesh geometry={turbineGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <group ref={turbineBladesRef} position={[0, 8.6, 1.15]}>
          <mesh geometry={bladesGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow />
        </group>
      </group>

      {/* Smooth Curved Stunt Launch Ramps */}
      {STUNT_RAMPS.map((ramp) => (
        <group key={ramp.id} position={[ramp.x, 0, ramp.z]} rotation={[0, ramp.rotY, 0]}>
          <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
            <CuboidCollider
              args={[1.82, 0.25, 2.7]}
              position={[0, 0.42, 0]}
              rotation={[-0.24, 0, 0]}
            />
          </RigidBody>
          <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
            <CuboidCollider args={[0.15, 0.35, 2.4]} position={[-1.92, 0.45, 0.1]} />
            <CuboidCollider args={[0.15, 0.35, 2.4]} position={[1.92, 0.45, 0.1]} />
          </RigidBody>
          <mesh geometry={rampGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </group>
      ))}

      {/* NH-44 Bowling Alley at [76, 62] */}
      <group position={[bx, 0, bz]}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
          <CuboidCollider args={[7.0, 0.3, 0.22]} position={[-0.05, 0.3, -2.7]} />
          <CuboidCollider args={[7.0, 0.3, 0.22]} position={[-0.05, 0.3, 2.7]} />
          <CuboidCollider args={[0.25, 0.4, 2.9]} position={[7.28, 0.4, 0]} />
          <CuboidCollider args={[0.22, 1.8, 0.22]} position={[1.0, 1.8, -3.6]} />
          <CuboidCollider args={[0.22, 1.8, 0.22]} position={[5.4, 1.8, -3.6]} />
        </RigidBody>
        <mesh geometry={alleyGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh position={[3.2, 3.1, -3.33]}>
          <planeGeometry args={[4.95, 1.25]} />
          <meshStandardMaterial
            map={bowlingSignTex}
            emissive="#FFFFFF"
            emissiveMap={bowlingSignTex}
            emissiveIntensity={0.65}
          />
        </mesh>

        <group
          position={[-8.2, 0.036, 0]}
          onClick={(e) => {
            e.stopPropagation();
            resetPins();
            soundEngine.playUiChime();
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.2, 1.55, 24]} />
            <meshStandardMaterial color="#FB7185" emissive="#E11D48" emissiveIntensity={0.9} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
            <circleGeometry args={[1.18, 24]} />
            <meshStandardMaterial color="#FB7185" transparent opacity={0.22} />
          </mesh>
        </group>
      </group>

      {pinPositions.map((pos, idx) => (
        <RigidBody
          key={`pin-${idx}`}
          ref={(el) => {
            if (el) pinRefs.current.set(idx, el);
            else pinRefs.current.delete(idx);
          }}
          position={pos}
          colliders={false}
          restitution={0.45}
          friction={0.4}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if (
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle ||
              (other && other.isDynamic())
            ) {
              soundEngine.playPinStrike();
            }
          }}
        >
          <CylinderCollider args={[0.48, 0.19]} mass={0.28} />
          <mesh geometry={pinGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}

      {/* 18-Tile Curved Domino Chain at [76, 74] */}
      <group
        position={[dx - 11.2, 0.036, dz]}
        onClick={(e) => {
          e.stopPropagation();
          resetDominoes();
          soundEngine.playUiChime();
        }}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.2, 1.55, 24]} />
          <meshStandardMaterial color="#38BDF8" emissive="#0284C7" emissiveIntensity={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
          <circleGeometry args={[1.18, 24]} />
          <meshStandardMaterial color="#38BDF8" transparent opacity={0.22} />
        </mesh>
      </group>

      {dominoDefs.map((dom) => (
        <RigidBody
          key={`dom-${dom.idx}`}
          ref={(el) => {
            if (el) dominoRefs.current.set(dom.idx, el);
            else dominoRefs.current.delete(dom.idx);
          }}
          position={dom.pos}
          rotation={[0, dom.rotY, 0]}
          colliders={false}
          restitution={0.25}
          friction={0.45}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if (
              (other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle ||
              (other && other.isDynamic())
            ) {
              soundEngine.playVoxelPop(0.75);
            }
          }}
        >
          <CuboidCollider args={[0.42, 0.94, 0.15]} mass={0.35} />
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.84, 1.88, 0.3]} />
            <meshStandardMaterial color={dom.color} roughness={0.78} metalness={0.05} />
          </mesh>
        </RigidBody>
      ))}

      {/* 3 Breakable Hurdles */}
      {HURDLE_POSITIONS.map((pos, hIdx) => (
        <group key={`hurdle-posts-${hIdx}`} position={pos}>
          <RigidBody type="fixed" colliders={false} userData={STATIC_USER_DATA}>
            <CuboidCollider args={[0.2, 0.85, 0.2]} position={[-2.3, 0.85, 0]} />
            <CuboidCollider args={[0.2, 0.85, 0.2]} position={[2.3, 0.85, 0]} />
          </RigidBody>
          <mesh geometry={postGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </group>
      ))}
      {hurdlePlanks.map((pl) => (
        <RigidBody
          key={pl.id}
          ref={(el) => {
            if (el) plankRefs.current.set(pl.id, el);
            else plankRefs.current.delete(pl.id);
          }}
          position={pl.pos}
          colliders={false}
          restitution={0.3}
          friction={0.5}
          onCollisionEnter={(payload) => {
            const other = payload.other.rigidBody;
            if ((other?.userData as { isVehicle?: boolean } | undefined)?.isVehicle) {
              soundEngine.playVoxelPop(1.0);
            }
          }}
        >
          <CuboidCollider args={[2.1, 0.14, 0.12]} mass={0.32} />
          <mesh geometry={plankGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        </RigidBody>
      ))}
    </group>
  );
}
