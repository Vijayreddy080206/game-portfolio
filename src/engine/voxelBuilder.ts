import * as THREE from 'three';

export interface VoxelBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string | number;
}

export interface ColoredGeometryPart {
  geo: THREE.BufferGeometry;
  color: string | number;
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  /** Apply soft top/bottom painter shading per vertex normal (default: true) */
  vertexShade?: boolean;
}

interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  shade: number;
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [
      [-0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5],
      [0.5, 0.5, -0.5],
      [-0.5, 0.5, -0.5],
    ],
    shade: 1.08,
  },
  {
    dir: [0, -1, 0],
    corners: [
      [-0.5, -0.5, -0.5],
      [0.5, -0.5, -0.5],
      [0.5, -0.5, 0.5],
      [-0.5, -0.5, 0.5],
    ],
    shade: 0.82,
  },
  {
    dir: [0, 0, 1],
    corners: [
      [-0.5, -0.5, 0.5],
      [0.5, -0.5, 0.5],
      [0.5, 0.5, 0.5],
      [-0.5, 0.5, 0.5],
    ],
    shade: 1.0,
  },
  {
    dir: [0, 0, -1],
    corners: [
      [0.5, -0.5, -0.5],
      [-0.5, -0.5, -0.5],
      [-0.5, 0.5, -0.5],
      [0.5, 0.5, -0.5],
    ],
    shade: 1.0,
  },
  {
    dir: [1, 0, 0],
    corners: [
      [0.5, -0.5, 0.5],
      [0.5, -0.5, -0.5],
      [0.5, 0.5, -0.5],
      [0.5, 0.5, 0.5],
    ],
    shade: 1.0,
  },
  {
    dir: [-1, 0, 0],
    corners: [
      [-0.5, -0.5, -0.5],
      [-0.5, -0.5, 0.5],
      [-0.5, 0.5, 0.5],
      [-0.5, 0.5, -0.5],
    ],
    shade: 1.0,
  },
];

const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();

/**
 * Merges rectangular prism parts with directional face shading (used for trim/slabs/curbs).
 */
