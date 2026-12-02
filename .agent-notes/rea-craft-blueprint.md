# REA WebGL Craft Blueprint — V6 Studio Overhaul Architecture

> Extracted from passive/controlled REA inspection (`capture_browser_scenario` + `export_evidence_bundle` on `https://bruno-simon.com/assets/index-DZgz1LCb.js`, Evidence ID `ev_fe494c9e6ad16b884245ade36a6c4eeee001538ae2ff38b6387c10caf8884f2c`). Strictly synthesized as architectural patterns for **Vijay's NH-44 Grand Island**—zero assets, strings, or 1:1 layouts copied.

---

## 1. Shader & Surface Craft
- **Gradient-Ramp Depth + Biome Blending (`Terrain` pattern):**
  - Instead of hard grid boundaries or textured squares, terrain uses a continuous displaced mesh (`PlaneGeometry(size, size, 160, 160)`) paired with a 1D depth gradient LUT (`sand -> turquoise shallows -> deep ocean`) blended smoothly with lush meadow greens, sandstone trails (`smoothstep` masking), and cliff slopes.
  - Lighting pairs warm directional key light with **colored ambient/hemisphere sky-to-violet shadow fill** (`shadowColor` bias instead of dead black shadows) and `ACESFilmicToneMapping` (`exposure: 1.08`), delivering painterly vibrancy without expensive multi-pass post-processing (important for **60 FPS on Intel Iris Xe**).
- **Stylized Water Surface (`WaterSurface` pattern):**
  - A single full-span translucent water plane samples the GPU `depthTexture` (`terrainHeight` vs `WATER_LEVEL`) to compute exact shoreline contour distance in the fragment shader, drawing crisp animated white foam ripples hugging curvilinear beaches and coves, modulated by animated multi-octave caustics and soft water edge fade.

## 2. Foliage & Wind Vertex Animation
- **GPU-Animated Grass Field (`Grass` pattern):**
  - Renders ~6,000+ tapered vertex-colored grass blades in a **single draw call** (`InstancedBufferGeometry` / single merged grass shader with per-instance `aOffset`, `aSeed` attributes).
  - Vertex shader bends blades smoothly over time (`sin(uTime * freq + dot(worldXZ, windDir))`) AND pushes blades gently outward away from `uPlayerPos` as the Ducati or F1 car drives over meadows. Zero CPU matrix updates per frame!
- **Sculpted Low-Poly Canopies (`Foliage` / `Trees` pattern):**
  - Avoids raw boxy cubes (`BoxGeometry` trees) by building curved/tapered organic trunks (`CylinderGeometry` with natural tilt) topped by overlapping soft **faceted low-poly clusters (`IcosahedronGeometry(r, 1)`)** with spherical outward-blended normals so lighting rolls gently across Indian **Gulmohar Flame Orange, Bougainvillea Magenta, Golden Acacia, Sunlit Neem Emerald, and Coastal Palm** groves.

## 3. Vehicle Suspension, Smoothness & 60Hz Loop Hygiene
- **Zero-React 60 FPS Telemetry Pipeline:**
  - High-frequency tick state (`speedKmh`, `rpm`, `gear`, `lapTimeMs`, `x`, `z`, `yaw`, `boostLevel`) lives inside a **non-reactive mutable object (`src/store/liveTelemetry.ts`)** updated in `useFrame`.
  - HUD DOM readouts (Speedometer, Gear badge, RPM bar, Stopwatch, Mini-Map player chevron) update via direct DOM `ref` mutation on a throttled `requestAnimationFrame` (`15–20 Hz`), completely eliminating 60Hz React reconciliations and Zustand subscriber storms.
- **Physics & Camera Damping:**
  - `@react-three/rapier` runs with `interpolate={true}` and clamped frame `delta = Math.min(rawDelta, 0.05)`.
  - Camera chase target and look-ahead vectors use exponential damping (`1 - Math.exp(-k * dt)`) and `rotation.reorder('YXZ')` / quaternion smoothing for chassis roll/pitch springs.
  - All `<instancedMesh>` instances force `frustumCulled={false}` + explicit `computeBoundingSphere()` so edge foliage never blinks out while keeping static colliders in 1:1 lockstep.

## 4. Living Atmosphere, Gearbox Inertia & Micro-Delights
- **4-Phase Atmospheric Presets (`Dawn -> Afternoon -> Sunset -> Night Storm`):**
  - Transitions sky, fog, sun color/angle, shadow bounce fill, emissive windows/streetlights, fireflies around water, and dynamic ambient events:
    - **Dawn:** Rose-gold sunrise + synthesized **morning rooster crow** & birdsong.
    - **Afternoon:** Crisp warm studio peach-gold + breezy birds.
    - **Sunset:** Coral twilight + warm lamps turning on.
    - **Night Storm:** Starry indigo + vehicle headlight beam + glowing lagoon fireflies + evening crickets + **periodic synthesized thunder rumble & 180ms lightning sky flash**.
  - Strict `visibilitychange` + `window.blur` listener immediately suspends `AudioContext` and zeroes gains in background tabs.
- **On-Road Exploration & Progress:**
  - Segmented luminous **Journey Timeline Boulevard**, multi-sector F1 Lap Timer, 8 Golden Trophies unlocking **Lotus Black & Gold Championship Livery**, and **12 On-Road Achievements** with celebratory chimes and glass toast notifications.
