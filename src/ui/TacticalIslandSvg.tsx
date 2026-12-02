import {
  BOWLING_CENTER,
  DOMINO_CENTER,
  LANDMARKS,
  PIT_SWAP_COORDS,
} from '../data/journeyData';
import {
  BRIDGES,
  ISLAND_SILHOUETTE,
  PULL_OFF_BAYS,
  RIVER_WIDTH,
  ROUNDABOUT_CENTER,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SAMPLED_NETWORK,
} from '../world/islandLayout';

interface TacticalIslandSvgProps {
  vehiclePos: [number, number];
  vehicleYaw: number;
  discoveredIds: string[];
  showLabels?: boolean;
  filterIds?: Set<string> | null;
  selectedId?: string | null;
  onHoverLabel?: (label: string | null) => void;
  onSelectLandmark: (id: string, coords: [number, number], label: string) => void;
  onSelectSpecial: (coords: [number, number], radioMsg: string) => void;
}

const SILHOUETTE_POINTS = ISLAND_SILHOUETTE.map(([x, z]) => `${x},${z}`).join(' ');
const RIVER_PATH = SAMPLED_NETWORK.riverPts
  .map(([x, z], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${z.toFixed(1)}`)
  .join(' ');

const ROAD_PATHS = SAMPLED_NETWORK.curves.map((c) => ({
  id: c.id,
  width: c.width,
  d: c.pts
    .map(([x, z], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${z.toFixed(1)}`)
    .join(' '),
}));

