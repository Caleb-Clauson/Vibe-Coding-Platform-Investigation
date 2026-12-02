import { useMemo, useState } from 'react';
import { useMeasurements } from '../context/MeasurementContext';
import { getIndoorExtenderReadings, recommendExtenderPlacements } from '../lib/extenderPlacement';
import { ExtenderMap } from '../map/ExtenderMap';
import { ExtenderTooltip } from '../map/ExtenderTooltip';

export function ExtenderSection() {
  const { measurements } = useMeasurements();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const indoorReadings = useMemo(() => getIndoorExtenderReadings(measurements), [measurements]);
  const recommendations = useMemo(() => recommendExtenderPlacements(indoorReadings), [indoorReadings]);
  const hovered = recommendations.find((rec) => rec.id === hoveredId) ?? null;
  const hoveredIndex = hovered ? recommendations.findIndex((rec) => rec.id === hovered.id) : -1;

  return (
    <section className="section-stack" aria-labelledby="extender-heading">
      <header className="section-header">
        <h2 id="extender-heading">Extender placement</h2>
        <p>
          Recommended spots to place Wi-Fi extenders, based on weak indoor coverage in your readings.
          Shaded circles show the area each extender would serve. Hover a marker for details.
        </p>
      </header>

      {measurements.length === 0 ? (
        <p className="empty-state">No readings yet. Add readings in the Survey section first.</p>
      ) : indoorReadings.length === 0 ? (
        <p className="empty-state">Add valid indoor readings in the Survey section before requesting indoor extender placements. Parking-lot readings alone cannot establish indoor coverage.</p>
      ) : recommendations.length === 0 ? (
        <p className="empty-state">No weak indoor coverage was estimated from the supplied indoor readings. Survey more locations to confirm coverage.</p>
      ) : (
        <>
          <div className="card">
            <div className="floor-map-frame">
              <ExtenderMap
                measurements={indoorReadings}
                recommendations={recommendations}
                hoveredId={hoveredId}
                onHover={setHoveredId}
              />
              {hovered && <ExtenderTooltip recommendation={hovered} index={hoveredIndex} />}
            </div>
            <div className="map-legend">
              <span className="map-legend-item">
                <span className="legend-dot" style={{ background: '#0d9488' }} />
                Recommended extender spot
              </span>
              <span className="map-legend-item">
                <span className="legend-extender-coverage" />
                Estimated coverage area
              </span>
              <span className="map-legend-item">
                <span className="legend-dot" style={{ background: '#134e4a', opacity: 0.85 }} />
                Weak coverage (below -70 dBm)
              </span>
            </div>
          </div>

          <section className="card">
            <h3>Recommended placements</h3>
            <p className="section-note">
              These are estimates from your indoor survey data. Wired devices require an ethernet
              connection; wireless devices need adequate upstream signal. Verify these requirements
              at the suggested spot, then re-survey to confirm improvement.
            </p>
            <ul className="extender-list">
              {recommendations.map((rec, index) => (
                <li
                  key={rec.id}
                  className={`extender-list-item${rec.id === hoveredId ? ' is-hovered' : ''}`}
                  onPointerEnter={() => setHoveredId(rec.id)}
                  onPointerLeave={() => setHoveredId(null)}
                >
                  <span className="extender-number">{index + 1}</span>
                  <div className="extender-detail">
                    <strong>Spot #{index + 1}</strong>
                    <p className="reading-meta">
                      Current signal ~{rec.signalDbm} dBm · Est. lift +{rec.estimatedLiftDb} dB · Covers{' '}
                      {rec.coverageCellCount} weak cells
                    </p>
                    <p className="reading-meta">Nearest reading: {rec.nearestReadingName}</p>
                    <p className="reading-meta">{rec.rationale}</p>
                    <p className="reading-meta extender-type-line">
                      <span className="extender-type-badge">{rec.recommendedType.type.name}</span>
                      &nbsp;~${rec.recommendedType.type.priceUsd} · {rec.recommendedType.type.maxSpeedMbps} Mbps ·{' '}
                      {rec.recommendedType.type.wiredBackhaul ? 'Wired backhaul' : 'Wireless backhaul'}
                    </p>
                    <p className="reading-meta">{rec.recommendedType.reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </section>
  );
}
