import type { Obstacle } from '../lib/interferenceAnalysis';
import { MATERIAL_LABELS } from '../lib/interferenceAnalysis';
import { obstacleMarkerPosition } from './InterferenceMap';

interface InterferenceTooltipProps {
  obstacle: Obstacle;
  affectedCount: number;
  estimatedLossDb: number;
}

function midpoint(obstacle: Obstacle) {
  return { x: (obstacle.x1 + obstacle.x2) / 2, y: (obstacle.y1 + obstacle.y2) / 2 };
}

export function InterferenceTooltip({ obstacle, affectedCount, estimatedLossDb }: InterferenceTooltipProps) {
  const point = midpoint(obstacle);
  const { left, top } = obstacleMarkerPosition(point);
  const edge = point.x > 75 ? 'end' : point.x < 25 ? 'start' : 'center';

  return (
    <div className={`floor-tooltip floor-tooltip-${edge}`} style={{ left, top }} role="tooltip">
      <p className="floor-tooltip-title">{obstacle.label}</p>
      <p className="floor-tooltip-meta">{MATERIAL_LABELS[obstacle.material]}</p>
      <p className="floor-tooltip-meta">
        Estimated 5 GHz attenuation: <strong>~{obstacle.attenuationDb} dB</strong>
      </p>
      {affectedCount > 0 ? (
        <>
          <p className="floor-tooltip-meta">
            Crosses the path to {affectedCount} weak reading{affectedCount === 1 ? '' : 's'}.
          </p>
          <p className="floor-tooltip-meta">
            Worst-case loss along affected paths: ~{estimatedLossDb} dB
          </p>
        </>
      ) : (
        <p className="floor-tooltip-meta">No weak readings currently traced through this obstacle.</p>
      )}
      {obstacle.inferred && (
        <p className="floor-tooltip-meta">Material inferred from floor layout, not measured on site.</p>
      )}
    </div>
  );
}