export function TacticalIslandSvg({
  vehiclePos,
  vehicleYaw,
  discoveredIds,
  showLabels = false,
  filterIds = null,
  selectedId = null,
  onHoverLabel,
  onSelectLandmark,
  onSelectSpecial,
}: TacticalIslandSvgProps) {
  const yawDeg = (-vehicleYaw * 180) / Math.PI;

  return (
    <svg viewBox="-90 -90 180 180" className="w-full h-full select-none">
      <defs>
        <clipPath id="islandClip">
          <polygon points={SILHOUETTE_POINTS} />
        </clipPath>
        <linearGradient id="biomeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C98252" />
          <stop offset="28%" stopColor="#88B959" />
          <stop offset="72%" stopColor="#88B959" />
          <stop offset="100%" stopColor="#E29D6B" />
        </linearGradient>
      </defs>

      {/* Ocean backdrop */}
      <rect x="-90" y="-90" width="180" height="180" fill="#173A52" />

      {/* Sculpted Island Multi-Biome Landmass */}
      <g clipPath="url(#islandClip)">
        <rect x="-90" y="-90" width="180" height="180" fill="url(#biomeGrad)" opacity="0.86" />
        {/* NIIT Campus green patch */}
        <rect x="-22" y="-78" width="54" height="28" rx="6" fill="#78B452" opacity="0.7" />
        {/* Winding Turquoise River Canal */}
        <path
          d={RIVER_PATH}
          fill="none"
          stroke="#C9B288"
          strokeWidth={RIVER_WIDTH + 3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={RIVER_PATH}
          fill="none"
          stroke="#4EC3E0"
          strokeWidth={RIVER_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Island shoreline outline */}
      <polygon
        points={SILHOUETTE_POINTS}
        fill="none"
        stroke="#9CE3F2"
        strokeWidth="1.4"
        opacity="0.75"
      />

      {/* Dedicated Stone Pull-Off Bays */}
      {PULL_OFF_BAYS.map((b) => (
        <rect
          key={b.id}
          x={b.x - b.w * 0.5}
          y={b.z - b.d * 0.5}
          width={b.w}
          height={b.d}
          rx="1.5"
          fill="#64748B"
        />
      ))}

      {/* Curved NH-44 Road Ribbons & Roundabout */}
      {ROAD_PATHS.map((r) => (
        <path
          key={r.id}
          d={r.d}
          fill="none"
          stroke="#334155"
          strokeWidth={r.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle
        cx={ROUNDABOUT_CENTER[0]}
        cy={ROUNDABOUT_CENTER[1]}
        r={(ROUNDABOUT_INNER_R + ROUNDABOUT_OUTER_R) * 0.5}
        fill="none"
        stroke="#334155"
        strokeWidth={ROUNDABOUT_OUTER_R - ROUNDABOUT_INNER_R}
      />

      {/* Center dashed guide lines */}
      {ROAD_PATHS.map((r) => (
        <path
          key={`${r.id}-dash`}
          d={r.d}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="0.7"
          strokeDasharray="2.5 2.5"
          opacity="0.45"
        />
      ))}

      {/* 2 Arched River Bridges */}
      {BRIDGES.map((br) => (
        <g key={br.id} transform={`translate(${br.x}, ${br.z})`}>
          <rect
            x={-br.width * 0.5}
            y={-br.length * 0.5}
            width={br.width}
            height={br.length}
            rx="1"
            fill="#64748B"
            stroke="#F8FAFC"
            strokeWidth="0.7"
          />
        </g>
      ))}

      {/* Pit-Box Swap Marker (Gold Diamond) */}
      <g
        role="button"
        aria-label="Teleport to Pit-Box Swap"
        transform={`translate(${PIT_SWAP_COORDS[0]}, ${PIT_SWAP_COORDS[1]})`}
        className="cursor-pointer"
        onMouseEnter={() => onHoverLabel?.('Pit Swap (Ducati ↔ F1)')}
        onMouseLeave={() => onHoverLabel?.(null)}
        onClick={() =>
          onSelectSpecial(
            [PIT_SWAP_COORDS[0], PIT_SWAP_COORDS[1]],
            'GP: Warped to Scuderia Pit-Box Swap.',
          )
        }
      >
        <title>Pit Swap (Ducati ↔ F1)</title>
        <rect
          x="-3.6"
          y="-3.6"
          width="7.2"
          height="7.2"
          transform="rotate(45)"
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
      </g>

      {/* Bowling & Dominoes Playground Marker */}
      <g
        role="button"
        aria-label="Teleport to Bowling and Dominoes Playground"
        transform={`translate(${BOWLING_CENTER[0]}, ${(BOWLING_CENTER[1] + DOMINO_CENTER[1]) * 0.5})`}
        className="cursor-pointer"
        onMouseEnter={() => onHoverLabel?.('Bowling & Dominoes')}
        onMouseLeave={() => onHoverLabel?.(null)}
        onClick={() =>
          onSelectSpecial(
            [BOWLING_CENTER[0] - 8, BOWLING_CENTER[1]],
            'GP: Warped to NH-44 Bowling & Dominoes Plaza!',
          )
        }
      >
        <title>Bowling & Dominoes Playground</title>
        <rect
          x="-3.4"
          y="-3.4"
          width="6.8"
          height="6.8"
          rx="1.5"
          fill="#FB7185"
          stroke="#0F172A"
          strokeWidth="1.2"
        />
        {showLabels && (
          <text
            x="0"
            y="-6"
            textAnchor="middle"
            fill="#FFE4E6"
            fontSize="4.6"
            fontWeight="bold"
            fontFamily="JetBrains Mono, monospace"
          >
            PLAYGROUND
          </text>
        )}
      </g>

      {/* 10 Color-Coded Landmark Pins */}
      {LANDMARKS.map((lm) => {
        const isVisited = discoveredIds.includes(lm.id);
        const isDimmed = filterIds && !filterIds.has(lm.id);
        const isSelected = selectedId === lm.id;
        return (
          <g
            key={lm.id}
            role="button"
            aria-label={`Teleport to ${lm.shortLabel}`}
            transform={`translate(${lm.coords[0]}, ${lm.coords[1]})`}
            className="cursor-pointer"
            opacity={isDimmed ? 0.28 : 1}
            onMouseEnter={() => onHoverLabel?.(`${lm.shortLabel} · ${lm.zone}`)}
            onMouseLeave={() => onHoverLabel?.(null)}
            onClick={() => onSelectLandmark(lm.id, lm.coords, lm.shortLabel)}
          >
            <title>{`${lm.shortLabel} · ${lm.zone}`}</title>
            {isSelected && (
              <circle r="7.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />
            )}
            <circle
              r={showLabels ? 4.8 : 4.4}
              fill={lm.accentColor}
              stroke={isVisited ? '#4ADE80' : '#0F172A'}
              strokeWidth={isVisited ? 1.5 : 1.2}
            />
            {isVisited ? (
              <path
                d="M -1.8 0 L -0.4 1.5 L 2.0 -1.6"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            ) : (
              <circle r="1.4" fill="#FFFFFF" />
            )}
            {showLabels && (
              <text
                x="0"
                y="-6.8"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="4.8"
                fontWeight="700"
                fontFamily="Space Grotesk, sans-serif"
                stroke="#0F172A"
                strokeWidth="1.4"
                paintOrder="stroke"
              >
                {lm.shortLabel}
              </text>
            )}
          </g>
        );
      })}

      {/* Live Rotating Directional Player Arrow + Radar Pulse */}
      <g transform={`translate(${vehiclePos[0]}, ${vehiclePos[1]}) rotate(${yawDeg})`}>
        <circle r="7.2" fill="#EF4444" opacity="0.22" />
        <polygon
          points="0,-5.8 4.4,4.4 0,2.2 -4.4,4.4"
          fill="#FFFFFF"
          stroke="#DC2626"
          strokeWidth="1.3"
        />
      </g>
    </svg>
  );
}
