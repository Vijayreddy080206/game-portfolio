import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { MAP_EXTENT } from './islandLayout';
import { useWorldStore } from '../store/useWorldStore';

const SNAPSHOT_SIZE = 1536;

// Precompute accurate linear-to-sRGB lookup table with gentle highlight roll-off
const LINEAR_TO_SRGB_LUT = (() => {
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const lin = i / 255;
    // Soft highlight shoulder matching ACES feel without darkening shadows
    const mapped = (lin * 1.12) / (1 + lin * 0.14);
    const srgb =
      mapped <= 0.0031308
        ? mapped * 12.92
        : 1.055 * Math.pow(mapped, 1 / 2.4) - 0.055;
    lut[i] = Math.min(255, Math.max(0, Math.round(srgb * 255)));
  }
  return lut;
})();

export function MapSnapshotRenderer() {
  const { gl, scene } = useThree();
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const setMapSnapshotUrl = useWorldStore((s) => s.setMapSnapshotUrl);
  const setLoadProgress = useWorldStore((s) => s.setLoadProgress);
  const markWorldReady = useWorldStore((s) => s.markWorldReady);
  const rtRef = useRef<THREE.WebGLRenderTarget | null>(null);

  useEffect(() => {
    const rt = new THREE.WebGLRenderTarget(SNAPSHOT_SIZE, SNAPSHOT_SIZE, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rtRef.current = rt;
    setLoadProgress(42);
    return () => {
      rt.dispose();
      rtRef.current = null;
    };
  }, [setLoadProgress]);

  useEffect(() => {
    let cancelled = false;
    const delay = timeOfDay === 'day' ? 450 : 300;
    const progressTimer = window.setTimeout(() => {
      if (!cancelled) setLoadProgress(78);
    }, 180);

    const timer = window.setTimeout(() => {
      if (cancelled || !rtRef.current) return;

      const rt = rtRef.current;
      const orthoCam = new THREE.OrthographicCamera(
        -MAP_EXTENT,
        MAP_EXTENT,
        MAP_EXTENT,
        -MAP_EXTENT,
        10,
        340,
      );
      orthoCam.position.set(0, 190, 0);
      orthoCam.up.set(0, 0, -1); // -Z (North) -> Screen Up, +X (East) -> Screen Right
      orthoCam.lookAt(0, 0, 0);
      orthoCam.updateMatrixWorld();
      orthoCam.updateProjectionMatrix();

      // Hide transient elements (player vehicle, clouds, driving FX, air motes, preloader confetti)
      const hiddenNames = [
        'player-vehicle-root',
        'voxel-clouds',
        'driving-effects',
        'ambient-motes',
        'confetti-burst',
      ];
      const restoredVis: { obj: THREE.Object3D; vis: boolean }[] = [];
      for (const n of hiddenNames) {
        const obj = scene.getObjectByName(n);
        if (obj) {
          restoredVis.push({ obj, vis: obj.visible });
          obj.visible = false;
        }
      }

      // Avoid clipping shadows inside the tight player-following shadow frustum
      const restoredLights: { light: THREE.DirectionalLight; cast: boolean }[] = [];
      scene.traverse((child) => {
        if (child instanceof THREE.DirectionalLight && child.castShadow) {
          restoredLights.push({ light: child, cast: true });
          child.castShadow = false;
        }
      });

      const prevFog = scene.fog;
      scene.fog = null;

      const prevTarget = gl.getRenderTarget();
      gl.setRenderTarget(rt);
      gl.clear();
      gl.render(scene, orthoCam);
      gl.setRenderTarget(prevTarget);

      // Restore live state immediately
      scene.fog = prevFog;
      restoredVis.forEach(({ obj, vis }) => {
        obj.visible = vis;
      });
      restoredLights.forEach(({ light, cast }) => {
        light.castShadow = cast;
      });

      const pixels = new Uint8Array(SNAPSHOT_SIZE * SNAPSHOT_SIZE * 4);
      gl.readRenderTargetPixels(rt, 0, 0, SNAPSHOT_SIZE, SNAPSHOT_SIZE, pixels);

      const canvas = document.createElement('canvas');
      canvas.width = SNAPSHOT_SIZE;
      canvas.height = SNAPSHOT_SIZE;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const imgData = ctx.createImageData(SNAPSHOT_SIZE, SNAPSHOT_SIZE);
        const dst = imgData.data;
        const rowStride = SNAPSHOT_SIZE * 4;
        for (let y = 0; y < SNAPSHOT_SIZE; y++) {
          const srcRowStart = (SNAPSHOT_SIZE - 1 - y) * rowStride;
          const dstRowStart = y * rowStride;
          for (let x = 0; x < SNAPSHOT_SIZE; x++) {
            const s = srcRowStart + x * 4;
            const d = dstRowStart + x * 4;
            dst[d] = LINEAR_TO_SRGB_LUT[pixels[s]];
            dst[d + 1] = LINEAR_TO_SRGB_LUT[pixels[s + 1]];
            dst[d + 2] = LINEAR_TO_SRGB_LUT[pixels[s + 2]];
            dst[d + 3] = 255;
          }
        }
        ctx.putImageData(imgData, 0, 0);
        setMapSnapshotUrl(canvas.toDataURL('image/png'));
      }
      setLoadProgress(100);
      markWorldReady();
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(progressTimer);
      window.clearTimeout(timer);
    };
  }, [gl, scene, timeOfDay, setMapSnapshotUrl, setLoadProgress, markWorldReady]);

  return null;
}
