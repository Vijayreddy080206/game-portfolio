import * as THREE from 'three';
import {
  BRIDGES,
  PULL_OFF_BAYS,
  ROUNDABOUT_CENTER,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SAMPLED_NETWORK,
  distanceToRoad,
  isOnBridge,
} from './islandLayout';
import { buildVoxelGeometry, type VoxelBox } from '../engine/voxelBuilder';

/**
 * Builds a flat continuous quad ribbon along a 2D XZ polyline with clean tiling UVs.
 */
export function buildRibbonGeometry(
  pts: [number, number][],
  width: number,
  y: number,
  uvRepeatPerUnit = 0.08,
): THREE.BufferGeometry {
  const n = pts.length;
  const positions = new Float32Array(n * 2 * 3);
  const normals = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];

  const halfW = width * 0.5;
  let distAccum = 0;

  for (let i = 0; i < n; i++) {
    const [x, z] = pts[i];
    let tx = 0;
    let tz = 0;
    if (i === 0) {
      tx = pts[1][0] - x;
      tz = pts[1][1] - z;
    } else if (i === n - 1) {
      tx = x - pts[i - 1][0];
      tz = z - pts[i - 1][1];
    } else {
      tx = pts[i + 1][0] - pts[i - 1][0];
      tz = pts[i + 1][1] - pts[i - 1][1];
    }
    const len = Math.max(1e-5, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;

    // Right-hand perpendicular in XZ
    const nx = -tz;
    const nz = tx;

    if (i > 0) {
      distAccum += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    }

    const vIdx = i * 2;
    positions[vIdx * 3] = x - nx * halfW;
    positions[vIdx * 3 + 1] = y;
    positions[vIdx * 3 + 2] = z - nz * halfW;

    positions[(vIdx + 1) * 3] = x + nx * halfW;
    positions[(vIdx + 1) * 3 + 1] = y;
    positions[(vIdx + 1) * 3 + 2] = z + nz * halfW;

    normals[vIdx * 3 + 1] = 1;
    normals[(vIdx + 1) * 3 + 1] = 1;

    const vCoord = distAccum * uvRepeatPerUnit;
    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = vCoord;
    uvs[(vIdx + 1) * 2] = 1;
    uvs[(vIdx + 1) * 2 + 1] = vCoord;

    if (i < n - 1) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      // CCW winding when viewed from +Y looking down -> upward (+Y) face normal
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function isNearPullOffBayOrRoundabout(x: number, z: number): boolean {
  const rd = Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]);
  if (rd < ROUNDABOUT_OUTER_R + 1.2) return true;
  for (const b of PULL_OFF_BAYS) {
    if (
      Math.abs(x - b.x) < b.w * 0.55 + 1.2 &&
      Math.abs(z - b.z) < b.d * 0.55 + 1.2
    ) {
      return true;
    }
  }
  return false;
}

function isNearOtherSpine(x: number, z: number, ownId: string): boolean {
  for (const curve of SAMPLED_NETWORK.curves) {
    if (curve.id === ownId) continue;
    for (let i = 0; i < curve.pts.length; i++) {
      const d = Math.hypot(x - curve.pts[i][0], z - curve.pts[i][1]);
      if (d < curve.width * 0.5 + 0.65) return true;
    }
  }
  return false;
}

/**
 * Generates raised concrete road curbs & red/white apex kerbs along curved splines
 * and the central roundabout, automatically omitting junctions & pull-off mouths.
 */
