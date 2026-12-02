import { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Camera,
  Crown,
  FileText,
  Flame,
  Gauge,
  Map as MapIcon,
  Maximize2,
  Megaphone,
  Moon,
  Music,
  Radio,
  RotateCcw,
  Sun,
  Sunset,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { LANDMARKS, TIMELINE_MILESTONES } from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import {
  cameraBumpState,
  driveInput,
  liveVehiclePose,
  shockwaveState,
} from '../engine/inputState';
import { soundEngine } from '../engine/SoundEngine';
import { TacticalMapView } from './TacticalMapView';

function formatLapTime(ms: number | null): string {
  if (ms === null || ms < 0) return '--.--s';
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(2)}s`;
  const mins = Math.floor(totalSec / 60);
  const rem = (totalSec % 60).toFixed(2).padStart(5, '0');
  return `${mins}:${rem}`;
}

export function TelemetryHUD() {
  const gamePhase = useWorldStore((s) => s.gamePhase);
  const viewMode = useWorldStore((s) => s.viewMode);
  const vehicleType = useWorldStore((s) => s.vehicleType);
  const liveryMode = useWorldStore((s) => s.liveryMode);
  const lotusUnlocked = useWorldStore((s) => s.lotusUnlocked);
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const speedKmh = useWorldStore((s) => s.speedKmh);
  const bestSpeedKmh = useWorldStore((s) => s.bestSpeedKmh);
  const rpm = useWorldStore((s) => s.rpm);
  const gear = useWorldStore((s) => s.gear);
  const isBoosting = useWorldStore((s) => s.isBoosting);
  const isBoostPadActive = useWorldStore((s) => s.isBoostPadActive);
  const inWater = useWorldStore((s) => s.inWater);
  const activeZone = useWorldStore((s) => s.activeZone);
  const activePadId = useWorldStore((s) => s.activePadId);
  const padProgress = useWorldStore((s) => s.padProgress);
  const pitSwapProgress = useWorldStore((s) => s.pitSwapProgress);
  const openDrawerId = useWorldStore((s) => s.openDrawerId);
  const isMapOpen = useWorldStore((s) => s.isMapOpen);
  const gpRadioMessage = useWorldStore((s) => s.gpRadioMessage);
  const gpRadioId = useWorldStore((s) => s.gpRadioId);
  const volleyballScore = useWorldStore((s) => s.volleyballScore);
  const collectedTrophies = useWorldStore((s) => s.collectedTrophies);
  const activeTimelineIndex = useWorldStore((s) => s.activeTimelineIndex);
  const lapActive = useWorldStore((s) => s.lapActive);
  const lapElapsedMs = useWorldStore((s) => s.lapElapsedMs);
  const currentSector = useWorldStore((s) => s.currentSector);
  const bestLapMs = useWorldStore((s) => s.bestLapMs);
  const lastSplitToast = useWorldStore((s) => s.lastSplitToast);
  const audioMuted = useWorldStore((s) => s.audioMuted);
  const musicEnabled = useWorldStore((s) => s.musicEnabled);
  const sfxEnabled = useWorldStore((s) => s.sfxEnabled);
  const hasDriven = useWorldStore((s) => s.hasDriven);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const vehicleMapPos = useWorldStore((s) => s.vehicleMapPos);
  const vehicleMapYaw = useWorldStore((s) => s.vehicleMapYaw);

  const setViewMode = useWorldStore((s) => s.setViewMode);
  const toggleVehicleType = useWorldStore((s) => s.toggleVehicleType);
  const toggleLiveryMode = useWorldStore((s) => s.toggleLiveryMode);
  const cycleCameraMode = useWorldStore((s) => s.cycleCameraMode);
  const cycleTimeOfDay = useWorldStore((s) => s.cycleTimeOfDay);
  const toggleAudioMuted = useWorldStore((s) => s.toggleAudioMuted);
  const toggleMusicEnabled = useWorldStore((s) => s.toggleMusicEnabled);
  const toggleSfxEnabled = useWorldStore((s) => s.toggleSfxEnabled);
  const setMapOpen = useWorldStore((s) => s.setMapOpen);
  const triggerReset = useWorldStore((s) => s.triggerReset);
  const requestTeleport = useWorldStore((s) => s.requestTeleport);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const clearGpRadio = useWorldStore((s) => s.clearGpRadio);
  const clearSplitToast = useWorldStore((s) => s.clearSplitToast);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);
  const markDriven = useWorldStore((s) => s.markDriven);

  const [hoveredMapLabel, setHoveredMapLabel] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const soundMenuRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!soundMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (soundMenuRef.current && !soundMenuRef.current.contains(e.target as Node)) {
        setSoundMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [soundMenuOpen]);

  useEffect(() => {
    if (!gpRadioMessage) return;
    const timer = window.setTimeout(() => {
      clearGpRadio();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [gpRadioMessage, gpRadioId, clearGpRadio]);

  useEffect(() => {
    if (!lastSplitToast) return;
    const timer = window.setTimeout(() => {
      clearSplitToast();
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [lastSplitToast, clearSplitToast]);

  if (viewMode === '2d' || gamePhase === 'preloader') return null;

  const activeLandmark = activePadId
    ? LANDMARKS.find((l) => l.id === activePadId)
    : null;
  const activeTimelineNode =
    activeTimelineIndex !== null ? TIMELINE_MILESTONES[activeTimelineIndex] : null;

  const maxRpm = vehicleType === 'f1' ? 18000 : 11500;
  const minRpm = vehicleType === 'f1' ? 5500 : 1800;
  const rpmPct = Math.max(
    0,
    Math.min(100, Math.round(((rpm - minRpm) / (maxRpm - minRpm)) * 100)),
  );

  const camLabel =
    cameraMode === 'chase'
      ? 'Chase Cam'
      : cameraMode === 'orbit'
        ? '360° Orbit'
        : 'Diorama';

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
        {/* Top-Left: Identity, Sector, Vehicle Swap, Camera Switcher, Trophies & Lotus Livery */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-xl bg-slate-950/78 backdrop-blur-md border border-white/15 px-3.5 py-2 shadow-lg">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600 shadow-[0_0_8px_#dc2626]" />
            <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-white">
              VIJAY · NH-44 GRAND ISLAND
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/12 px-2.5 py-1 text-[11px] font-mono-tech text-slate-200">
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
                    ? 'GP: Lotus/Scuderia F1 Car deployed! Hold Shift for DRS boost.'
                    : 'GP: Back on the Ducati AP 04 0802.',
                );
              }}
              className={`flex items-center gap-1.5 rounded-lg transition-colors border px-2.5 py-1 text-[11px] font-mono-tech font-bold text-white shadow cursor-pointer ${
                liveryMode === 'lotus'
                  ? 'bg-amber-500/90 hover:bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-red-600/90 hover:bg-red-500 border-red-400/30'
              }`}
              title="Swap Ducati <-> F1 Car"
            >
              {vehicleType === 'ducati' ? (
                <>
                  <Bike className="w-3.5 h-3.5" />
                  <span>DUCATI · AP 04 0802</span>
                </>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5" />
                  <span>{liveryMode === 'lotus' ? 'LOTUS V8 F1' : 'SCUDERIA F1'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiChime();
                cycleCameraMode();
              }}
              className="flex items-center gap-1 rounded-lg bg-slate-950/78 hover:bg-slate-800 border border-white/15 px-2.5 py-1 text-[11px] font-mono-tech text-cyan-300 shadow cursor-pointer"
              title="Switch Camera Mode (C)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{camLabel} [C]</span>
            </button>

            <div
              className="flex items-center gap-1 rounded-lg bg-slate-950/78 border border-amber-400/30 px-2.5 py-1 text-[11px] font-mono-tech font-bold text-amber-300 shadow"
              title="Find all 8 Golden Cups to unlock Lotus Black & Gold Livery"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{collectedTrophies.length}/8</span>
            </div>

            {lotusUnlocked && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPitSwap();
                  toggleLiveryMode();
                }}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-mono-tech font-bold border shadow cursor-pointer transition-colors ${
                  liveryMode === 'lotus'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-amber-200'
                    : 'bg-slate-950/85 text-amber-300 border-amber-400/40 hover:bg-slate-800'
                }`}
                title="Toggle Championship Black & Gold Livery"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{liveryMode === 'lotus' ? 'BLACK & GOLD' : 'ROSSO CORSA'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Top-Center: Live F1 Lap Timer / Sector Split + GP Radio */}
        <div className="hidden md:flex flex-1 flex-col items-center gap-1.5 px-2">
          {(lapActive || bestLapMs !== null) && (
            <div className="rounded-xl bg-slate-950/86 backdrop-blur-md border border-white/18 px-3.5 py-1.5 shadow-xl flex items-center gap-3 text-xs font-mono-tech">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <Timer className="w-3.5 h-3.5" />
                {lapActive ? formatLapTime(lapElapsedMs) : 'READY'}
              </span>
              <span className="h-3 w-px bg-white/15" />
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((sec) => {
                  const passed = currentSector >= sec;
                  return (
                    <span
                      key={sec}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        passed
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                          : 'bg-white/8 text-slate-400'
                      }`}
                    >
                      S{sec}
                    </span>
                  );
                })}
              </div>
              {bestLapMs !== null && (
                <>
                  <span className="h-3 w-px bg-white/15" />
                  <span className="text-purple-300 font-bold">
                    BEST {formatLapTime(bestLapMs)}
                  </span>
                </>
              )}
            </div>
          )}

          {lastSplitToast && (
            <div
              key={lastSplitToast.id}
              className={`rounded-xl px-3.5 py-1 text-xs font-mono-tech font-bold shadow-lg border ${
                lastSplitToast.status === 'purple'
                  ? 'bg-purple-600/90 text-white border-purple-300'
                  : lastSplitToast.status === 'green'
                    ? 'bg-emerald-600/90 text-white border-emerald-300'
                    : 'bg-amber-500/90 text-slate-950 border-amber-200'
              }`}
            >
              SECTOR {lastSplitToast.sector}: {formatLapTime(lastSplitToast.timeMs)} ·{' '}
              {lastSplitToast.status.toUpperCase()}
            </div>
          )}

          {gpRadioMessage && (
            <div
              key={gpRadioId}
              className="max-w-lg rounded-xl bg-slate-950/88 backdrop-blur-md border border-red-500/40 px-4 py-2 shadow-xl flex items-center gap-2.5"
            >
              <Radio className="w-4 h-4 text-red-500 shrink-0 animate-pulse" />
              <p className="text-xs font-mono-tech text-slate-100 leading-snug">
                {gpRadioMessage}
              </p>
            </div>
          )}
        </div>

        {/* Top-Right: 2D CV Mode, Lighting Cycle & Sound Controls */}
        <div className="pointer-events-auto flex items-center gap-2 relative" ref={soundMenuRef}>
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
              setSoundMenuOpen((o) => !o);
            }}
            aria-label="Audio controls"
            aria-expanded={soundMenuOpen}
            className={`rounded-xl backdrop-blur-md border p-2 shadow-lg transition-colors cursor-pointer ${
              soundMenuOpen
                ? 'bg-slate-800 border-white/30 text-white'
                : 'bg-slate-950/75 hover:bg-slate-900 border-white/15 text-slate-100'
            }`}
            title="Audio & Soundscape Controls"
          >
            {audioMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          {soundMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-slate-950/92 backdrop-blur-xl border border-white/18 p-3 shadow-2xl z-40">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                <span className="text-[11px] font-mono-tech font-bold text-white tracking-wider uppercase">
                  Audio Channels
                </span>
                <span className="text-[9px] font-mono-tech text-emerald-400">
                  TAB-SAFE
                </span>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    toggleAudioMuted();
                  }}
                  className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 bg-white/5 hover:bg-white/10 transition-colors text-xs font-mono-tech text-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {audioMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    Master Audio
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      audioMuted
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {audioMuted ? 'MUTED' : 'ON'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    toggleMusicEnabled();
                  }}
                  className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 bg-white/5 hover:bg-white/10 transition-colors text-xs font-mono-tech text-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Music className="w-3.5 h-3.5 text-amber-400" />
                    Chill Music
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      musicEnabled && !audioMuted
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700/60 text-slate-400'
                    }`}
                  >
                    {musicEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    toggleSfxEnabled();
                  }}
                  className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 bg-white/5 hover:bg-white/10 transition-colors text-xs font-mono-tech text-slate-100 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Wind className="w-3.5 h-3.5 text-cyan-400" />
                    Engine & Nature SFX
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      sfxEnabled && !audioMuted
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700/60 text-slate-400'
                    }`}
                  >
                    {sfxEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <p className="mt-2 pt-2 border-t border-white/10 text-[10px] font-mono-tech text-slate-400 leading-tight">
                Suspends AudioContext instantly when tab loses focus.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile GP Radio & Lap Time */}
      {gpRadioMessage && (
        <div className="md:hidden mx-auto mt-2 max-w-sm rounded-xl bg-slate-950/85 backdrop-blur-md border border-red-500/40 px-3 py-1.5 shadow-lg flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-red-500 shrink-0 animate-pulse" />
          <p className="text-[11px] font-mono-tech text-slate-100 truncate">
            {gpRadioMessage}
          </p>
        </div>
      )}

      {/* CENTER-BOTTOM PROMPT (Parking Pad / Pit-Box Swap / Active Timeline Node) */}
      <div className="flex flex-col items-center gap-2 my-auto justify-end pb-2">
        {activeTimelineNode && !activeLandmark && !openDrawerId && !isMapOpen && (
          <div className="rounded-2xl bg-slate-950/86 backdrop-blur-md border border-cyan-400/35 px-4 py-2 shadow-xl text-center">
            <div className="text-[10px] font-mono-tech font-bold text-cyan-300 uppercase tracking-widest">
              {activeTimelineNode.tag}
            </div>
            <div className="text-sm font-display font-bold text-white">
              {activeTimelineNode.title}
            </div>
            <div className="text-[11px] text-slate-300">{activeTimelineNode.detail}</div>
          </div>
        )}

        {activeLandmark && !openDrawerId && !isMapOpen && (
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

        {pitSwapProgress > 0.03 && !openDrawerId && !isMapOpen && (
          <div className="rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-400/40 px-4 py-2 shadow-xl">
            <div className="text-xs font-mono-tech text-amber-300 font-bold text-center">
              PIT BOX SWAP · {vehicleType === 'ducati' ? 'DUCATI → F1 CAR' : 'F1 → DUCATI'}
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

      {/* BOTTOM BAR: LEFT CLICK-ANYWHERE 3D SATELLITE MAP + KEYCAP STRIP + SPEEDOMETER */}
      <div className="flex items-end justify-between gap-3">
        <div className="pointer-events-auto flex flex-col gap-2">
          {isTouchDevice && (
            <div className="flex items-end gap-2">
              <div className="grid grid-cols-3 gap-1 bg-slate-950/65 backdrop-blur-md p-1.5 rounded-2xl border border-white/15">
                <div />
                <button
                  type="button"
                  {...bindTouchKey('forward')}
                  className="w-10 h-10 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▲
                </button>
                <div />
                <button
                  type="button"
                  {...bindTouchKey('left')}
                  className="w-10 h-10 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ◀
                </button>
                <button
                  type="button"
                  {...bindTouchKey('backward')}
                  className="w-10 h-10 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▼
                </button>
                <button
                  type="button"
                  {...bindTouchKey('right')}
                  className="w-10 h-10 rounded-xl bg-white/15 active:bg-red-600 text-white font-bold flex items-center justify-center"
                >
                  ▶
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  {...bindTouchKey('boost')}
                  className="px-3 py-2 rounded-xl bg-red-600/90 text-white font-mono-tech text-[11px] font-bold"
                >
                  BOOST
                </button>
                <button
                  type="button"
                  onClick={() => triggerReset()}
                  className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/15 text-slate-200 font-mono-tech text-[11px]"
                >
                  RESET
                </button>
              </div>
            </div>
          )}

          {/* Click-Anywhere 220x220 3D Satellite Mini-Map Card */}
          <div
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiChime();
              setMapOpen(true);
            }}
            role="button"
            tabIndex={0}
            aria-label="Open Interactive 3D Satellite Map"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setMapOpen(true);
              }
            }}
            className="w-[178px] sm:w-[224px] rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-white/18 hover:border-cyan-400/50 transition-colors shadow-2xl overflow-hidden flex flex-col cursor-pointer group"
          >
            <div className="px-2.5 py-1.5 border-b border-white/10 flex items-center justify-between bg-slate-900/60">
              <span className="flex items-center gap-1.5 text-[10px] font-mono-tech font-bold text-slate-200 tracking-wider">
                <MapIcon className="w-3 h-3 text-cyan-400" />
                3D SATELLITE MAP
              </span>
              <span className="flex items-center gap-1 rounded bg-white/10 group-hover:bg-white/20 px-1.5 py-0.5 text-[9px] font-mono-tech text-amber-300 font-bold">
                <Maximize2 className="w-2.5 h-2.5" />
                <span>[M]</span>
              </span>
            </div>

            <div className="relative w-full aspect-square">
              <TacticalMapView
                vehiclePos={vehicleMapPos}
                vehicleYaw={vehicleMapYaw}
                discoveredIds={discoveredIds}
                onHoverLabel={setHoveredMapLabel}
                onBackgroundClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiChime();
                  setMapOpen(true);
                }}
                onSelectLandmark={(_id, coords, label) => {
                  soundEngine.unlock();
                  soundEngine.playUiChime();
                  requestTeleport([coords[0], 0.95, coords[1]]);
                  triggerGpRadio(`GP: Warped to ${label}.`);
                }}
                onSelectSpecial={(coords, msg) => {
                  soundEngine.unlock();
                  soundEngine.playUiChime();
                  requestTeleport([coords[0], 0.95, coords[1]]);
                  triggerGpRadio(msg);
                }}
              />
              <div className="absolute bottom-1.5 left-1.5 right-1.5 text-center pointer-events-none z-30">
                <span className="inline-block px-2 py-0.5 rounded-md bg-slate-950/90 border border-white/10 text-[9px] font-mono-tech text-slate-100 truncate max-w-full shadow">
                  {hoveredMapLabel ?? 'CLICK MAP TO EXPAND · ◇ WARP'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Center: Minimal Translucent Keycap Legend (Desktop) */}
        {!isTouchDevice && (
          <div
            className={`pointer-events-auto hidden lg:flex items-center gap-3 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/12 px-3.5 py-2 text-[11px] font-mono-tech text-slate-200 transition-opacity duration-500 ${
              hasDriven ? 'opacity-45 hover:opacity-100' : 'opacity-95'
            }`}
          >
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 mr-1">
                WASD
              </kbd>
              Drive
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 mr-1">
                SHIFT
              </kbd>
              Boost
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 mr-1">
                SPACE
              </kbd>
              Drift
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiChime();
                cycleCameraMode();
              }}
              className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
              title="Cycle Camera Mode (C)"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15">
                C
              </kbd>
              Cam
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
              className="flex items-center gap-1 hover:text-amber-300 cursor-pointer"
              title="Horn & Shockwave (H)"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15">
                H
              </kbd>
              <Megaphone className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer"
              title="Expand Map (M)"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15">
                M
              </kbd>
              Map
            </button>
            <button
              type="button"
              onClick={() => triggerReset()}
              className="flex items-center gap-1 hover:text-white cursor-pointer"
              title="Reset to Spawn (R)"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15">
                R
              </kbd>
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Bottom-Right: Sleek F1 Digital Speedometer + Gearbox & RPM */}
        <div className="pointer-events-auto rounded-2xl bg-slate-950/84 backdrop-blur-xl border border-white/15 px-4 py-3 shadow-2xl min-w-[168px]">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tech text-3xl font-bold text-white tabular-nums">
                {speedKmh}
              </span>
              <span className="text-[11px] font-mono-tech text-slate-400">KM/H</span>
            </div>
            <span className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-[11px] font-mono-tech font-bold text-amber-300">
              G{gear}
            </span>
          </div>

          {/* Live RPM Rev-Bar */}
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${
                inWater
                  ? 'bg-cyan-300'
                  : rpmPct > 84
                    ? 'bg-cyan-400'
                    : isBoostPadActive
                      ? 'bg-cyan-400'
                      : isBoosting
                        ? 'bg-amber-400'
                        : 'bg-red-600'
              }`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono-tech text-slate-400">
            <span>{rpm.toLocaleString()} RPM</span>
            <span>{discoveredIds.length}/{LANDMARKS.length} STOPS</span>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono-tech text-slate-300">
            <span className="flex items-center gap-1">
              <Gauge className="w-3 h-3 text-red-500" />
              TOP {bestSpeedKmh}
            </span>
            {volleyballScore > 0 && (
              <span className="flex items-center gap-0.5 text-emerald-400 font-bold">
                <Trophy className="w-3 h-3" />
                {volleyballScore}
              </span>
            )}
          </div>

          {(inWater || isBoosting || isBoostPadActive) && (
            <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-mono-tech">
              {inWater && (
                <span className="flex items-center gap-0.5 font-bold text-cyan-300">
                  <Waves className="w-3 h-3" />
                  WADING
                </span>
              )}
              {(isBoostPadActive || isBoosting) && (
                <span
                  className={`flex items-center gap-0.5 font-bold ml-auto ${
                    isBoostPadActive ? 'text-cyan-400' : 'text-amber-400'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  {isBoostPadActive ? 'TURBO PAD' : 'DRS BOOST'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
