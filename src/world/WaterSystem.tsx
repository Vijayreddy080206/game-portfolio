import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SAMPLED_NETWORK, TERRAIN_SIZE, WATER_LEVEL } from './islandLayout';
import {
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../engine/voxelBuilder';
import { useWorldStore } from '../store/useWorldStore';
import { liveTelemetry } from '../store/liveTelemetry';

interface WaterSystemProps {
  depthTexture: THREE.DataTexture;
}

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vWorldXZ;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldXZ = worldPos.xz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uTerrainSize;
  uniform float uTerrainHalf;
  uniform sampler2D uDepthTex;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uFoamColor;
  uniform float uLightning;

  varying vec2 vWorldXZ;

  float causticPattern(vec2 p, float t) {
    float w1 = sin(p.x * 1.45 + t * 1.65 + cos(p.y * 1.15 - t * 1.2));
    float w2 = cos(p.y * 1.55 - t * 1.45 + sin(p.x * 1.05 + t * 0.95));
    return smoothstep(0.56, 0.95, (w1 + w2) * 0.5);
  }

  void main() {
    vec2 uv = (vWorldXZ + uTerrainHalf) / uTerrainSize;
    float inBounds =
      step(0.002, uv.x) * step(uv.x, 0.998) *
      step(0.002, uv.y) * step(uv.y, 0.998);

    vec4 tex = texture2D(uDepthTex, clamp(uv, 0.002, 0.998));
    float depth = mix(1.0, tex.r, inBounds);
    float shoreEncoded = mix(1.0, tex.g, inBounds);
    float flow = mix(0.15, tex.b, inBounds);

    if (shoreEncoded < 0.492) {
      discard;
    }

    float shoreHeightDiff = max(0.0, (shoreEncoded - 0.5) * 0.7);

    // Rich depth-based stylized turquoise -> azure -> teal ocean gradient
    float depthMix = smoothstep(0.02, 0.72, depth);
    vec3 baseColor = mix(uShallowColor, uDeepColor, depthMix);

    // Scrolling caustics + sunlight/lightning glint
    vec2 scrollP = vWorldXZ * 0.34 + vec2(-uTime * (0.28 + flow * 0.55), uTime * 0.16);
    float caustic = causticPattern(scrollP, uTime);
    baseColor = mix(baseColor, uFoamColor, caustic * (0.24 - depthMix * 0.12));
    baseColor += vec3(0.35, 0.45, 0.6) * uLightning * 0.45;

    // Animated white shoreline foam hugging beaches, riverbanks & inner lagoons
    float shoreWobble =
      sin(vWorldXZ.x * 0.72 + uTime * 2.1) * 0.018 +
      cos(vWorldXZ.y * 0.78 - uTime * 1.7) * 0.018;
    float dFoam = shoreHeightDiff + shoreWobble;

    float outerLip = smoothstep(0.088, 0.0, dFoam);
    float rippleWave = sin(dFoam * 42.0 - uTime * 3.1) * 0.5 + 0.5;
    float secondaryBand = smoothstep(0.24, 0.05, dFoam) * smoothstep(0.6, 0.92, rippleWave);
    float foam = clamp(outerLip * 0.9 + secondaryBand * 0.54, 0.0, 1.0);

    vec3 finalColor = mix(baseColor, uFoamColor, foam);

    // Translucent shallows so sandy beds and wading tires remain crystal-clear
    float edgeFade = smoothstep(0.492, 0.515, shoreEncoded);
    float alpha = mix(0.52, 0.88, depthMix);
    alpha = mix(alpha, 0.94, foam);
    alpha *= edgeFade;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const _leafDummy = new THREE.Object3D();
const _leafColor = new THREE.Color();

export function WaterSystem({ depthTexture }: WaterSystemProps) {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const riverBoatRef = useRef<THREE.Group>(null);
  const foamGroupRef = useRef<THREE.Group>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTerrainSize: { value: TERRAIN_SIZE },
      uTerrainHalf: { value: TERRAIN_SIZE * 0.5 },
      uDepthTex: { value: depthTexture },
      uShallowColor: { value: new THREE.Color('#42E8F5') },
      uDeepColor: { value: new THREE.Color('#0E5E8A') },
      uFoamColor: { value: new THREE.Color('#F8FDFF') },
      uLightning: { value: 0 },
    }),
    [depthTexture],
  );

  const { boatGeo, leafGeo, leafSeeds } = useMemo(() => {
    const btParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(0.68, 0.48, 0.45, 8), color: '#A55E3A', y: 0.2, sx: 1.1, sz: 2.35 },
      { geo: new THREE.CylinderGeometry(0.55, 0.52, 0.16, 8), color: '#F8FAFC', y: 0.46, sx: 1.0, sz: 1.9 },
      { geo: new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6), color: '#78350F', y: 1.18, z: 0.08 },
      { geo: new THREE.ConeGeometry(0.58, 1.15, 4), color: '#E10600', x: 0.14, y: 1.28, z: 0.08, rx: 0, ry: 0.35, sx: 0.16, sz: 1.0 },
    ];
    const lfGeo = new THREE.CircleGeometry(0.18, 5);
    lfGeo.rotateX(-Math.PI / 2);
    lfGeo.computeBoundingBox();
    lfGeo.computeBoundingSphere();

    const palette = ['#FF7A59', '#E35D94', '#F2C15A', '#7BB652'];
    const seeds = Array.from({ length: 38 }, (_, i) => ({
      tOffset: i / 38,
      lateral: (((i * 73) % 10) - 5) * 0.55,
      speed: 0.016 + (i % 5) * 0.003,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 4) * 0.2),
      color: palette[i % palette.length],
    }));

    return {
      boatGeo: mergeColoredGeometries(btParts),
      leafGeo: lfGeo,
      leafSeeds: seeds,
    };
  }, []);

  useEffect(() => {
    if (!leavesRef.current) return;
    leafSeeds.forEach((s, i) => {
      _leafColor.set(s.color);
      leavesRef.current!.setColorAt(i, _leafColor);
    });
    if (leavesRef.current.instanceColor) {
      leavesRef.current.instanceColor.needsUpdate = true;
    }
    return () => {
      boatGeo.dispose();
      leafGeo.dispose();
    };
  }, [boatGeo, leafGeo, leafSeeds]);

  const _targetShallow = useMemo(() => new THREE.Color(), []);
  const _targetDeep = useMemo(() => new THREE.Color(), []);
  const _targetFoam = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    uniforms.uLightning.value = liveTelemetry.lightningFlash;

    if (timeOfDay === 'night') {
      _targetShallow.set('#1F6180');
      _targetDeep.set('#07192E');
      _targetFoam.set('#BAE6FD');
    } else if (timeOfDay === 'sunset') {
      _targetShallow.set('#4EB0C2');
      _targetDeep.set('#1E4A78');
      _targetFoam.set('#FFE9D6');
    } else if (timeOfDay === 'dawn') {
      _targetShallow.set('#5FD7E6');
      _targetDeep.set('#1A5D8A');
      _targetFoam.set('#FFF4E8');
    } else {
      _targetShallow.set('#42E8F5');
      _targetDeep.set('#0E5E8A');
      _targetFoam.set('#FFFFFF');
    }

    const alpha = 1 - Math.exp(-3.5 * dt);
    uniforms.uShallowColor.value.lerp(_targetShallow, alpha);
    uniforms.uDeepColor.value.lerp(_targetDeep, alpha);
    uniforms.uFoamColor.value.lerp(_targetFoam, alpha);

    // Bobbing sculpted boat cruising Central River Lagoon [56, 14]
    if (riverBoatRef.current) {
      riverBoatRef.current.position.y = WATER_LEVEL + 0.04 + Math.sin(t * 2.1) * 0.06;
      riverBoatRef.current.rotation.z = Math.sin(t * 1.7) * 0.06;
      riverBoatRef.current.rotation.x = Math.cos(t * 1.4) * 0.04;
      riverBoatRef.current.position.x = 56 + Math.sin(t * 0.25) * 4.5;
      riverBoatRef.current.position.z = 14 + Math.cos(t * 0.22) * 3.4;
      riverBoatRef.current.rotation.y = Math.sin(t * 0.25) * 0.45 + 0.3;
    }

    // Waterfall low-poly foam orbs cascading at East Delta Exit [126.5, 34]
    if (foamGroupRef.current) {
      foamGroupRef.current.children.forEach((c, idx) => {
        const phase = (t * 0.85 + idx * 0.25) % 1;
        c.position.y = -0.25 - phase * 1.95;
        c.scale.setScalar(1.12 - phase * 0.45);
      });
    }

    // Drifting ambient flower petals/leaves along river current
    if (leavesRef.current) {
      const rPts = SAMPLED_NETWORK.riverPts;
      const len = rPts.length - 1;
      for (let i = 0; i < leafSeeds.length; i++) {
        const s = leafSeeds[i];
        const frac = (s.tOffset + t * s.speed) % 1;
        const fIdx = frac * len;
        const i0 = Math.floor(fIdx);
        const i1 = Math.min(len, i0 + 1);
        const sub = fIdx - i0;
        const rx = rPts[i0][0] + (rPts[i1][0] - rPts[i0][0]) * sub;
        const rz = rPts[i0][1] + (rPts[i1][1] - rPts[i0][1]) * sub;

        _leafDummy.position.set(
          rx + Math.sin(t + i) * 0.4,
          WATER_LEVEL + 0.036 + Math.sin(t * 2.4 + i) * 0.014,
          rz + s.lateral,
        );
        _leafDummy.rotation.set(0, t * s.spinSpeed, 0);
        _leafDummy.scale.setScalar(1);
        _leafDummy.updateMatrix();
        leavesRef.current.setMatrixAt(i, _leafDummy.matrix);
      }
      leavesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Translucent Stylized Depth-Graded Water Plane */}
      <mesh
        position={[0, WATER_LEVEL, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <planeGeometry args={[1400, 1400]} />
        <shaderMaterial
          vertexShader={WATER_VERTEX_SHADER}
          fragmentShader={WATER_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Waterfall Foam Cascade at East Delta Exit [126.5, 34] */}
      <group ref={foamGroupRef} position={[126.5, WATER_LEVEL + 0.1, 34]}>
        {[-1.8, -0.6, 0.6, 1.8].map((zOff, idx) => (
          <mesh key={idx} position={[0, -0.6, zOff]}>
            <icosahedronGeometry args={[0.56, 1]} />
            <meshStandardMaterial color="#ECFEFF" roughness={0.45} />
          </mesh>
        ))}
      </group>

      {/* Bobbing Low-Poly Wooden Sailboat at Central Lagoon */}
      <group ref={riverBoatRef} position={[56, WATER_LEVEL + 0.05, 14]} rotation={[0, 0.25, 0]}>
        <mesh geometry={boatGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow />
      </group>

      {/* Drifting Flower Petals along River Current */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, undefined, leafSeeds.length]}
        frustumCulled={false}
      >
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