export function buildCurbsAndKerbs(): {
  curbGeo: THREE.BufferGeometry;
  kerbGeo: THREE.BufferGeometry;
  dashes: { x: number; z: number; rotY: number }[];
} {
  const curbBoxes: VoxelBox[] = [];
  const kerbBoxes: VoxelBox[] = [];
  const dashes: { x: number; z: number; rotY: number }[] = [];

  for (const curve of SAMPLED_NETWORK.curves) {
    const pts = curve.pts;
    const halfW = curve.width * 0.5 + 0.16;

    // Sample center dashes along spine
    let dashAccum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const segLen = Math.hypot(x2 - x1, z2 - z1);
      const tx = (x2 - x1) / Math.max(1e-5, segLen);
      const tz = (z2 - z1) / Math.max(1e-5, segLen);
      const nx = -tz;
      const nz = tx;
      const angle = Math.atan2(tx, tz);

      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;

      // Skip dashes inside Roundabout, VIJAY [0,44], Speed Trap [0,22], Bridges, NIIT Plaza
      dashAccum += segLen;
      if (dashAccum >= 3.8) {
        dashAccum = 0;
        const rDist = Math.hypot(mx - ROUNDABOUT_CENTER[0], mz - ROUNDABOUT_CENTER[1]);
        const nearVijay = Math.abs(mx) < 6 && Math.abs(mz - 44) < 3.5;
        const nearTrap = Math.abs(mx) < 6 && Math.abs(mz - 22) < 2.8;
        const nearNiit = Math.abs(mx) < 12 && mz < -51;
        const nearSpawn = Math.abs(mx) < 6 && mz > 60;
        if (
          rDist > ROUNDABOUT_OUTER_R + 1 &&
          !nearVijay &&
          !nearTrap &&
          !nearNiit &&
          !nearSpawn &&
          !isOnBridge(mx, mz)
        ) {
          dashes.push({ x: mx, z: mz, rotY: angle });
        }
      }

      // Compute curvature estimate to place F1 kerbs vs standard concrete curbs
      let isCorner = false;
      if (i > 0 && i < pts.length - 2) {
        const px = pts[i - 1][0];
        const pz = pts[i - 1][1];
        const nx2 = pts[i + 2][0];
        const nz2 = pts[i + 2][1];
        const v1x = x1 - px;
        const v1z = z1 - pz;
        const v2x = nx2 - x2;
        const v2z = nz2 - z2;
        const dot =
          (v1x * v2x + v1z * v2z) /
          Math.max(1e-5, Math.hypot(v1x, v1z) * Math.hypot(v2x, v2z));
        if (dot < 0.992) isCorner = true;
      }

      // Left & right edge curbs
      for (const side of [-1, 1]) {
        const cx = mx + nx * halfW * side;
        const cz = mz + nz * halfW * side;
        if (
          isOnBridge(cx, cz) ||
          isNearPullOffBayOrRoundabout(cx, cz) ||
          isNearOtherSpine(cx, cz, curve.id)
        ) {
          continue;
        }
        // Keep NIIT East driveway entrance clean
        if (curve.id === 'niit-east') continue;

        if (isCorner) {
          kerbBoxes.push({
            x: cx,
            y: 0.045,
            z: cz,
            w: 0.56,
            h: 0.07,
            d: 0.56,
            color: i % 2 === 0 ? '#E10600' : '#FFFFFF',
          });
        } else {
          curbBoxes.push({
            x: cx,
            y: 0.045,
            z: cz,
            w: 0.42,
            h: 0.08,
            d: 0.42,
            color: '#D8DCE3',
          });
        }
      }
    }
  }

  // Roundabout inner F1 kerbs & outer apex kerbs (skipping 4 road entry mouths)
  const innerSegs = 28;
  for (let i = 0; i < innerSegs; i++) {
    const a = (i / innerSegs) * Math.PI * 2;
    const kx = ROUNDABOUT_CENTER[0] + Math.cos(a) * (ROUNDABOUT_INNER_R - 0.35);
    const kz = ROUNDABOUT_CENTER[1] + Math.sin(a) * (ROUNDABOUT_INNER_R - 0.35);
    kerbBoxes.push({
      x: kx,
      y: 0.05,
      z: kz,
      w: 0.85,
      h: 0.08,
      d: 0.85,
      color: i % 2 === 0 ? '#E10600' : '#FFFFFF',
    });
  }

  const outerSegs = 48;
  for (let i = 0; i < outerSegs; i++) {
    const a = (i / outerSegs) * Math.PI * 2;
    const kx = ROUNDABOUT_CENTER[0] + Math.cos(a) * (ROUNDABOUT_OUTER_R + 0.35);
    const kz = ROUNDABOUT_CENTER[1] + Math.sin(a) * (ROUNDABOUT_OUTER_R + 0.35);
    // Skip if near any incoming road spine or East/West pit bays
    if (
      Math.abs(kx) < 5.0 ||
      Math.abs(kz - ROUNDABOUT_CENTER[1]) < 6.0 ||
      distanceToRoad(kx, kz) < -0.5
    ) {
      continue;
    }
    kerbBoxes.push({
      x: kx,
      y: 0.05,
      z: kz,
      w: 0.82,
      h: 0.08,
      d: 0.82,
      color: i % 2 === 0 ? '#E10600' : '#FFFFFF',
    });
  }

  // Also add clean white roundabout lane dashes
  const laneR = (ROUNDABOUT_INNER_R + ROUNDABOUT_OUTER_R) * 0.5;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    dashes.push({
      x: ROUNDABOUT_CENTER[0] + Math.cos(a) * laneR,
      z: ROUNDABOUT_CENTER[1] + Math.sin(a) * laneR,
      rotY: -a,
    });
  }

  // Bridge ramps alignment check helper (keep unused import quiet)
  void BRIDGES;

  return {
    curbGeo: buildVoxelGeometry(curbBoxes),
    kerbGeo: buildVoxelGeometry(kerbBoxes),
    dashes,
  };
}
