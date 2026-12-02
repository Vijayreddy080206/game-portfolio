import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import {
  BOWLING_CENTER,
  DOMINO_CENTER,
  DRIFT_SKIDPAD_CENTER,
  LANDMARKS,
  NEURAL_MATRIX_CENTER,
  PIT_SWAP_COORDS,
} from '../data/journeyData';
import { F1_OVERPASS, MAP_EXTENT } from '../world/islandLayout';
import { useWorldStore } from '../store/useWorldStore';
import { liveTelemetry } from '../store/liveTelemetry';

interface TacticalMapViewProps {
  discoveredIds: string[];
  showLabels?: boolean;
  filterIds?: Set<string> | null;
  selectedId?: string | null;
  onHoverLabel?: (label: string | null) => void;
  onSelectLandmark: (id: string, coords: [number, number], label: string) => void;
  onSelectSpecial: (coords: [number, number], radioMsg: string) => void;
  onBackgroundClick?: () => void;
}

function toPctX(x: number): number {
  return Math.max(2, Math.min(98, ((x + MAP_EXTENT) / (MAP_EXTENT * 2)) * 100));
}

function toPctY(z: number): number {
  return Math.max(2, Math.min(98, ((z + MAP_EXTENT) / (MAP_EXTENT * 2)) * 100));
}

