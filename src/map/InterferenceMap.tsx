import { memo } from 'react';
import type { Measurement } from '../types';
import type { MapPoint } from '../lib/signalEstimate';
import { ROOM_LABELS } from './floorLayout';
import type { Obstacle, ObstacleMaterial } from '../lib/interferenceAnalysis';
import { MATERIAL_LABELS } from '../lib/interferenceAnalysis';

const WIDTH = 1000;
const HEIGHT = 780;
const PADDING = 20;
const BUILDING_BOTTOM = 572;
const LABEL_HEIGHT = 34;
const LABEL_CHAR_WIDTH = 15;

const MATERIAL_COLOR: Record<ObstacleMaterial, string> = {
  drywall: '#d97706',
  concrete: '#7c2d12',
  brick: '#9a3412',
  metal: '#475569',
  glass: '#0ea5e9',
  appliance: '#b42318',
};

function toPixel(point: MapPoint) {
  return {
    cx: PADDING + (point.x / 100) * (WIDTH - PADDING * 2),
    cy: PADDING + (point.y / 100) * (HEIGHT - PADDING * 2),
  };
}

export function obstacleMarkerPosition(point: MapPoint): { left: string; top: string } {
  const { cx, cy } = toPixel(point);
  return { left: `${(cx / WIDTH) * 100}%`, top: `${(cy / HEIGHT) * 100}%` };
}

interface InterferenceMapProps {
  measurements: readonly Measurement[];
  obstacles: readonly Obstacle[];
  hoveredId: string | null;
  onHover: (id: string | null) => void;
}

export function InterferenceMap({ measurements, obstacles, hoveredId, onHover }: InterferenceMapProps) {
  return (
    <svg
      className="floor-map"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Floor map showing potential Wi-Fi interference sources such as walls, appliances, and metal shelving"
    >
      <defs>
        <pattern id="lot-lines-int" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M0 56 L28 0" stroke="#ffffff" strokeWidth="5" />
        </pattern>
        <pattern id="appliance-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#b42318" opacity="0.18" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#b42318" strokeWidth="2" opacity="0.6" />
        </pattern>
        <pattern id="metal-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#475569" opacity="0.14" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#475569" strokeWidth="2" opacity="0.55" />
        </pattern>
        <pattern id="concrete-hatch" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#7c2d12" opacity="0.12" />
          <circle cx="7" cy="7" r="2.2" fill="#7c2d12" opacity="0.45" />
        </pattern>
      </defs>

      <rect x={PADDING} y={PADDING} width={WIDTH - PADDING * 2} height={BUILDING_BOTTOM - PADDING} fill="#fff7ed" />
      <rect x={PADDING} y={BUILDING_BOTTOM} width={WIDTH - PADDING * 2} height={HEIGHT - BUILDING_BOTTOM - PADDING} fill="#7a5c3e" />

      <ReadingLayer measurements={measurements} />

      <g aria-hidden="true" pointerEvents="none">
        {ROOM_LABELS.map((room) => {
          const { cx, cy } = toPixel(room);
          const width = room.text.length * LABEL_CHAR_WIDTH + 24;
          return (
            <g key={room.text}>
              <rect x={cx + 8} y={cy + 8} width={width} height={LABEL_HEIGHT} rx={6} fill="#ffffff" opacity={0.9} />
              <text x={cx + 20} y={cy + 8 + LABEL_HEIGHT / 2} dominantBaseline="central" fontSize="18" fontWeight="700" fill="#7c2d12">
                {room.text}
              </text>
            </g>
          );
        })}
      </g>

      {obstacles.map((obstacle) => {
        const start = toPixel({ x: obstacle.x1, y: obstacle.y1 });
        const end = toPixel({ x: obstacle.x2, y: obstacle.y2 });
        const isBox = obstacle.x1 !== obstacle.x2 && obstacle.y1 !== obstacle.y2;
        const isHovered = obstacle.id === hoveredId;
        const color = MATERIAL_COLOR[obstacle.material];
        const isWall = obstacle.x1 === obstacle.x2 || obstacle.y1 === obstacle.y2;

        const fillPattern =
          obstacle.material === 'appliance'
            ? 'url(#appliance-hatch)'
            : obstacle.material === 'metal'
              ? 'url(#metal-hatch)'
              : obstacle.material === 'concrete'
                ? 'url(#concrete-hatch)'
                : color;

        return (
          <g
            key={obstacle.id}
            onPointerEnter={() => onHover(obstacle.id)}
            onPointerLeave={() => onHover(null)}
            style={{ cursor: 'pointer' }}
          >
            <title>{obstacle.label} — ~{obstacle.attenuationDb} dB loss</title>
            {isWall ? (
              <line
                x1={start.cx}
                y1={start.cy}
                x2={end.cx}
                y2={end.cy}
                stroke={color}
                strokeWidth={isHovered ? 16 : 12}
                strokeLinecap="round"
                opacity={isHovered ? 1 : 0.88}
              />
            ) : (
              <rect
                x={Math.min(start.cx, end.cx)}
                y={Math.min(start.cy, end.cy)}
                width={Math.abs(end.cx - start.cx)}
                height={Math.abs(end.cy - start.cy)}
                rx={6}
                fill={fillPattern}
                stroke={color}
                strokeWidth={isHovered ? 4 : 2}
                strokeDasharray="6 4"
                opacity={isHovered ? 1 : 0.9}
              />
            )}
            {isBox && (
              <text
                x={(start.cx + end.cx) / 2}
                y={(start.cy + end.cy) / 2}
                dominantBaseline="central"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#ffffff"
                pointerEvents="none"
                opacity={0.92}
              >
                {obstacle.material === 'appliance' ? 'APPLIANCES' : 'SHELVING'}
              </text>
            )}
          </g>
        );
      })}

      <rect x={PADDING} y={BUILDING_BOTTOM} width={WIDTH - PADDING * 2} height={HEIGHT - BUILDING_BOTTOM - PADDING} fill="url(#lot-lines-int)" opacity={0.7} pointerEvents="none" />
      <rect x={PADDING} y={PADDING} width={WIDTH - PADDING * 2} height={BUILDING_BOTTOM - PADDING} fill="none" stroke="#7c2d12" strokeWidth="6" pointerEvents="none" />
      <line x1={PADDING} y1={BUILDING_BOTTOM} x2={WIDTH - PADDING} y2={BUILDING_BOTTOM} stroke="#7c2d12" strokeWidth="6" pointerEvents="none" />
    </svg>
  );
}

const ReadingLayer = memo(function ReadingLayer({ measurements }: { measurements: readonly Measurement[] }) {
  return (
    <g aria-hidden="true" pointerEvents="none">
      {measurements.map((m) => {
        const { cx, cy } = toPixel(m);
        const r = 7;
        const weak = m.signalDbm < -70;
        const fair = !weak && m.signalDbm <= -67;
        const fill = weak ? '#b42318' : fair ? '#d97706' : '#15803d';
        return <circle key={m.id} cx={cx} cy={cy} r={r} fill={fill} stroke="#ffffff" strokeWidth="2" opacity={0.7} />;
      })}
    </g>
  );
});

export { MATERIAL_COLOR, MATERIAL_LABELS };
