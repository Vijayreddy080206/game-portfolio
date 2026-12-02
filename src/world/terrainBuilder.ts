import * as THREE from 'three';
import {
  WATER_LEVEL,
  distanceToRoad,
  distanceToRiver,
  distanceToTrail,
  getTerrainHeight,
  isFlatPavedArea,
  signedCoastDistance,
  signedDistanceToWater,
  TERRAIN_SEGMENTS,
  TERRAIN_SIZE,
} from './islandLayout';

export interface TerrainMeshBundle {
  geometry: THREE.BufferGeometry;
  trimeshPositions: Float32Array;
  trimeshIndices: Uint32Array;
  depthTexture: THREE.DataTexture;
}

const _cMeadowA = new THREE.Color('#84B655');
const _cMeadowB = new THREE.Color('#97C462');
const _cPulivendula = new THREE.Color('#E29D6B');
const _cAravalli = new THREE.Color('#C98252');
const _cNiitLawn = new THREE.Color('#75AD4C');
const _cSandDry = new THREE.Color('#E8CFA0');
const _cSandWet = new THREE.Color('#B5956B');
const _cTrail = new THREE.Color('#D8C094');
const _cDeepBed = new THREE.Color('#4A7C8C');
const _cWork = new THREE.Color();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pseudoNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.085 + z * 0.062) * 0.45 +
    Math.cos(x * 0.042 - z * 0.091) * 0.35 +
    Math.sin((x + z) * 0.16) * 0.2
  );
}

/**
 * Generates the single-source-of-truth displaced terrain mesh, matching Rapier
 * TrimeshCollider arrays, and a 512x512 GPU depth/shoreline DataTexture.
 */
export function buildTerrainMeshBundle(): TerrainMeshBundle {
  const geo = new THREE.PlaneGeometry(
    TERRAIN_SIZE,
    TERRAIN_SIZE,
    TERRAIN_SEGMENTS,
    TERRAIN_SEGMENTS,
  );
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    // Painterly biome vertex color blending
    const n = pseudoNoise(x, z);
    _cWork.copy(_cMeadowA).lerp(_cMeadowB, smoothstep(-0.6, 0.6, n));

    // North Aravalli warm sandstone blend
    const northBlend = smoothstep(-28, -68, z);
    if (northBlend > 0) {
      _cWork.lerp(_cAravalli, northBlend * 0.86);
    }

    // NIIT University green lawn quad override [-18..32, -76..-50]
    if (x > -21 && x < 33 && z < -48 && z > -78) {
      const lx = smoothstep(-21, -15, x) * (1 - smoothstep(27, 33, x));
      const lz = (1 - smoothstep(-54, -48, z)) * smoothstep(-78, -72, z);
      _cWork.lerp(_cNiitLawn, lx * lz * 0.92);
    }

    // South Pulivendula terracotta sandstone blend
    const southBlend = smoothstep(32, 68, z);
    if (southBlend > 0) {
      _cWork.lerp(_cPulivendula, southBlend * 0.88);
    }

    // Branching sandstone park trails (dry land only)
    const trailD = distanceToTrail(x, z);
    if (trailD < 0.7 && y > -0.05 && distanceToRoad(x, z) > 0.2) {
      const trailBlend = 1 - smoothstep(-0.35, 0.7, trailD);
      _cWork.lerp(_cTrail, trailBlend * 0.82);
    }

    // Sandy beach/riverbank transition hugging shorelines & shallow waterbeds
    const waterDist = signedDistanceToWater(x, z);
    const coastDist = signedCoastDistance(x, z);
    const nearBank =
      (!isFlatPavedArea(x, z) && waterDist < 6.4) ||
      (coastDist > -5.4 && coastDist < 5.0);

    if (nearBank || y < -0.03) {
      const sandMask = smoothstep(0.08, -0.14, y);
      _cWork.lerp(_cSandDry, Math.max(sandMask, coastDist > -4.6 ? 0.85 : 0) * 0.92);
    }

    // Wet sand & underwater channel depth tint
    if (y < WATER_LEVEL + 0.04) {
      const wetT = smoothstep(WATER_LEVEL + 0.04, WATER_LEVEL - 0.35, y);
      _cWork.lerp(_cSandWet, wetT);
      if (y < -0.78) {
        const deepT = smoothstep(-0.78, -1.75, y);
        _cWork.lerp(_cDeepBed, deepT);
      }
    }

    colors[i * 3] = _cWork.r;
    colors[i * 3 + 1] = _cWork.g;
    colors[i * 3 + 2] = _cWork.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const trimeshPositions = new Float32Array(posAttr.array as Float32Array);
  const indexAttr = geo.getIndex();
  const trimeshIndices = indexAttr
    ? new Uint32Array(indexAttr.array as ArrayLike<number>)
    : new Uint32Array();

  // Build 512x512 GPU depth & shoreline field texture for stylized translucent water shader
  const texSize = 512;
  const half = TERRAIN_SIZE * 0.5;
  const data = new Uint8Array(texSize * texSize * 4);

  for (let row = 0; row < texSize; row++) {
    const z = ((row + 0.5) / texSize) * TERRAIN_SIZE - half;
    for (let col = 0; col < texSize; col++) {
      const x = ((col + 0.5) / texSize) * TERRAIN_SIZE - half;
      const h = getTerrainHeight(x, z);
      const waterDepth = Math.max(0, WATER_LEVEL - h);
      // Encoded normalized water depth [0..1] over [0..1.7m]
      const rByte = Math.round(Math.min(1, waterDepth / 1.7) * 255);
      // Encoded signed shoreline height band: 0.5 means h == WATER_LEVEL
      const signedShore = THREE.MathUtils.clamp((WATER_LEVEL - h) / 0.72 + 0.5, 0, 1);
      const gByte = Math.round(signedShore * 255);
      // Flow mask: stronger along main river channel
      const rivD = distanceToRiver(x, z);
      const flowMask = Math.max(0.25, 1 - smoothstep(2.0, 9.0, rivD));
      const bByte = Math.round(flowMask * 255);

      const idx = (row * texSize + col) * 4;
      data[idx] = rByte;
      data[idx + 1] = gByte;
      data[idx + 2] = bByte;
      data[idx + 3] = 255;
    }
  }

  const depthTexture = new THREE.DataTexture(
    data,
    texSize,
    texSize,
    THREE.RGBAFormat,
  );
  depthTexture.flipY = false;
  depthTexture.minFilter = THREE.LinearFilter;
  depthTexture.magFilter = THREE.LinearFilter;
  depthTexture.wrapS = THREE.ClampToEdgeWrapping;
  depthTexture.wrapT = THREE.ClampToEdgeWrapping;
  depthTexture.needsUpdate = true;

  return {
    geometry: geo,
    trimeshPositions,
    trimeshIndices,
    depthTexture,
  };
}
