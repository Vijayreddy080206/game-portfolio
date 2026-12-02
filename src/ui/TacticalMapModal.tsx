import { useMemo, useState } from 'react';
import { Check, Compass, MapPin, Navigation, X } from 'lucide-react';
import { LANDMARKS, type LandmarkItem } from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { TacticalMapView } from './TacticalMapView';
import { soundEngine } from '../engine/SoundEngine';
import { clearDriveInput } from '../engine/inputState';

type MapFilter = 'all' | 'projects' | 'skills' | 'campus';

export function TacticalMapModal() {
  const isMapOpen = useWorldStore((s) => s.isMapOpen);
  const setMapOpen = useWorldStore((s) => s.setMapOpen);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const vehicleMapPos = useWorldStore((s) => s.vehicleMapPos);
  const vehicleMapYaw = useWorldStore((s) => s.vehicleMapYaw);
  const requestTeleport = useWorldStore((s) => s.requestTeleport);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const triggerGpRadio = useWorldStore((s) => s.triggerGpRadio);

  const [filter, setFilter] = useState<MapFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(LANDMARKS[0].id);

  const filteredList = useMemo<LandmarkItem[]>(() => {
    if (filter === 'projects') return LANDMARKS.filter((l) => l.category === 'project');
    if (filter === 'skills') return LANDMARKS.filter((l) => l.category === 'hub');
    if (filter === 'campus') return LANDMARKS.filter((l) => l.category === 'finale');
    return LANDMARKS;
  }, [filter]);

  const filterIds = useMemo(
    () => (filter === 'all' ? null : new Set(filteredList.map((l) => l.id))),
    [filter, filteredList],
  );

  if (!isMapOpen) return null;

  const closeMap = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    clearDriveInput();
    setMapOpen(false);
  };

  const warpTo = (coords: [number, number], label: string) => {
    soundEngine.unlock();
    soundEngine.playUiChime();
    requestTeleport([coords[0], 0.95, coords[1]]);
    triggerGpRadio(`GP: Warped to ${label}.`);
    closeMap();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md pointer-events-auto">
      <div className="relative w-full max-w-5xl max-h-[90vh] rounded-3xl bg-slate-950/92 border border-white/15 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-red-600/20 border border-red-500/35">
              <Compass className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                NH-44 3D Satellite Island Map
              </h2>
              <p className="text-xs font-mono-tech text-slate-400">
                {discoveredIds.length}/{LANDMARKS.length} Landmarks Discovered · Live 3D overhead render · Click any diamond pin or stop to drive there
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All Stops'],
                ['projects', 'Projects'],
                ['skills', 'Skills & Certs'],
                ['campus', 'NIIT Campus'],
              ] as [MapFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono-tech transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-red-600 text-white font-bold'
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={closeMap}
              className="ml-2 rounded-xl p-2 bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer"
              aria-label="Close Tactical Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive 3D Overhead Rendered Map */}
          <div className="lg:col-span-7 p-4 sm:p-6 flex items-center justify-center bg-[#0F2434]/50">
            <div className="w-full max-w-[490px] aspect-square rounded-2xl overflow-hidden border border-white/15 shadow-xl">
              <TacticalMapView
                vehiclePos={vehicleMapPos}
                vehicleYaw={vehicleMapYaw}
                discoveredIds={discoveredIds}
                showLabels={true}
                filterIds={filterIds}
                selectedId={selectedId}
                onSelectLandmark={(id, coords, label) => {
                  setSelectedId(id);
                  warpTo(coords, label);
                }}
                onSelectSpecial={(coords, msg) => {
                  soundEngine.unlock();
                  soundEngine.playUiChime();
                  requestTeleport([coords[0], 0.95, coords[1]]);
                  triggerGpRadio(msg);
                  closeMap();
                }}
              />
            </div>
          </div>

          {/* Right Stop Directory */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-white/10 overflow-y-auto p-4 space-y-2.5">
            {filteredList.map((lm) => {
              const visited = discoveredIds.includes(lm.id);
              const active = selectedId === lm.id;
              return (
                <div
                  key={lm.id}
                  onMouseEnter={() => setSelectedId(lm.id)}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    active
                      ? 'bg-white/10 border-white/25'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono-tech text-slate-400">
                        <MapPin className="w-3 h-3" style={{ color: lm.accentColor }} />
                        <span>{lm.zone}</span>
                        {visited && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-400 ml-1">
                            <Check className="w-3 h-3" />
                            Done
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 text-sm font-display font-bold text-white">
                        {lm.title}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => warpTo(lm.coords, lm.shortLabel)}
                      className="flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-[11px] font-mono-tech font-bold text-white cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Drive Here</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiChime();
                        closeMap();
                        openDrawer(lm.id);
                      }}
                      className="rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-[11px] font-mono-tech text-slate-100 cursor-pointer"
                    >
                      Inspect Details
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
