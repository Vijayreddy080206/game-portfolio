import { useEffect, useRef, useState } from 'react';
import { Flame, FileText, Gauge, Play, Sparkles } from 'lucide-react';
import { useWorldStore } from '../store/useWorldStore';
import { launchControlState } from '../engine/inputState';
import { soundEngine } from '../engine/SoundEngine';

export function LaunchPreloader() {
  const gamePhase = useWorldStore((s) => s.gamePhase);
  const viewMode = useWorldStore((s) => s.viewMode);
  const worldReady = useWorldStore((s) => s.worldReady);
  const loadProgress = useWorldStore((s) => s.loadProgress);
  const vehicleType = useWorldStore((s) => s.vehicleType);
  const triggerLaunchSequence = useWorldStore((s) => s.triggerLaunchSequence);
  const skipPreloaderTo2D = useWorldStore((s) => s.skipPreloaderTo2D);
  const markWorldReady = useWorldStore((s) => s.markWorldReady);

  const [revUi, setRevUi] = useState(0);
  const [revPressed, setRevPressed] = useState(false);
  const prevLightsRef = useRef(0);

  useEffect(() => {
    if (gamePhase !== 'preloader') return;
    const guard = window.setTimeout(() => {
      if (!useWorldStore.getState().worldReady) {
        markWorldReady();
      }
    }, 2600);
    return () => window.clearTimeout(guard);
  }, [gamePhase, markWorldReady]);

  // Smoothly mirror live 3D rev level to the interactive tachometer gauge
  useEffect(() => {
    if (gamePhase !== 'preloader') return;
    let raf = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      if (now - lastTick >= 45) {
        lastTick = now;
        setRevUi(launchControlState.revLevel);
        setRevPressed(launchControlState.revHeld);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [gamePhase]);

  const litCount = worldReady
    ? 5
    : loadProgress >= 80
      ? 4
      : loadProgress >= 60
        ? 3
        : loadProgress >= 40
          ? 2
          : 1;

  useEffect(() => {
    if (gamePhase !== 'preloader') return;
    if (litCount > prevLightsRef.current) {
      prevLightsRef.current = litCount;
      soundEngine.playF1LightBeep(litCount - 1);
    }
  }, [litCount, gamePhase]);

  if (gamePhase !== 'preloader' || viewMode === '2d') return null;

  const minRpm = vehicleType === 'f1' ? 5500 : 1800;
  const maxRpm = vehicleType === 'f1' ? 18000 : 11500;
  const displayRpm = Math.round(minRpm + revUi * (maxRpm - minRpm));

  const handleLaunch = () => {
    soundEngine.unlock();
    triggerLaunchSequence();
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 bg-gradient-to-t from-slate-950/92 via-slate-950/38 to-slate-950/88 pointer-events-auto select-none">
      {/* Top Carbon Telemetry Header + 2D CV Quick Bypass */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 px-3.5 rounded-xl bg-red-600/20 border border-red-500/45 flex items-center gap-2 backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_#EF4444]" />
            <span className="font-mono-tech text-xs font-bold tracking-widest text-white">
              AP 04 0802 · NH-44 TELEMETRY
            </span>
          </div>
          <span className="hidden md:inline text-xs font-mono-tech text-slate-300/85">
            Pulivendula → F1 Figure-8 Circuit → Explorer Sanctuary → NIIT Neemrana
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            skipPreloaderTo2D();
          }}
          className="flex items-center gap-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-950 px-3.5 py-2 text-xs sm:text-sm font-display font-bold shadow-lg transition-transform hover:scale-105 cursor-pointer"
        >
          <FileText className="w-4 h-4 text-red-600" />
          <span>Skip to 2D CV</span>
        </button>
      </div>

      {/* Upper-Center: Iconic 5-Light F1 Race Start Gantry & Island Title */}
      <div className="flex flex-col items-center text-center my-auto pt-2 pb-6">
        <div className="inline-flex items-center gap-2 sm:gap-3 px-5 py-3 rounded-2xl bg-slate-950/90 border border-white/15 shadow-2xl mb-5">
          {[0, 1, 2, 3, 4].map((idx) => {
            const isLit = idx < litCount;
            return (
              <div
                key={idx}
                className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl bg-slate-900 border border-white/10"
              >
                <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-slate-800 border border-white/10" />
                <span
                  className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full transition-all duration-150 ${
                    isLit
                      ? 'bg-red-500 shadow-[0_0_22px_#EF4444,inset_0_0_8px_#FCA5A5]'
                      : 'bg-red-950/60 border border-red-900/40'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
          VIJAY REDDY
          <span className="block text-base sm:text-xl font-mono-tech font-bold text-amber-300 tracking-[0.22em] mt-1.5">
            NH-44 GRAND ISLAND PORTFOLIO
          </span>
        </h1>
        <p className="mt-2.5 max-w-xl text-xs sm:text-sm text-slate-200/90 bg-slate-950/60 backdrop-blur-sm px-4 py-1.5 rounded-full border border-white/10">
          {worldReady
            ? 'All 5 gantry lights lit — rev engine or launch onto the asymmetric island!'
            : `Streaming 260×260 low-poly terrain, foliage & 3D satellite map (${Math.round(loadProgress)}%)...`}
        </p>
      </div>

      {/* Bottom Interactive F1 Pit-Wall Launch & RPM Control Panel */}
      <div className="mx-auto w-full max-w-xl rounded-3xl bg-slate-950/90 backdrop-blur-xl border border-white/18 p-4 sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between text-xs font-mono-tech mb-2">
          <span className="flex items-center gap-1.5 text-slate-300 font-bold">
            <Gauge className="w-4 h-4 text-red-500" />
            {vehicleType === 'f1' ? 'F1 V8 SCREAMER' : 'DUCATI L-TWIN'} · {displayRpm.toLocaleString()} RPM
          </span>
          <span className="text-amber-300 font-bold">
            {worldReady ? 'GRID READY · 100%' : `LOADING ${Math.round(loadProgress)}%`}
          </span>
        </div>

        <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1 h-3 p-1 rounded-xl bg-slate-900 border border-white/10 mb-4">
          {Array.from({ length: 16 }, (_, i) => {
            const threshold = (i + 1) / 16;
            const active = revUi >= threshold - 0.03;
            const colorClass =
              i < 7
                ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]'
                : i < 12
                  ? 'bg-amber-400 shadow-[0_0_8px_#FBBF24]'
                  : 'bg-cyan-400 shadow-[0_0_10px_#22D3EE]';
            return (
              <div
                key={i}
                className={`rounded-sm transition-colors duration-75 ${
                  active ? colorClass : 'bg-slate-800'
                }`}
              />
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              soundEngine.unlock();
              launchControlState.revHeld = true;
            }}
            onPointerUp={() => {
              launchControlState.revHeld = false;
            }}
            onPointerLeave={() => {
              launchControlState.revHeld = false;
            }}
            onPointerCancel={() => {
              launchControlState.revHeld = false;
            }}
            className={`flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3 font-mono-tech text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
              revPressed
                ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.55)] scale-[0.98]'
                : 'bg-white/10 hover:bg-white/18 text-amber-300 border-amber-400/35'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>HOLD TO REV [W / SPACE]</span>
          </button>

          <button
            type="button"
            disabled={!worldReady}
            onClick={handleLaunch}
            className={`flex-1 flex items-center justify-center gap-2 rounded-2xl px-5 py-3 font-display text-sm sm:text-base font-extrabold tracking-wide transition-all ${
              worldReady
                ? 'bg-gradient-to-r from-red-600 via-red-500 to-amber-500 hover:brightness-110 text-white shadow-[0_0_28px_rgba(225,6,0,0.6)] cursor-pointer'
                : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{worldReady ? 'LIGHTS OUT · LAUNCH!' : 'WARMING TIRES...'}</span>
            {worldReady && <Sparkles className="w-4 h-4" />}
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] font-mono-tech text-slate-400">
          Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">ENTER</kbd> to launch straight onto the track · <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">C</kbd> cycles cameras · <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">M</kbd> full map
        </p>
      </div>
    </div>
  );
}