export function buildVoxelGeometry(boxes: VoxelBox[]): THREE.BufferGeometry {
  const boxCount = boxes.length;
  const vertexCount = boxCount * 24;
  const indexCount = boxCount * 36;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const indices =
    vertexCount > 65535
      ? new Uint32Array(indexCount)
      : new Uint16Array(indexCount);

  let vOffset = 0;
  let iOffset = 0;
  let vertBase = 0;

  for (let b = 0; b < boxCount; b++) {
    const box = boxes[b];
    _color.set(box.color);

    const baseR = _color.r;
    const baseG = _color.g;
    const baseB = _color.b;

    for (let f = 0; f < 6; f++) {
      const face = FACES[f];
      const cr = Math.min(1, baseR * face.shade);
      const cg = Math.min(1, baseG * face.shade);
      const cb = Math.min(1, baseB * face.shade);

      for (let c = 0; c < 4; c++) {
        const corner = face.corners[c];
        const pIdx = vOffset * 3;
        positions[pIdx] = box.x + corner[0] * box.w;
        positions[pIdx + 1] = box.y + corner[1] * box.h;
        positions[pIdx + 2] = box.z + corner[2] * box.d;

        normals[pIdx] = face.dir[0];
        normals[pIdx + 1] = face.dir[1];
        normals[pIdx + 2] = face.dir[2];

        colors[pIdx] = cr;
        colors[pIdx + 1] = cg;
        colors[pIdx + 2] = cb;

        vOffset++;
      }

      indices[iOffset] = vertBase;
      indices[iOffset + 1] = vertBase + 1;
      indices[iOffset + 2] = vertBase + 2;
      indices[iOffset + 3] = vertBase;
      indices[iOffset + 4] = vertBase + 2;
      indices[iOffset + 5] = vertBase + 3;

      iOffset += 6;
      vertBase += 4;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Merges arbitrary sculpted Three.js geometries (cylinders, icosahedrons, beveled boxes,
 * cones, extrusions) with painterly vertex shading into a single zero-overhead draw call.
 * Disposes temporary input geometries automatically.
 */
export function mergeColoredGeometries(
  parts: ColoredGeometryPart[],
  disposeInputs = true,
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  const nonIndexedParts = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const posAttr = g.getAttribute('position');
    totalVerts += posAttr.count;
    totalIndices += posAttr.count;
    return { ...p, nonIdxGeo: g };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices =
    totalVerts > 65535
      ? new Uint32Array(totalIndices)
      : new Uint16Array(totalIndices);

  let vOffset = 0;

  for (const part of nonIndexedParts) {
    _color.set(part.color);
    _pos.set(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    _euler.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    _quat.setFromEuler(_euler);
    _scale.set(part.sx ?? 1, part.sy ?? 1, part.sz ?? 1);
    _mat4.compose(_pos, _quat, _scale);
    _normalMat.getNormalMatrix(_mat4);

    const posAttr = part.nonIdxGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = part.nonIdxGeo.getAttribute('normal') as THREE.BufferAttribute;
    const shadeEnabled = part.vertexShade !== false;

    for (let i = 0; i < posAttr.count; i++) {
      _v.fromBufferAttribute(posAttr, i).applyMatrix4(_mat4);
      _n.fromBufferAttribute(normAttr, i).applyMatrix3(_normalMat).normalize();

      const shade = shadeEnabled
        ? 0.88 + Math.max(-0.5, Math.min(1, _n.y)) * 0.16 + _n.z * 0.04
        : 1.0;

      const idx3 = vOffset * 3;
      positions[idx3] = _v.x;
      positions[idx3 + 1] = _v.y;
      positions[idx3 + 2] = _v.z;

      normals[idx3] = _n.x;
      normals[idx3 + 1] = _n.y;
      normals[idx3 + 2] = _n.z;

      colors[idx3] = Math.min(1, Math.max(0, _color.r * shade));
      colors[idx3 + 1] = Math.min(1, Math.max(0, _color.g * shade));
      colors[idx3 + 2] = Math.min(1, Math.max(0, _color.b * shade));

      indices[vOffset] = vOffset;
      vOffset++;
    }

    if (disposeInputs) {
      if (part.nonIdxGeo !== part.geo) part.nonIdxGeo.dispose();
      part.geo.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Centered beveled rounded box geometry for sleek stylized vehicles, towers, and props.
 */
export function buildBeveledBoxGeo(
  w: number,
  h: number,
  d: number,
  bevelRadius = 0.08,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const r = Math.min(bevelRadius, w * 0.35, h * 0.35, d * 0.35);
  const innerW = Math.max(0.02, w - r * 2);
  const innerH = Math.max(0.02, h - r * 2);
  const innerD = Math.max(0.02, d - r * 2);

  const shape = new THREE.Shape();
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: 4,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an overlapping stylized low-poly canopy cluster (Bruno-craft faceted icosahedrons
 * with subtle upward normal softening so light wraps gently around tree foliage).
 */
export function buildStylizedFoliageCluster(
  blobs: {
    x: number;
    y: number;
    z: number;
    r: number;
    color: string;
    sx?: number;
    sy?: number;
    sz?: number;
  }[],
  detail = 1,
): THREE.BufferGeometry {
  const parts: ColoredGeometryPart[] = blobs.map((b, idx) => {
    const geo = new THREE.IcosahedronGeometry(b.r, detail);
    // Slight artistic facet displacement for organic clay-clustered look
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const jitter = 1 + 0.08 * Math.sin(vx * 4.2 + idx) * Math.cos(vz * 4.2 - vy * 3.1);
      pos.setXYZ(i, vx * jitter, vy * jitter, vz * jitter);
    }
    geo.computeVertexNormals();
    // Soften normals slightly upward for painterly sunlit wrap
    const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < norm.count; i++) {
      _n.fromBufferAttribute(norm, i);
      _n.y += 0.28;
      _n.normalize();
      norm.setXYZ(i, _n.x, _n.y, _n.z);
    }
    return {
      geo,
      color: b.color,
      x: b.x,
      y: b.y,
      z: b.z,
      sx: b.sx ?? 1,
      sy: b.sy ?? 0.86,
      sz: b.sz ?? 1,
    };
  });
  return mergeColoredGeometries(parts, true);
}

export const MATTE_VOXEL_MATERIAL = new THREE.MeshStandardMaterial({
  roughness: 0.82,
  metalness: 0.05,
  vertexColors: true,
});

export const STYLIZED_LOWPOLY_MATERIAL = new THREE.MeshStandardMaterial({
  roughness: 0.76,
  metalness: 0.06,
  vertexColors: true,
});