export function TacticalMapView({
  discoveredIds,
  showLabels = false,
  filterIds = null,
  selectedId = null,
  onHoverLabel,
  onSelectLandmark,
  onSelectSpecial,
  onBackgroundClick,
}: TacticalMapViewProps) {
  const mapSnapshotUrl = useWorldStore((s) => s.mapSnapshotUrl);
  const markerRef = useRef<HTMLDivElement>(null);
  const chevronSvgRef = useRef<SVGSVGElement>(null);

  const playgroundX = BOWLING_CENTER[0];
  const playgroundZ = (BOWLING_CENTER[1] + DOMINO_CENTER[1]) * 0.5;

  // Throttled 18Hz DOM-mutated player tracker (zero React state re-renders!)
  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;

    const syncMarker = (now: number) => {
      if (now - lastDraw >= 55) {
        lastDraw = now;
        if (markerRef.current) {
          markerRef.current.style.left = `${toPctX(liveTelemetry.x)}%`;
          markerRef.current.style.top = `${toPctY(liveTelemetry.z)}%`;
        }
        if (chevronSvgRef.current) {
          const yawDeg = (-liveTelemetry.yaw * 180) / Math.PI;
          chevronSvgRef.current.style.transform = `rotate(${yawDeg}deg)`;
        }
      }
      raf = window.requestAnimationFrame(syncMarker);
    };

    raf = window.requestAnimationFrame(syncMarker);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      onClick={() => onBackgroundClick?.()}
      className="relative w-full h-full bg-[#165A8A] overflow-hidden select-none"
    >
      {/* Real 1536x1536 Top-Down 3D Orthographic World Capture */}
      {mapSnapshotUrl ? (
        <img
          src={mapSnapshotUrl}
          alt="NH-44 3D Island Overhead Map"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1b5f86] to-[#123d5a]">
          <span className="text-[10px] font-mono-tech text-cyan-100/80 tracking-wider animate-pulse">
            CAPTURING 3D MAP...
          </span>
        </div>
      )}

      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_24px_rgba(8,15,28,0.45)]" />

      {/* Pit-Box Swap Diamond Pin */}
      <button
        type="button"
        aria-label="Teleport to Pit-Box Swap"
        title="Pit Swap (Ducati <-> F1)"
        onMouseEnter={() => onHoverLabel?.('Pit Swap (Ducati <-> F1)')}
        onMouseLeave={() => onHoverLabel?.(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectSpecial(
            [PIT_SWAP_COORDS[0], PIT_SWAP_COORDS[1]],
            'GP: Warped to Scuderia Pit-Box Swap.',
          );
        }}
        style={{
          left: `${toPctX(PIT_SWAP_COORDS[0])}%`,
          top: `${toPctY(PIT_SWAP_COORDS[1])}%`,
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
      >
        <span
          className={`block ${
            showLabels ? 'w-4 h-4' : 'w-2.5 h-2.5'
          } rotate-45 bg-amber-300 border-2 border-slate-950 shadow-[0_0_8px_#FACC15] transition-transform group-hover:scale-125`}
        />
      </button>

      {/* Bowling & Dominoes Diamond Pin */}
      <button
        type="button"
        aria-label="Teleport to Bowling and Dominoes Playground"
        title="Bowling & Dominoes Playground"
        onMouseEnter={() => onHoverLabel?.('Bowling & Dominoes')}
        onMouseLeave={() => onHoverLabel?.(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectSpecial(
            [BOWLING_CENTER[0] - 8, BOWLING_CENTER[1]],
            'GP: Warped to SE Sanctuary Bowling & Dominoes Plaza!',
          );
        }}
        style={{
          left: `${toPctX(playgroundX)}%`,
          top: `${toPctY(playgroundZ)}%`,
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
      >
        <span
          className={`block ${
            showLabels ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'
          } rotate-45 bg-rose-400 border-2 border-slate-950 shadow-[0_0_8px_#FB7185] transition-transform group-hover:scale-125`}
        />
        {showLabels && (
          <span className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 px-1.5 py-0.5 rounded bg-slate-950/90 border border-rose-400/50 text-[9px] font-mono-tech font-bold text-rose-100 whitespace-nowrap shadow">
            PLAYGROUND
          </span>
        )}
      </button>

      {/* 10 Diamond Waypoint Markers (◇) */}
      {LANDMARKS.map((lm) => {
        const isVisited = discoveredIds.includes(lm.id);
        const isDimmed = filterIds !== null && !filterIds.has(lm.id);
        const isSelected = selectedId === lm.id;

        return (
          <button
            key={lm.id}
            type="button"
            aria-label={`Teleport to ${lm.shortLabel}`}
            title={`${lm.shortLabel} · ${lm.zone}`}
            onMouseEnter={() => onHoverLabel?.(`${lm.shortLabel} · ${lm.zone}`)}
            onMouseLeave={() => onHoverLabel?.(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectLandmark(lm.id, lm.coords, lm.shortLabel);
            }}
            style={{
              left: `${toPctX(lm.coords[0])}%`,
              top: `${toPctY(lm.coords[1])}%`,
              opacity: isDimmed ? 0.25 : 1,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 group cursor-pointer focus:outline-none transition-opacity"
          >
            <span
              style={{
                borderColor: lm.accentColor,
                boxShadow: `0 0 ${isSelected ? '14px' : '8px'} ${lm.accentColor}`,
              }}
              className={`absolute inset-0 -m-1 rotate-45 rounded-[2px] border-2 ${
                isSelected ? 'scale-125 opacity-100' : 'opacity-80 group-hover:scale-115'
              } transition-transform pointer-events-none`}
            />

            <span
              className={`relative flex items-center justify-center ${
                showLabels ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'
              } rotate-45 bg-white border-[1.5px] ${
                isVisited ? 'border-emerald-500' : 'border-slate-950'
              } shadow-md transition-transform group-hover:scale-125`}
            >
              {isVisited && showLabels && (
                <Check className="w-2.5 h-2.5 -rotate-45 text-emerald-600 stroke-[3]" />
              )}
            </span>

            {showLabels && (
              <span
                style={{ borderColor: lm.accentColor }}
                className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 px-1.5 py-0.5 rounded bg-slate-950/90 border text-[10px] font-display font-bold text-white whitespace-nowrap shadow-lg pointer-events-none"
              >
                {lm.shortLabel}
              </span>
            )}
          </button>
        );
      })}

      {/* Expanded Map Circuit & Tech Island Pins */}
      {showLabels && (
        <>
          <button
            type="button"
            aria-label="Teleport to F1 Overpass Flyover"
            title="Grand F1 Overpass Flyover"
            onMouseEnter={() => onHoverLabel?.('Grand F1 Figure-8 Overpass')}
            onMouseLeave={() => onHoverLabel?.(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSpecial(
                [-14, F1_OVERPASS.z],
                'GP: Warped to the F1 Overpass Flyover east entry — floor it!',
              );
            }}
            style={{
              left: `${toPctX(F1_OVERPASS.x)}%`,
              top: `${toPctY(F1_OVERPASS.z)}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
          >
            <span className="block w-3.5 h-3.5 rotate-45 bg-red-500 border-2 border-white shadow-[0_0_8px_#EF4444] transition-transform group-hover:scale-125" />
            <span className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 px-1.5 py-0.5 rounded bg-slate-950/90 border border-red-400/50 text-[9px] font-mono-tech font-bold text-red-100 whitespace-nowrap shadow">
              F1 OVERPASS
            </span>
          </button>

          <button
            type="button"
            aria-label="Teleport to Drift Skidpad"
            title="F1 Drift Skidpad"
            onMouseEnter={() => onHoverLabel?.('F1 Drift Skidpad')}
            onMouseLeave={() => onHoverLabel?.(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSpecial(
                [DRIFT_SKIDPAD_CENTER[0], DRIFT_SKIDPAD_CENTER[1]],
                'GP: Warped to the F1 Drift Skidpad — hit SPACE & pull doughnuts!',
              );
            }}
            style={{
              left: `${toPctX(DRIFT_SKIDPAD_CENTER[0])}%`,
              top: `${toPctY(DRIFT_SKIDPAD_CENTER[1])}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
          >
            <span className="block w-3.5 h-3.5 rotate-45 bg-orange-400 border-2 border-slate-950 shadow-[0_0_8px_#FB923C] transition-transform group-hover:scale-125" />
            <span className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 px-1.5 py-0.5 rounded bg-slate-950/90 border border-orange-400/50 text-[9px] font-mono-tech font-bold text-orange-100 whitespace-nowrap shadow">
              SKIDPAD
            </span>
          </button>

          <button
            type="button"
            aria-label="Teleport to Neural Pulse Matrix"
            title="5x5 Neural Pulse Floor Matrix"
            onMouseEnter={() => onHoverLabel?.('Neural Pulse Matrix')}
            onMouseLeave={() => onHoverLabel?.(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSpecial(
                [NEURAL_MATRIX_CENTER[0], NEURAL_MATRIX_CENTER[1]],
                'GP: Warped onto the 5x5 Neural Pulse Matrix on East Tech Island!',
              );
            }}
            style={{
              left: `${toPctX(NEURAL_MATRIX_CENTER[0])}%`,
              top: `${toPctY(NEURAL_MATRIX_CENTER[1])}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
          >
            <span className="block w-3.5 h-3.5 rotate-45 bg-cyan-400 border-2 border-slate-950 shadow-[0_0_8px_#22D3EE] transition-transform group-hover:scale-125" />
          </button>
        </>
      )}

      {/* Live Rotating DOM-Driven Player Vehicle Marker */}
      <div
        ref={markerRef}
        style={{
          left: `${toPctX(liveTelemetry.x)}%`,
          top: `${toPctY(liveTelemetry.z)}%`,
        }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none"
      >
        <span className="absolute -inset-2.5 rounded-full bg-red-500/30 animate-ping" />
        <span className="absolute -inset-1.5 rounded-full bg-red-500/25 border border-white/60" />
        <svg
          ref={chevronSvgRef}
          width={showLabels ? 20 : 16}
          height={showLabels ? 20 : 16}
          viewBox="-10 -10 20 20"
          style={{ transform: `rotate(${(-liveTelemetry.yaw * 180) / Math.PI}deg)` }}
          className="relative drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
        >
          <polygon
            points="0,-8 6,6 0,3 -6,6"
            fill="#EF4444"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
