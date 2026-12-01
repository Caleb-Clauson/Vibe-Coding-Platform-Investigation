import { useMemo, useState } from 'react';
import { useMeasurements } from '../context/MeasurementContext';
import { analyzeInterference, MATERIAL_LABELS } from '../lib/interferenceAnalysis';
import { InterferenceMap, MATERIAL_COLOR } from '../map/InterferenceMap';
import { InterferenceTooltip } from '../map/InterferenceTooltip';

export function InterferenceSection() {
  const { measurements } = useMeasurements();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const report = useMemo(() => analyzeInterference(measurements), [measurements]);
  const hovered = report.obstacles.find((o) => o.id === hoveredId) ?? null;
  const hoveredImpact = hovered ? report.impacts.find((i) => i.obstacleId === hovered.id) : null;

  return (
    <section className="section-stack" aria-labelledby="interference-heading">
      <header className="section-header">
        <h2 id="interference-heading">Interference</h2>
        <p>
          Potential Wi-Fi signal obstacles inferred from the floor layout — walls, kitchen
          appliances, and metal shelving. Thicker bars mean more signal loss. Hover an obstacle
          for its material, estimated attenuation, and which weak readings it likely affects.
        </p>
      </header>

      {measurements.length === 0 ? (
        <p className="empty-state">No readings yet. Add readings in the Survey section first.</p>
      ) : (
        <>
          <div className="card">
            <div className="floor-map-frame">
              <InterferenceMap
                measurements={measurements}
                obstacles={report.obstacles}
                hoveredId={hoveredId}
                onHover={setHoveredId}
              />
              {hovered && (
                <InterferenceTooltip
                  obstacle={hovered}
                  affectedCount={hoveredImpact?.affectedReadings.length ?? 0}
                  estimatedLossDb={hoveredImpact?.estimatedLossDb ?? hovered.attenuationDb}
                />
              )}
            </div>
            <div className="map-legend">
              {Object.entries(MATERIAL_LABELS).map(([key, label]) => (
                <span key={key} className="map-legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: MATERIAL_COLOR[key as keyof typeof MATERIAL_COLOR] }}
                  />
                  {label}
                </span>
              ))}
              <span className="map-legend-item">
                <span className="legend-dot" style={{ background: '#15803d', opacity: 0.7 }} />
                Reading (green = good)
              </span>
              <span className="map-legend-item">
                <span className="legend-dot" style={{ background: '#b42318', opacity: 0.7 }} />
                Reading (red = weak)
              </span>
            </div>
          </div>

          <section className="card">
            <h3>Obstacle impact summary</h3>
            <p className="section-note">
              Estimated 5 GHz attenuation values are typical ranges for common building materials.
              Actual loss varies with wall thickness, moisture content, and frequency band.
            </p>
            {report.impacts.length === 0 ? (
              <p className="reading-meta">
                No obstacles currently sit between an access point and a weak reading. Add more
                readings in weak areas to refine this analysis.
              </p>
            ) : (
              <ul className="interference-list">
                {report.obstacles
                  .map((obstacle) => ({
                    obstacle,
                    impact: report.impacts.find((i) => i.obstacleId === obstacle.id),
                  }))
                  .sort((a, b) => (b.impact?.estimatedLossDb ?? b.obstacle.attenuationDb) - (a.impact?.estimatedLossDb ?? a.obstacle.attenuationDb))
                  .map(({ obstacle, impact }) => (
                    <li
                      key={obstacle.id}
                      className={`interference-list-item${obstacle.id === hoveredId ? ' is-hovered' : ''}`}
                      onPointerEnter={() => setHoveredId(obstacle.id)}
                      onPointerLeave={() => setHoveredId(null)}
                    >
                      <span
                        className="interference-swatch"
                        style={{ background: MATERIAL_COLOR[obstacle.material] }}
                      />
                      <div className="interference-detail">
                        <strong>{obstacle.label}</strong>
                        <p className="reading-meta">{MATERIAL_LABELS[obstacle.material]} · ~{obstacle.attenuationDb} dB loss</p>
                        {impact && (
                          <p className="reading-meta">
                            Affects {impact.affectedReadings.length} weak reading
                            {impact.affectedReadings.length === 1 ? '' : 's'} · worst path ~{impact.estimatedLossDb} dB
                          </p>
                        )}
                        {obstacle.inferred && (
                          <p className="reading-meta">Material inferred from floor layout, not measured on site.</p>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
}
