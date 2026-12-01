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

// Each face defines 4 corners in CCW order when viewed from outside (+normal).
// Directional face shading: top +8%, sides 0%, bottom -18%
const FACES: FaceDef[] = [
  // Top (+Y)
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
  // Bottom (-Y)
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
  // Front (+Z)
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
  // Back (-Z)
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
  // Right (+X)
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
  // Left (-X)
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

/**
 * Merges a list of voxel boxes into a single indexed BufferGeometry
 * with sharp flat face normals and baked directional face shading
 * (top +8%, sides 0%, bottom -18%) for a studio clay/matte-voxel aesthetic.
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

export const MATTE_VOXEL_MATERIAL = new THREE.MeshStandardMaterial({
  roughness: 0.85,
  metalness: 0.05,
  vertexColors: true,
});
