import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SAMPLED_NETWORK, TERRAIN_SIZE, WATER_LEVEL } from './islandLayout';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
import { useWorldStore } from '../store/useWorldStore';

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

  varying vec2 vWorldXZ;

  float causticPattern(vec2 p, float t) {
    float w1 = sin(p.x * 1.45 + t * 1.65 + cos(p.y * 1.15 - t * 1.2));
    float w2 = cos(p.y * 1.55 - t * 1.45 + sin(p.x * 1.05 + t * 0.95));
    return smoothstep(0.58, 0.96, (w1 + w2) * 0.5);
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

    // Zero out fragments sitting beneath dry land slopes
    if (shoreEncoded < 0.492) {
      discard;
    }

    float shoreHeightDiff = max(0.0, (shoreEncoded - 0.5) * 0.72);

    // Rich depth-based stylized gradient: shallow turquoise -> deep teal ocean
    float depthMix = smoothstep(0.02, 0.72, depth);
    vec3 baseColor = mix(uShallowColor, uDeepColor, depthMix);

    // Soft scrolling caustics + sunlight shimmer
    vec2 scrollP = vWorldXZ * 0.34 + vec2(-uTime * (0.28 + flow * 0.55), uTime * 0.16);
    float caustic = causticPattern(scrollP, uTime);
    baseColor = mix(baseColor, uFoamColor, caustic * (0.22 - depthMix * 0.12));

    // Animated shoreline foam hugging island beaches, riverbanks & inner lagoons
    float shoreWobble =
      sin(vWorldXZ.x * 0.72 + uTime * 2.1) * 0.018 +
      cos(vWorldXZ.y * 0.78 - uTime * 1.7) * 0.018;
    float dFoam = shoreHeightDiff + shoreWobble;

    float outerLip = smoothstep(0.085, 0.0, dFoam);
    float rippleWave = sin(dFoam * 42.0 - uTime * 3.1) * 0.5 + 0.5;
    float secondaryBand = smoothstep(0.24, 0.05, dFoam) * smoothstep(0.62, 0.92, rippleWave);
    float foam = clamp(outerLip * 0.88 + secondaryBand * 0.52, 0.0, 1.0);

    vec3 finalColor = mix(baseColor, uFoamColor, foam);

    // Translucent shallows so riverbed sand & submerged wheels stay clearly visible
    float edgeFade = smoothstep(0.492, 0.515, shoreEncoded);
    float alpha = mix(0.54, 0.88, depthMix);
    alpha = mix(alpha, 0.92, foam);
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
      uShallowColor: { value: new THREE.Color('#56D4E0') },
      uDeepColor: { value: new THREE.Color('#165A8A') },
      uFoamColor: { value: new THREE.Color('#F8FDFF') },
    }),
    [depthTexture],
  );

  const { boatGeo, leafGeo, leafSeeds } = useMemo(() => {
    const btBoxes: VoxelBox[] = [
      { x: 0, y: 0.18, z: 0, w: 1.5, h: 0.42, d: 3.1, color: '#A55E3A' },
      { x: 0, y: 0.46, z: 0, w: 1.15, h: 0.22, d: 2.3, color: '#F8FAFC' },
      { x: 0, y: 1.18, z: 0.1, w: 0.14, h: 1.45, d: 0.14, color: '#78350F' },
      { x: 0.4, y: 1.38, z: 0.1, w: 0.78, h: 0.68, d: 0.1, color: '#E10600' },
    ];
    const lfGeo = new THREE.BoxGeometry(0.32, 0.05, 0.2);

    const palette = ['#F29F74', '#E87A64', '#F2C15A', '#7BB652'];
    const seeds = Array.from({ length: 34 }, (_, i) => ({
      tOffset: i / 34,
      lateral: ((i * 73) % 10 - 5) * 0.55,
      speed: 0.016 + (i % 5) * 0.003,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 4) * 0.2),
      color: palette[i % palette.length],
    }));

    return {
      boatGeo: buildVoxelGeometry(btBoxes),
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
    leafGeo.computeBoundingBox();
    leafGeo.computeBoundingSphere();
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

    if (timeOfDay === 'night') {
      _targetShallow.set('#226888');
      _targetDeep.set('#0B213B');
      _targetFoam.set('#BAE6FD');
    } else if (timeOfDay === 'sunset') {
      _targetShallow.set('#4EB0C2');
      _targetDeep.set('#1E4A78');
      _targetFoam.set('#FFE9D6');
    } else {
      _targetShallow.set('#56D4E0');
      _targetDeep.set('#165A8A');
      _targetFoam.set('#FFFFFF');
    }
    const alpha = 1 - Math.exp(-3.5 * dt);
    uniforms.uShallowColor.value.lerp(_targetShallow, alpha);
    uniforms.uDeepColor.value.lerp(_targetDeep, alpha);
    uniforms.uFoamColor.value.lerp(_targetFoam, alpha);

    // Bobbing river boat gliding around central explorer lagoon [46, -12]
    if (riverBoatRef.current) {
      riverBoatRef.current.position.y = WATER_LEVEL + 0.04 + Math.sin(t * 2.1) * 0.06;
      riverBoatRef.current.rotation.z = Math.sin(t * 1.7) * 0.06;
      riverBoatRef.current.rotation.x = Math.cos(t * 1.4) * 0.04;
      riverBoatRef.current.position.x = 46 + Math.sin(t * 0.25) * 4.4;
      riverBoatRef.current.position.z = -12 + Math.cos(t * 0.22) * 3.2;
      riverBoatRef.current.rotation.y = Math.sin(t * 0.25) * 0.45 + 0.3;
    }

    // Waterfall foam cascade at East Cliff waterfall outfall [106, 6]
    if (foamGroupRef.current) {
      foamGroupRef.current.children.forEach((c, idx) => {
        const phase = (t * 0.85 + idx * 0.25) % 1;
        c.position.y = -0.25 - phase * 1.95;
        c.scale.setScalar(1.12 - phase * 0.45);
      });
    }

    // Drifting ambient voxel leaves/petals along river current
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
          WATER_LEVEL + 0.035 + Math.sin(t * 2.4 + i) * 0.015,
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
        <planeGeometry args={[1200, 1200]} />
        <shaderMaterial
          vertexShader={WATER_VERTEX_SHADER}
          fragmentShader={WATER_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Waterfall Foam Drops at East Coast Exit [106.5, 6.5] */}
      <group ref={foamGroupRef} position={[106.5, WATER_LEVEL + 0.1, 6.5]}>
        {[-1.8, -0.6, 0.6, 1.8].map((zOff, idx) => (
          <mesh key={idx} position={[0, -0.6, zOff]}>
            <boxGeometry args={[0.95, 0.95, 0.95]} />
            <meshStandardMaterial color="#ECFEFF" roughness={0.45} />
          </mesh>
        ))}
      </group>

      {/* Bobbing River Boat */}
      <group ref={riverBoatRef} position={[46, WATER_LEVEL + 0.05, -12]} rotation={[0, 0.25, 0]}>
        <mesh geometry={boatGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
      </group>

      {/* Drifting Floating Leaves along River Current */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, MATTE_VOXEL_MATERIAL, leafSeeds.length]}
        frustumCulled={false}
      />
    </group>
  );
}
