import type { ExtenderRecommendation } from '../lib/extenderPlacement';
import { extenderMarkerPosition } from './ExtenderMap';

interface ExtenderTooltipProps {
  recommendation: ExtenderRecommendation;
  index: number;
}

export function ExtenderTooltip({ recommendation: rec, index }: ExtenderTooltipProps) {
  const { left, top } = extenderMarkerPosition(rec.point);
  const edge = rec.point.x > 75 ? 'end' : rec.point.x < 25 ? 'start' : 'center';

  return (
    <div className={`floor-tooltip floor-tooltip-${edge}`} style={{ left, top }} role="tooltip">
      <p className="floor-tooltip-title">Extender spot #{index + 1}</p>
      <p>
        <span className="legend-dot" style={{ background: '#0d9488' }} /> Current signal ~{rec.signalDbm} dBm
      </p>
      <p className="floor-tooltip-meta">Estimated lift: +{rec.estimatedLiftDb} dB toward a usable target</p>
      <p className="floor-tooltip-meta">Covers {rec.coverageCellCount} weak coverage cells</p>
      <p className="floor-tooltip-meta">Nearest reading: {rec.nearestReadingName} ({rec.nearestReadingDistance} units away)</p>
      <p className="floor-tooltip-meta">{rec.rationale}</p>
      <p className="floor-tooltip-meta floor-tooltip-extender-type">
        Recommended extender: {rec.recommendedType.type.name}
      </p>
      <p className="floor-tooltip-meta">
        ~${rec.recommendedType.type.priceUsd} · {rec.recommendedType.type.maxSpeedMbps} Mbps ·{' '}
        {rec.recommendedType.type.wiredBackhaul ? 'Wired backhaul' : 'Wireless backhaul'}
      </p>
      <p className="floor-tooltip-meta">{rec.recommendedType.reason}</p>
    </div>
  );
}
