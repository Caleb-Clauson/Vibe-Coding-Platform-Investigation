import { memo, useMemo } from 'react';
import type { Measurement } from '../types';
import type { MapPoint } from '../lib/signalEstimate';
import { HEAT_CELL_STEP, buildHeatCells } from '../lib/heatmapGrid';
import { WIFI_THRESHOLDS } from '../lib/wifiAnalysis';
import { ROOM_LABELS, WALLS } from './floorLayout';
import { extenderHeatColor } from './extenderHeatColor';
import type { ExtenderRecommendation } from '../lib/extenderPlacement';

const EXTENDER_ACCENT = '#0d9488';
const EXTENDER_ACCENT_DARK = '#0f766e';

const WIDTH = 1000;
const HEIGHT = 780;
const PADDING = 20;
const BUILDING_BOTTOM = 572;
const WALL_WIDTH = 8;
const LABEL_HEIGHT = 34;
const LABEL_CHAR_WIDTH = 15;
const EXTENDER_RADIUS = 16;
const HOVERED_EXTENDER_RADIUS = 20;
const COVERAGE_RADIUS_UNITS = 22;

function toPixel(point: MapPoint) {
  return {
    cx: PADDING + (point.x / 100) * (WIDTH - PADDING * 2),
    cy: PADDING + (point.y / 100) * (HEIGHT - PADDING * 2),
  };
}

export function extenderMarkerPosition(point: MapPoint): { left: string; top: string } {
  const { cx, cy } = toPixel(point);
  return { left: `${(cx / WIDTH) * 100}%`, top: `${(cy / HEIGHT) * 100}%` };
}

interface ExtenderMapProps {
  measurements: readonly Measurement[];
  recommendations: readonly ExtenderRecommendation[];
  hoveredId: string | null;
  onHover: (id: string | null) => void;
}

export function ExtenderMap({ measurements, recommendations, hoveredId, onHover }: ExtenderMapProps) {
  return (
    <svg
      className="floor-map"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Floor map showing recommended Wi-Fi extender placements over weak coverage areas"
    >
      <defs>
        <filter id="heat-blur-ext" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <pattern id="lot-lines-ext" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M0 56 L28 0" stroke="#ffffff" strokeWidth="5" />
        </pattern>
        <radialGradient id="extender-coverage" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={EXTENDER_ACCENT} stopOpacity="0.22" />
          <stop offset="100%" stopColor={EXTENDER_ACCENT} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x={PADDING} y={PADDING} width={WIDTH - PADDING * 2} height={BUILDING_BOTTOM - PADDING} fill="#eef6f6" />
      <rect x={PADDING} y={BUILDING_BOTTOM} width={WIDTH - PADDING * 2} height={HEIGHT - BUILDING_BOTTOM - PADDING} fill="#5b7a7a" />

      <WeakHeatLayer measurements={measurements} />

      <g aria-hidden="true" pointerEvents="none" stroke="#ffffff" strokeWidth={WALL_WIDTH} strokeLinecap="square">
        {WALLS.map((wall) => {
          const start = toPixel({ x: wall.x1, y: wall.y1 });
          const end = toPixel({ x: wall.x2, y: wall.y2 });
          return <line key={`${wall.x1}-${wall.y1}-${wall.x2}-${wall.y2}`} x1={start.cx} y1={start.cy} x2={end.cx} y2={end.cy} />;
        })}
      </g>

      <rect x={PADDING} y={BUILDING_BOTTOM} width={WIDTH - PADDING * 2} height={HEIGHT - BUILDING_BOTTOM - PADDING} fill="url(#lot-lines-ext)" opacity={0.7} pointerEvents="none" />
      <rect x={PADDING} y={PADDING} width={WIDTH - PADDING * 2} height={BUILDING_BOTTOM - PADDING} fill="none" stroke="#134e4a" strokeWidth="6" pointerEvents="none" />
      <line x1={PADDING} y1={BUILDING_BOTTOM} x2={WIDTH - PADDING} y2={BUILDING_BOTTOM} stroke="#134e4a" strokeWidth="6" pointerEvents="none" />

      <g aria-hidden="true" pointerEvents="none">
        {ROOM_LABELS.map((room) => {
          const { cx, cy } = toPixel(room);
          const width = room.text.length * LABEL_CHAR_WIDTH + 24;
          return (
            <g key={room.text}>
              <rect x={cx + 8} y={cy + 8} width={width} height={LABEL_HEIGHT} rx={6} fill="#ffffff" opacity={0.92} />
              <text x={cx + 20} y={cy + 8 + LABEL_HEIGHT / 2} dominantBaseline="central" fontSize="18" fontWeight="700" fill="#0f172a">
                {room.text}
              </text>
            </g>
          );
        })}
      </g>

      <g pointerEvents="none" aria-hidden="true">
        {recommendations.map((rec) => {
          const { cx, cy } = toPixel(rec.point);
          const pixelRadius = (COVERAGE_RADIUS_UNITS / 100) * (WIDTH - PADDING * 2);
          return (
            <circle
              key={`coverage-${rec.id}`}
              cx={cx}
              cy={cy}
              r={pixelRadius}
              fill="url(#extender-coverage)"
            />
          );
        })}
      </g>

      {recommendations.map((rec) => {
        const { cx, cy } = toPixel(rec.point);
        const isHovered = rec.id === hoveredId;
        const radius = isHovered ? HOVERED_EXTENDER_RADIUS : EXTENDER_RADIUS;
        return (
          <g
            key={rec.id}
            onPointerEnter={() => onHover(rec.id)}
            onPointerLeave={() => onHover(null)}
          >
            <title>Extender spot {rec.id.replace('ext-', '#')}: current {rec.signalDbm} dBm, ~{rec.estimatedLiftDb} dB lift</title>
            <circle cx={cx} cy={cy} r={radius + 5} fill={EXTENDER_ACCENT} opacity={0.2} />
            <circle cx={cx} cy={cy} r={radius} fill={EXTENDER_ACCENT_DARK} stroke="#ffffff" strokeWidth="4" />
            <text x={cx} y={cy} dominantBaseline="central" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff" pointerEvents="none">
              {rec.id.replace('ext-', '#')}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const WeakHeatLayer = memo(function WeakHeatLayer({ measurements }: { measurements: readonly Measurement[] }) {
  const cells = useMemo(() => buildHeatCells(measurements), [measurements]);
  const cellWidth = ((WIDTH - PADDING * 2) * HEAT_CELL_STEP) / 100;
  const cellHeight = ((HEIGHT - PADDING * 2) * HEAT_CELL_STEP) / 100;

  return (
    <g aria-hidden="true" pointerEvents="none" filter="url(#heat-blur-ext)" opacity={0.85}>
      {cells.map((cell) => {
        const { cx, cy } = toPixel(cell);
        const dim = cell.signalDbm < WIFI_THRESHOLDS.weakIndoorDbm ? 1 : 0.32;
        return (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cx - cellWidth / 2}
            y={cy - cellHeight / 2}
            width={cellWidth}
            height={cellHeight}
            fill={extenderHeatColor(cell.signalDbm)}
            opacity={dim}
          />
        );
      })}
    </g>
  );
});
