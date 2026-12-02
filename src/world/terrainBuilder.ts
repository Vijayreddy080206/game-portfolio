import * as THREE from 'three';
import {
  TERRAIN_SEGMENTS,
  TERRAIN_SIZE,
  WATER_LEVEL,
  distanceToRiver,
  distanceToRoad,
  distanceToTrail,
  getTerrainHeight,
  isFlatPavedArea,
  signedCoastDistance,
  signedDistanceToWater,
} from './islandLayout';

export interface TerrainMeshBundle {
  geometry: THREE.BufferGeometry;
  trimeshPositions: Float32Array;
  trimeshIndices: Uint32Array;
  depthTexture: THREE.DataTexture;
}

// Painterly warm stylized clay/meadow palette (Bruno-craft terrain gradient)
const _cMeadowA = new THREE.Color('#7CB342');
const _cMeadowB = new THREE.Color('#9CCC65');
const _cCircuitInfield = new THREE.Color('#6FA848');
const _cPulivendula = new THREE.Color('#E29D6B');
const _cAravalli = new THREE.Color('#C98252');
const _cNiitLawn = new THREE.Color('#68B04A');
const _cSandDry = new THREE.Color('#E8B97E');
const _cSandWet = new THREE.Color('#B59164');
const _cTrail = new THREE.Color('#D99B62');
const _cCliff = new THREE.Color('#8D6E63');
const _cDeepBed = new THREE.Color('#3B6D7E');
const _cWork = new THREE.Color();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pseudoNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.075 + z * 0.058) * 0.45 +
    Math.cos(x * 0.038 - z * 0.086) * 0.35 +
    Math.sin((x + z) * 0.14) * 0.2
  );
}

/**
 * Generates the single-source-of-truth displaced 260x260 terrain mesh, matching
 * Rapier TrimeshCollider buffers, and a 512x512 GPU depth/shoreline DataTexture.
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

    // Painterly biome vertex color blending (smooth clay & meadow gradient)
    const n = pseudoNoise(x, z);
    _cWork.copy(_cMeadowA).lerp(_cMeadowB, smoothstep(-0.6, 0.6, n));

    // Left-half F1 Circuit infield richer lawn tone
    if (x < 6) {
      const leftT = smoothstep(6, -18, x);
      _cWork.lerp(_cCircuitInfield, leftT * 0.55);
    }

    // North Aravalli warm sandstone blend + cliff crest tint on raised foothills
    const northBlend = smoothstep(-52, -96, z);
    if (northBlend > 0) {
      _cWork.lerp(_cAravalli, northBlend * 0.78);
    }
    if (y > 0.28) {
      _cWork.lerp(_cCliff, smoothstep(0.28, 0.95, y) * 0.42);
    }

    // NIIT University green manicured quad [12..58, -94..-62]
    if (x > 12 && x < 58 && z < -62 && z > -94) {
      const lx = smoothstep(12, 18, x) * (1 - smoothstep(52, 58, x));
      const lz = (1 - smoothstep(-68, -62, z)) * smoothstep(-94, -88, z);
      _cWork.lerp(_cNiitLawn, lx * lz * 0.92);
    }

    // South Pulivendula warm terracotta earth courtyard
    const southBlend = smoothstep(54, 94, z);
    if (southBlend > 0) {
      _cWork.lerp(_cPulivendula, southBlend * 0.84);
    }

    // Branching ochre park trails (dry land only)
    const trailD = distanceToTrail(x, z);
    if (trailD < 0.8 && y > -0.05 && distanceToRoad(x, z) > 0.25) {
      const trailBlend = 1 - smoothstep(-0.35, 0.8, trailD);
      _cWork.lerp(_cTrail, trailBlend * 0.82);
    }

    // Warm sandy beach & shallow river shoreline transition
    const waterDist = signedDistanceToWater(x, z);
    const coastDist = signedCoastDistance(x, z);
    const nearBank =
      (!isFlatPavedArea(x, z) && waterDist < 6.4) ||
      (coastDist > -5.8 && coastDist < 5.2);

    if (nearBank || y < -0.03) {
      const sandMask = smoothstep(0.08, -0.14, y);
      _cWork.lerp(_cSandDry, Math.max(sandMask, coastDist > -4.8 ? 0.86 : 0) * 0.92);
    }

    // Wet sand & translucent waterbed depth gradient
    if (y < WATER_LEVEL + 0.04) {
      const wetT = smoothstep(WATER_LEVEL + 0.04, WATER_LEVEL - 0.36, y);
      _cWork.lerp(_cSandWet, wetT);
      if (y < -0.78) {
        const deepT = smoothstep(-0.78, -1.85, y);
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
      const rByte = Math.round(Math.min(1, waterDepth / 1.75) * 255);
      const signedShore = THREE.MathUtils.clamp((WATER_LEVEL - h) / 0.7 + 0.5, 0, 1);
      const gByte = Math.round(signedShore * 255);
      const rivD = distanceToRiver(x, z);
      const flowMask = Math.max(0.25, 1 - smoothstep(2.0, 9.5, rivD));
      const bByte = Math.round(flowMask * 255);

      const idx = (row * texSize + col) * 4;
      data[idx] = rByte;
      data[idx + 1] = gByte;
      data[idx + 2] = bByte;
      data[idx + 3] = 255;
    }
  }

  const depthTexture = new THREE.DataTexture(data, texSize, texSize, THREE.RGBAFormat);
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
