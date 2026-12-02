import * as THREE from 'three';
import {
  BRIDGES,
  F1_OVERPASS,
  PULL_OFF_BAYS,
  SAMPLED_NETWORK,
  type BridgeDef,
  distanceToRoad,
  evalOverpassHeight,
  isOnBridge,
} from './islandLayout';
import { buildVoxelGeometry, type VoxelBox } from '../engine/voxelBuilder';

function isInsideBridgeDeckSpan(x: number, z: number): boolean {
  for (const b of BRIDGES) {
    if (
      Math.abs(x - b.x) < b.width * 0.58 &&
      Math.abs(z - b.z) < b.rampSpan - 0.6
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Builds a flat continuous quad ribbon along a 2D XZ polyline with clean tiling UVs.
 * Clips cleanly inside arched water bridge spans so rivers flow unobstructed underneath.
 */
export function buildRibbonGeometry(
  pts: [number, number][],
  width: number,
  y: number,
  uvRepeatPerUnit = 0.08,
  clipOnBridges = true,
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
      const mx = (x + pts[i + 1][0]) * 0.5;
      const mz = (z + pts[i + 1][1]) * 0.5;
      if (clipOnBridges && isInsideBridgeDeckSpan(mx, mz)) {
        continue;
      }
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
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

export interface BridgeMeshBundle {
  bridge: BridgeDef;
  deckVisualGeo: THREE.BufferGeometry;
  trimeshPositions: Float32Array;
  trimeshIndices: Uint32Array;
  structureGeo: THREE.BufferGeometry;
  lanternCoords: [number, number, number][];
}

function evalBridgeY(b: BridgeDef, dz: number): number {
  const absDz = Math.abs(dz);
  if (absDz <= b.rampSpan) {
    const t = absDz / b.rampSpan;
    return b.archHeight * 0.5 * (1 + Math.cos(Math.PI * t));
  }
  return -0.06 * (absDz - b.rampSpan);
}

/**
 * Builds seamless raised-cosine arched deck geometry + exact matching TrimeshCollider
 * buffers + clean non-overlapping low-poly pylons, cables, arches, and guardrails per bridge.
 */
export function buildBridgeMeshBundle(bridge: BridgeDef): BridgeMeshBundle {
  const segs = 36;
  const totalHalfLen = bridge.length * 0.56;
  const deckHalfW = bridge.width * 0.5 - 0.25;

  const visualPos = new Float32Array((segs + 1) * 2 * 3);
  const physPos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const z = -totalHalfLen + frac * totalHalfLen * 2;
    const yPhys = evalBridgeY(bridge, z);
    const yVis = yPhys + 0.028;

    const vIdx = i * 2;
    visualPos[vIdx * 3] = -deckHalfW;
    visualPos[vIdx * 3 + 1] = yVis;
    visualPos[vIdx * 3 + 2] = z;

    visualPos[(vIdx + 1) * 3] = deckHalfW;
    visualPos[(vIdx + 1) * 3 + 1] = yVis;
    visualPos[(vIdx + 1) * 3 + 2] = z;

    physPos[vIdx * 3] = -deckHalfW;
    physPos[vIdx * 3 + 1] = yPhys;
    physPos[vIdx * 3 + 2] = z;

    physPos[(vIdx + 1) * 3] = deckHalfW;
    physPos[(vIdx + 1) * 3 + 1] = yPhys;
    physPos[(vIdx + 1) * 3 + 2] = z;

    const vCoord = frac * 4.8;
    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = vCoord;
    uvs[(vIdx + 1) * 2] = 1;
    uvs[(vIdx + 1) * 2 + 1] = vCoord;

    if (i < segs) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const deckVisualGeo = new THREE.BufferGeometry();
  deckVisualGeo.setAttribute('position', new THREE.BufferAttribute(visualPos, 3));
  deckVisualGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  deckVisualGeo.setIndex(indices);
  deckVisualGeo.computeVertexNormals();
  deckVisualGeo.computeBoundingBox();
  deckVisualGeo.computeBoundingSphere();

  const structureBoxes: VoxelBox[] = [];
  const railX = bridge.width * 0.5 + 0.1;
  const railSegCount = 24;
  const lanternCoords: [number, number, number][] = [];

  for (let i = 0; i < railSegCount; i++) {
    const t0 = -bridge.rampSpan + ((i + 0.5) / railSegCount) * (bridge.rampSpan * 2);
    const yDeck = Math.max(0, evalBridgeY(bridge, t0));
    // Exact butt-joint segment length (-0.01 tiny gap eliminates Z-fighting completely)
    const segLen = (bridge.rampSpan * 2) / railSegCount - 0.015;

    structureBoxes.push({
      x: 0,
      y: yDeck - 0.2,
      z: t0,
      w: bridge.width - 0.18,
      h: 0.34,
      d: segLen,
      color: bridge.style === 'cable' ? '#475569' : '#B46D42',
    });

    for (const side of [-1, 1]) {
      const rx = side * railX;
      structureBoxes.push({
        x: rx,
        y: yDeck + 0.34,
        z: t0,
        w: 0.42,
        h: 0.68,
        d: segLen,
        color:
          bridge.style === 'cable'
            ? i % 2 === 0
              ? '#E10600'
              : '#FFF5EB'
            : '#8B4513',
      });
      structureBoxes.push({
        x: rx,
        y: yDeck + 0.74,
        z: t0,
        w: 0.52,
        h: 0.14,
        d: segLen,
        color: bridge.style === 'cable' ? '#F8FAFC' : '#D97706',
      });
    }

    if (i % 2 === 1 && Math.abs(t0) < bridge.rampSpan - 1.2) {
      structureBoxes.push({
        x: 0,
        y: yDeck + 0.048,
        z: t0,
        w: 0.32,
        h: 0.02,
        d: 0.85,
        color: bridge.style === 'cable' ? '#FACC15' : '#FFF5EB',
      });
    }
  }

  for (const endSide of [-1, 1]) {
    const az = endSide * (bridge.rampSpan - 0.7);
    for (const side of [-1, 1]) {
      const ax = side * (railX + 0.18);
      structureBoxes.push({
        x: ax,
        y: 0.15,
        z: az,
        w: 1.15,
        h: 2.8,
        d: 1.35,
        color: '#C98252',
      });
      structureBoxes.push({
        x: ax,
        y: 1.7,
        z: az,
        w: 1.35,
        h: 0.25,
        d: 1.55,
        color: '#E29D6B',
      });
      structureBoxes.push({
        x: ax,
        y: 2.35,
        z: az,
        w: 0.26,
        h: 1.05,
        d: 0.26,
        color: '#334155',
      });
      lanternCoords.push([ax, 2.95, az]);
    }
  }

  if (bridge.style === 'cable') {
    for (const pz of [-2.8, 2.8]) {
      const pyDeck = evalBridgeY(bridge, pz);
      for (const side of [-1, 1]) {
        const px = side * (railX + 0.18);
        structureBoxes.push(
          { x: px, y: pyDeck + 1.4, z: pz, w: 0.78, h: 5.2, d: 0.88, color: '#F8FAFC' },
          { x: px, y: pyDeck + 5.2, z: pz, w: 0.62, h: 2.8, d: 0.72, color: '#E10600' },
          { x: px, y: pyDeck + 6.9, z: pz, w: 0.74, h: 0.45, d: 0.84, color: '#D4AF37' },
        );

        const anchorZList = pz < 0 ? [-10.8, -8.2, -5.6] : [5.6, 8.2, 10.8];
        for (const az of anchorZList) {
          const anchorY = evalBridgeY(bridge, az) + 0.8;
          const topY = pyDeck + 6.1;
          const steps = 6;
          for (let s = 1; s < steps; s++) {
            const u = s / steps;
            structureBoxes.push({
              x: px,
              y: anchorY + (topY - anchorY) * u,
              z: az + (pz - az) * u,
              w: 0.11,
              h: 0.14,
              d: 0.55,
              color: '#F1F5F9',
            });
          }
        }
      }
      structureBoxes.push({
        x: 0,
        y: pyDeck + 6.15,
        z: pz,
        w: bridge.width + 1.2,
        h: 0.45,
        d: 0.55,
        color: '#E10600',
      });
    }
  } else {
    for (const pz of [-4.4, 4.4]) {
      const pyDeck = evalBridgeY(bridge, pz);
      for (const side of [-1, 1]) {
        const px = side * (railX + 0.15);
        structureBoxes.push({
          x: px,
          y: pyDeck - 0.15,
          z: pz,
          w: 0.9,
          h: 2.9,
          d: 1.0,
          color: '#B46D42',
        });
        structureBoxes.push({
          x: px,
          y: pyDeck + 1.45,
          z: pz,
          w: 0.34,
          h: 1.4,
          d: 0.34,
          color: '#78350F',
        });
        lanternCoords.push([px, pyDeck + 2.25, pz]);
      }
    }
    for (const side of [-1, 1]) {
      const px = side * (railX + 0.14);
      structureBoxes.push({
        x: px,
        y: bridge.archHeight + 1.65,
        z: 0,
        w: 0.55,
        h: 3.1,
        d: 0.75,
        color: '#92400E',
      });
    }
    structureBoxes.push({
      x: 0,
      y: bridge.archHeight + 3.25,
      z: 0,
      w: bridge.width + 0.9,
      h: 0.42,
      d: 0.65,
      color: '#D97706',
    });
  }

  return {
    bridge,
    deckVisualGeo,
    trimeshPositions: physPos,
    trimeshIndices: new Uint32Array(indices),
    structureGeo: buildVoxelGeometry(structureBoxes),
    lanternCoords,
  };
}

export interface OverpassMeshBundle {
  deckVisualGeo: THREE.BufferGeometry;
  trimeshPositions: Float32Array;
  trimeshIndices: Uint32Array;
  structureGeo: THREE.BufferGeometry;
  pillarColliders: { x: number; y: number; z: number; hx: number; hy: number; hz: number }[];
  lanternCoords: [number, number, number][];
}

/**
 * Builds the East-West Figure-8 NH-44 Grand F1 Overpass Flyover centered at [-56, 0, -28].
 * - Smooth C1 raised-cosine deck up to y=3.45m with <= 8.8 deg slope and zero Z-fighting joints.
 * - Twin pier pairs strictly OUTSIDE underpass lane width ([-63..-49]) at dx = +/-11.5 and +/-22.5.
 */
export function buildOverpassMeshBundle(): OverpassMeshBundle {
  const ov = F1_OVERPASS;
  const segs = 68;
  const totalHalf = ov.length * 0.52;
  const deckHalfZ = ov.width * 0.5 - 0.18;

  const visualPos = new Float32Array((segs + 1) * 2 * 3);
  const physPos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const dx = -totalHalf + frac * totalHalf * 2;
    const yPhys = evalOverpassHeight(dx);
    const yVis = yPhys + 0.03;

    const vIdx = i * 2;
    visualPos[vIdx * 3] = dx;
    visualPos[vIdx * 3 + 1] = yVis;
    visualPos[vIdx * 3 + 2] = -deckHalfZ;

    visualPos[(vIdx + 1) * 3] = dx;
    visualPos[(vIdx + 1) * 3 + 1] = yVis;
    visualPos[(vIdx + 1) * 3 + 2] = deckHalfZ;

    physPos[vIdx * 3] = dx;
    physPos[vIdx * 3 + 1] = yPhys;
    physPos[vIdx * 3 + 2] = -deckHalfZ;

    physPos[(vIdx + 1) * 3] = dx;
    physPos[(vIdx + 1) * 3 + 1] = yPhys;
    physPos[(vIdx + 1) * 3 + 2] = deckHalfZ;

    const uCoord = frac * 11.5;
    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = uCoord;
    uvs[(vIdx + 1) * 2] = 1;
    uvs[(vIdx + 1) * 2 + 1] = uCoord;

    if (i < segs) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const deckVisualGeo = new THREE.BufferGeometry();
  deckVisualGeo.setAttribute('position', new THREE.BufferAttribute(visualPos, 3));
  deckVisualGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  deckVisualGeo.setIndex(indices);
  deckVisualGeo.computeVertexNormals();
  deckVisualGeo.computeBoundingBox();
  deckVisualGeo.computeBoundingSphere();

  const structureBoxes: VoxelBox[] = [];
  const pillarColliders: { x: number; y: number; z: number; hx: number; hy: number; hz: number }[] = [];
  const lanternCoords: [number, number, number][] = [];

  const railZ = ov.width * 0.5 + 0.1;
  const railSegCount = 38;
  const spanHalf = ov.flatHalfSpan + ov.rampSpan;

  for (let i = 0; i < railSegCount; i++) {
    const dx = -spanHalf + ((i + 0.5) / railSegCount) * (spanHalf * 2);
    const yDeck = Math.max(0, evalOverpassHeight(dx));
    // Slight -0.02 gap prevents adjacent viaduct barrier box overlap/Z-fighting
    const segLen = (spanHalf * 2) / railSegCount - 0.02;

    if (yDeck > 0.35) {
      structureBoxes.push({
        x: dx,
        y: yDeck - 0.18,
        z: 0,
        w: segLen,
        h: 0.32,
        d: ov.width - 0.2,
        color: '#475569',
      });
    }

    for (const side of [-1, 1]) {
      const rz = side * railZ;
      structureBoxes.push({
        x: dx,
        y: yDeck + 0.32,
        z: rz,
        w: segLen,
        h: 0.64,
        d: 0.42,
        color: i % 2 === 0 ? '#E10600' : '#FFF5EB',
      });
      structureBoxes.push({
        x: dx,
        y: yDeck + 0.7,
        z: rz,
        w: segLen,
        h: 0.12,
        d: 0.5,
        color: '#D4AF37',
      });
    }

    if (i % 2 === 1 && Math.abs(dx) < spanHalf - 1.5) {
      structureBoxes.push({
        x: dx,
        y: yDeck + 0.048,
        z: 0,
        w: 1.15,
        h: 0.02,
        d: 0.32,
        color: '#FACC15',
      });
    }
  }

  // Twin pier pairs strictly OUTSIDE 14m underpass road width ([-63..-49])
  for (const px of [-22.5, -11.5, 11.5, 22.5]) {
    const yTop = evalOverpassHeight(px) - 0.28;
    if (yTop < 0.7) continue;
    for (const side of [-1, 1]) {
      const pz = side * (railZ - 0.48);
      structureBoxes.push({
        x: px,
        y: yTop * 0.5,
        z: pz,
        w: 0.98,
        h: yTop + 0.36,
        d: 0.98,
        color: '#CBD5E1',
      });
      pillarColliders.push({
        x: ov.x + px,
        y: yTop * 0.5,
        z: ov.z + pz,
        hx: 0.54,
        hy: yTop * 0.5 + 0.25,
        hz: 0.54,
      });
    }
    structureBoxes.push({
      x: px,
      y: yTop - 0.12,
      z: 0,
      w: 0.92,
      h: 0.42,
      d: ov.width + 0.2,
      color: '#64748B',
    });
  }

  // Crest portal banner at dx = 0
  for (const side of [-1, 1]) {
    const pz = side * (railZ + 0.12);
    structureBoxes.push(
      { x: 0, y: ov.crestHeight + 1.85, z: pz, w: 0.65, h: 3.7, d: 0.65, color: '#F8FAFC' },
      { x: 0, y: ov.crestHeight + 3.85, z: pz, w: 0.75, h: 0.45, d: 0.75, color: '#D4AF37' },
    );
    lanternCoords.push([0, ov.crestHeight + 3.9, pz]);
  }
  structureBoxes.push({
    x: 0,
    y: ov.crestHeight + 3.45,
    z: 0,
    w: 0.48,
    h: 0.78,
    d: ov.width + 0.9,
    color: '#E10600',
  });

  return {
    deckVisualGeo,
    trimeshPositions: physPos,
    trimeshIndices: new Uint32Array(indices),
    structureGeo: buildVoxelGeometry(structureBoxes),
    pillarColliders,
    lanternCoords,
  };
}

function isNearPullOffBay(x: number, z: number): boolean {
  for (const b of PULL_OFF_BAYS) {
    if (
      Math.abs(x - b.x) < b.w * 0.55 + 1.4 &&
      Math.abs(z - b.z) < b.d * 0.55 + 1.4
    ) {
      return true;
    }
  }
  return false;
}

function isNearOverpassApron(x: number, z: number): boolean {
  return (
    Math.abs(z - F1_OVERPASS.z) < F1_OVERPASS.width * 0.6 &&
    Math.abs(x - F1_OVERPASS.x) > 8 &&
    Math.abs(x - F1_OVERPASS.x) < F1_OVERPASS.length * 0.56
  );
}

function isNearOtherSpine(x: number, z: number, ownId: string): boolean {
  for (const curve of SAMPLED_NETWORK.curves) {
    if (curve.id === ownId) continue;
    for (let i = 0; i < curve.pts.length; i++) {
      const d = Math.hypot(x - curve.pts[i][0], z - curve.pts[i][1]);
      if (d < curve.width * 0.5 + 0.8) return true;
    }
  }
  return false;
}

/**
 * Generates crisp painted F1 apex kerbs (#E10600 / #FFF5EB) on corners and
 * concrete/sandstone curbs along straight segments while keeping junctions, bays,
 * bridges, plazas, and overpass aprons unobstructed.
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

      dashAccum += segLen;
      if (dashAccum >= 4.0) {
        dashAccum = 0;
        const nearStartFinish = Math.abs(mx + 14) < 7 && Math.abs(mz - 46) < 6;
        const nearSpeedTrap = Math.abs(mx + 14) < 7 && Math.abs(mz - 14) < 5;
        const nearTimelineRails = Math.abs(mx - 30) < 6 && mz > -16 && mz < 54;
        const nearSpawn = Math.abs(mx - 16) < 8 && mz > 62 && mz < 86;
        const nearNiit = mx > 16 && mx < 54 && mz < -68;
        if (
          !nearStartFinish &&
          !nearSpeedTrap &&
          !nearTimelineRails &&
          !nearSpawn &&
          !nearNiit &&
          !isOnBridge(mx, mz) &&
          distanceToRoad(mx, mz) <= 0
        ) {
          dashes.push({ x: mx, z: mz, rotY: angle });
        }
      }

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

      for (const side of [-1, 1]) {
        const cx = mx + nx * halfW * side;
        const cz = mz + nz * halfW * side;
        if (
          isOnBridge(cx, cz) ||
          isNearPullOffBay(cx, cz) ||
          isNearOverpassApron(cx, cz) ||
          isNearOtherSpine(cx, cz, curve.id)
        ) {
          continue;
        }

        if (isCorner && curve.isF1Circuit) {
          kerbBoxes.push({
            x: cx,
            y: 0.045,
            z: cz,
            w: 0.64,
            h: 0.075,
            d: 0.64,
            color: i % 2 === 0 ? '#E10600' : '#FFF5EB',
          });
        } else {
          curbBoxes.push({
            x: cx,
            y: 0.045,
            z: cz,
            w: 0.42,
            h: 0.08,
            d: 0.42,
            color: curve.isF1Circuit ? '#D8DCE3' : '#E8DAC3',
          });
        }
      }
    }
  }

  return {
    curbGeo: buildVoxelGeometry(curbBoxes),
    kerbGeo: buildVoxelGeometry(kerbBoxes),
    dashes,
  };
}
