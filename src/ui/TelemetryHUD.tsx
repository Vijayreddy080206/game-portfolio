import { useEffect, useState } from 'react';
import {
  Bike,
  FileText,
  Flame,
  Gauge,
  Megaphone,
  Moon,
  Radio,
  RotateCcw,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BOWLING_CENTER, LANDMARKS, PIT_SWAP_COORDS } from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { cameraBumpState, driveInput, liveVehiclePose, shockwaveState } from '../engine/inputState';
import { soundEngine } from '../engine/SoundEngine';

export function TelemetryHUD() {
  const viewMode = useWorldStore((s) => s.viewMode);
  const vehicleType = useWorldStore((s) => s.vehicleType);
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const speedKmh = useWorldStore((s) => s.speedKmh);
  const bestSpeedKmh = useWorldStore((s) => s.bestSpeedKmh);
  const isBoosting = useWorldStore((s) => s.isBoosting);
  const activeZone = useWorldStore((s) => s.activeZone);
  const activePadId = useWorldStore((s) => s.activePadId);
  const padProgress = useWorldStore((s) => s.padProgress);
  const pitSwapProgress = useWorldStore((s) => s.pitSwapProgress);
  const openDrawerId = useWorldStore((s) => s.openDrawerId);
  const gpRadioMessage = useWorldStore((s) => s.gpRadioMessage);
  const gpRadioId = useWorldStore((s) => s.gpRadioId);
  const volleyballScore = useWorldStore((s) => s.volleyballScore);
  const audioMuted = useWorldStore((s) => s.audioMuted);
  const hasDriven = useWorldStore((s) => s.hasDriven);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const vehicleMapPos = useWorldStore((s) => s.vehicleMapPos);

  const setViewMode = useWorldStore((s) => s.setViewMode);
  const toggleVehicleType = useWorldStore((s) => s.toggleVehicleType);
  const cycleTimeOfDay = useWorldStore((s) => s.cycleTimeOfDay);
  const toggleAudioMuted = useWorldStore((s) => s.toggleAudioMuted);
  const triggerReset = useWorldStore((s) => s.triggerReset);
  const requestTeleport = useWorldStore((s) => s.requestTeleport);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const clearGpRadio = useWorldStore((s) => s.clearGpRadio);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);
  const markDriven = useWorldStore((s) => s.markDriven);

  const [hoveredMapId, setHoveredMapId] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        window.innerWidth < 768;
      setIsTouchDevice(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Auto-dismiss GP Radio toast cleanly
  useEffect(() => {
    if (!gpRadioMessage) return;
    const timer = window.setTimeout(() => {
      clearGpRadio();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [gpRadioMessage, gpRadioId, clearGpRadio]);

  if (viewMode === '2d') return null;

  const activeLandmark = activePadId
    ? LANDMARKS.find((l) => l.id === activePadId)
    : null;

  const mapPct = (val: number) => `${((val + 80) / 160) * 100}%`;

  const bindTouchKey = (key: keyof typeof driveInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      soundEngine.unlock();
      driveInput[key] = true;
      markDriven();
    },
    onPointerUp: () => {
      driveInput[key] = false;
    },
    onPointerLeave: () => {
      driveInput[key] = false;
    },
    onPointerCancel: () => {
      driveInput[key] = false;
    },
  });

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-5 select-none">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Identity, Sector & Vehicle Pill */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-xl bg-slate-950/75 backdrop-blur-md border border-white/15 px-3.5 py-2 shadow-lg">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600 shadow-[0_0_8px_#dc2626]" />
            <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-white">
              VIJAY · NH-44 ISLAND
            </span>
            <span className="hidden sm:inline-block text-[11px] font-mono-tech text-slate-400 border-l border-white/15 pl-2">
              {discoveredIds.length}/{LANDMARKS.length} STOPS
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="rounded-lg bg-slate-950/70 backdrop-blur-md border border-white/10 px-2.5 py-1 text-[11px] font-mono-tech text-slate-300">
              {activeZone}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playPitSwap();
                toggleVehicleType();
                triggerGpRadio(
                  vehicleType === 'ducati'
                    ? 'GP: Scuderia F1 Car deployed! Hold Shift for DRS boost.'
                    : 'GP: Back on the Rosso Corsa Ducati AP 04 0802.',
                );
              }}
              className="flex items-center gap-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 transition-colors border border-red-400/30 px-2.5 py-1 text-[11px] font-mono-tech font-bold text-white shadow cursor-pointer"
              title="Swap Ducati <-> Scuderia F1 Car"
            >
              {vehicleType === 'ducati' ? (
                <>
                  <Bike className="w-3.5 h-3.5" />
                  <span>DUCATI · AP 04 0802</span>
                </>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5" />
                  <span>SCUDERIA F1</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Top-Center: GP Race Engineer Radio Toast */}
        <div className="hidden md:flex flex-1 justify-center px-2">
          {gpRadioMessage && (
            <div
              key={gpRadioId}
              className="max-w-lg rounded-xl bg-slate-950/85 backdrop-blur-md border border-red-500/40 px-4 py-2 shadow-xl flex items-center gap-2.5 animate-fade-in"
            >
              <Radio className="w-4 h-4 text-red-500 shrink-0 animate-pulse" />
              <p className="text-xs font-mono-tech text-slate-100 leading-snug">
                {gpRadioMessage}
              </p>
            </div>
          )}
        </div>

        {/* Top-Right: 2D CV Mode, Lighting Toggle & Audio */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiChime();
              setViewMode('2d');
            }}
            className="flex items-center gap-1.5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 transition-colors px-3.5 py-2 text-xs sm:text-sm font-display font-bold shadow-lg cursor-pointer"
          >
            <FileText className="w-4 h-4 text-red-600" />
            <span>2D CV Mode</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              cycleTimeOfDay();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border border-white/15 px-3 py-2 text-xs font-mono-tech text-slate-100 shadow-lg transition-colors cursor-pointer capitalize"
            title="Cycle Day / Sunset / Night"
          >
            {timeOfDay === 'day' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : timeOfDay === 'sunset' ? (
              <Sunset className="w-4 h-4 text-orange-400" />
            ) : (
              <Moon className="w-4 h-4 text-sky-300" />
            )}
            <span className="hidden sm:inline">{timeOfDay}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              toggleAudioMuted();
            }}
            aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-xl bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border border-white/15 p-2 text-slate-100 shadow-lg transition-colors cursor-pointer"
            title={audioMuted ? 'Unmute Engine & SFX' : 'Mute Engine & SFX'}
          >
            {audioMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile GP Radio banner */}
      {gpRadioMessage && (
        <div className="md:hidden mx-auto mt-2 max-w-sm rounded-xl bg-slate-950/85 backdrop-blur-md border border-red-500/40 px-3 py-1.5 shadow-lg flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-red-500 shrink-0 animate-pulse" />
          <p className="text-[11px] font-mono-tech text-slate-100 truncate">
            {gpRadioMessage}
          </p>
        </div>
      )}

      {/* CENTER-BOTTOM PROMPT (Parking Pad / Pit-Box Swap) */}
      <div className="flex flex-col items-center gap-2 my-auto justify-end pb-2">
        {activeLandmark && !openDrawerId && (
          <div className="pointer-events-auto rounded-2xl bg-slate-950/85 backdrop-blur-md border border-white/20 px-4 py-2.5 shadow-2xl flex items-center gap-3">
            <div>
              <div className="text-[11px] font-mono-tech uppercase tracking-wider text-slate-400">
                {activeLandmark.zone}
              </div>
              <div className="text-sm font-display font-bold text-white">
                {activeLandmark.shortLabel}
              </div>
              <div className="mt-1.5 h-1.5 w-36 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(padProgress * 100)}%`,
                    backgroundColor: activeLandmark.accentColor,
                  }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiChime();
                openDrawer(activeLandmark.id);
              }}
              className="rounded-lg bg-white text-slate-950 hover:bg-slate-200 px-3 py-1.5 text-xs font-mono-tech font-bold cursor-pointer"
            >
              OPEN [ENTER]
            </button>
          </div>
        )}

        {pitSwapProgress > 0.03 && !openDrawerId && (
          <div className="rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-400/40 px-4 py-2 shadow-xl">
            <div className="text-xs font-mono-tech text-amber-300 font-bold text-center">
              PIT BOX SWAP · {vehicleType === 'ducati' ? 'DUCATI → SCUDERIA F1' : 'F1 → DUCATI'}
            </div>
            <div className="mt-1.5 h-1.5 w-44 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${Math.round(pitSwapProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Keycap Legend (Desktop) OR Touch Controls (Mobile) */}
        <div className="pointer-events-auto">
          {isTouchDevice ? (
            <div className="flex items-end gap-2">
              <div className="grid grid-cols-3 gap-1.5 bg-slate-950/60 backdrop-blur-md p-2 rounded-2xl border border-white/15">
                <div />
                <button
                  type="button"
                  {...bindTouchKey('forward')}
                  className="w-11 h-11 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  {...bindTouchKey('left')}
                  className="w-11 h-11 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ◀
                </button>
                <button
                  type="button"
                  {...bindTouchKey('backward')}
                  className="w-11 h-11 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▼
                </button>
                <button
                  type="button"
                  {...bindTouchKey('right')}
                  className="w-11 h-11 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▶
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  {...bindTouchKey('boost')}
                  className="px-3.5 py-2.5 rounded-xl bg-red-600/90 active:bg-red-500 text-white font-mono-tech text-xs font-bold shadow"
                >
                  BOOST
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playHorn(vehicleType);
                    shockwaveState.nonce += 1;
                    shockwaveState.x = liveVehiclePose.x;
                    shockwaveState.z = liveVehiclePose.z;
                    cameraBumpState.intensity = Math.max(cameraBumpState.intensity, 0.25);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/90 text-slate-950 font-mono-tech text-xs font-bold"
                >
                  HORN
                </button>
                <button
                  type="button"
                  onClick={() => triggerReset()}
                  className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-white/15 text-slate-200 font-mono-tech text-xs"
                >
                  RESET
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/15 px-3.5 py-2.5 transition-opacity duration-500 ${
                hasDriven ? 'opacity-45 hover:opacity-100' : 'opacity-100'
              }`}
            >
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tech text-slate-200">
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-[11px]">
                    WASD
                  </kbd>
                  <span className="text-slate-400">Drive</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-[11px]">
                    SHIFT
                  </kbd>
                  <span className="text-slate-400">Boost</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-[11px]">
                    SPACE
                  </kbd>
                  <span className="text-slate-400">Drift</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playHorn(vehicleType);
                    shockwaveState.nonce += 1;
                    shockwaveState.x = liveVehiclePose.x;
                    shockwaveState.z = liveVehiclePose.z;
                    cameraBumpState.intensity = Math.max(cameraBumpState.intensity, 0.25);
                  }}
                  className="flex items-center gap-1 text-slate-300 hover:text-amber-300 cursor-pointer"
                  title="Horn & Radial Shockwave (H)"
                >
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-[11px]">
                    H
                  </kbd>
                  <Megaphone className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerReset()}
                  className="flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                  title="Reset to Pulivendula Spawn (R)"
                >
                  <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/20 text-[11px]">
                    R
                  </kbd>
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right: F1 Speedometer + Interactive Island Mini-Map */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          {/* Speedometer + Trap & Volleyball Badges */}
          <div className="rounded-2xl bg-slate-950/80 backdrop-blur-md border border-white/15 px-3.5 py-2.5 shadow-xl min-w-[138px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-tech text-2xl sm:text-3xl font-bold text-white tabular-nums">
                {speedKmh}
              </span>
              <span className="text-[11px] font-mono-tech text-slate-400">KM/H</span>
            </div>

            {/* Boost & Speed Bar */}
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  isBoosting ? 'bg-amber-400' : 'bg-red-600'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((speedKmh / 130) * 100))}%`,
                }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tech text-slate-400">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-red-500" />
                TOP {bestSpeedKmh}
              </span>
              {isBoosting && (
                <span className="flex items-center gap-0.5 text-amber-400 font-bold">
                  <Zap className="w-3 h-3" />
                  DRS
                </span>
              )}
              {volleyballScore > 0 && (
                <span className="flex items-center gap-0.5 text-emerald-400 font-bold">
                  <Trophy className="w-3 h-3" />
                  {volleyballScore}
                </span>
              )}
            </div>
          </div>

          {/* Interactive Island Mini-Map */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-white/15 shadow-xl overflow-hidden">
            {/* Stylized NH-44 circuit lines on mini-map */}
            <svg viewBox="0 0 160 160" className="w-full h-full opacity-45">
              <rect x="76" y="20" width="8" height="120" fill="#94A3B8" rx="2" />
              <rect x="30" y="124" width="100" height="8" fill="#94A3B8" rx="2" />
              <rect x="30" y="30" width="100" height="7" fill="#94A3B8" rx="2" />
              <rect x="30" y="30" width="8" height="102" fill="#94A3B8" rx="2" />
              <rect x="122" y="30" width="8" height="102" fill="#94A3B8" rx="2" />
              <rect x="34" y="88" width="46" height="6" fill="#94A3B8" />
              <rect x="80" y="70" width="46" height="6" fill="#94A3B8" />
            </svg>

            {/* Pit-Box Swap mini-map marker */}
            <button
              type="button"
              onClick={() => {
                requestTeleport([PIT_SWAP_COORDS[0], 0.95, PIT_SWAP_COORDS[1] + 2]);
                triggerGpRadio('GP: Teleported to Pit-Box Vehicle Swap.');
              }}
              onMouseEnter={() => setHoveredMapId('Pit Swap (Ducati ↔ F1)')}
              onMouseLeave={() => setHoveredMapId(null)}
              style={{
                left: mapPct(PIT_SWAP_COORDS[0]),
                top: mapPct(PIT_SWAP_COORDS[1]),
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-amber-400 border border-slate-950 hover:scale-150 transition-transform cursor-pointer"
              title="Teleport to Pit-Box Swap"
            />

            {/* Voxel Bowling Alley mini-map marker */}
            <button
              type="button"
              onClick={() => {
                requestTeleport([BOWLING_CENTER[0] - 8, 0.95, BOWLING_CENTER[1]]);
                triggerGpRadio('GP: Teleported to NH-44 Voxel Bowling Lawn!');
              }}
              onMouseEnter={() => setHoveredMapId('Voxel Bowling')}
              onMouseLeave={() => setHoveredMapId(null)}
              style={{
                left: mapPct(BOWLING_CENTER[0]),
                top: mapPct(BOWLING_CENTER[1]),
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-rose-400 border border-slate-950 hover:scale-150 transition-transform cursor-pointer"
              title="Teleport to Voxel Bowling"
            />

            {/* 10 Clickable Landmark Dots */}
            {LANDMARKS.map((lm) => {
              const visited = discoveredIds.includes(lm.id);
              return (
                <button
                  key={lm.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiChime();
                    requestTeleport([lm.coords[0], 0.95, lm.coords[1]]);
                    triggerGpRadio(`GP: Fast-travelled to ${lm.shortLabel}.`);
                  }}
                  onMouseEnter={() => setHoveredMapId(lm.shortLabel)}
                  onMouseLeave={() => setHoveredMapId(null)}
                  style={{
                    left: mapPct(lm.coords[0]),
                    top: mapPct(lm.coords[1]),
                    backgroundColor: lm.accentColor,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border ${
                    visited ? 'border-white' : 'border-slate-950'
                  } hover:scale-150 transition-transform cursor-pointer shadow`}
                  title={`Teleport to ${lm.shortLabel}`}
                />
              );
            })}

            {/* Live Player Vehicle Dot */}
            <div
              style={{
                left: mapPct(vehicleMapPos[0]),
                top: mapPct(vehicleMapPos[1]),
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white ring-2 ring-red-600 shadow pointer-events-none"
            />

            {/* Mini-map hover label */}
            <div className="absolute bottom-1 left-1.5 right-1.5 text-center pointer-events-none">
              <span className="inline-block px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-mono-tech text-slate-200 truncate max-w-full">
                {hoveredMapId ?? 'CLICK STOP TO WARP'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
