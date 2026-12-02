import { SEVERITY_LABEL } from '../lib/findingPresentation';
import { SECURITY_LABELS, PURPOSE_LABELS, ISOLATION_LABELS, getSecurityConfiguration } from '../lib/securityConfiguration';
import type { Measurement, WiFiFinding } from '../types';

interface FindingCardProps {
  finding: WiFiFinding;
  measurements: readonly Measurement[];
}

export function FindingCard({ finding, measurements }: FindingCardProps) {
  const affected = finding.affectedMeasurementIds
    .map((id) => measurements.find((measurement) => measurement.id === id))
    .filter((measurement): measurement is Measurement => measurement !== undefined);

  return (
    <article className="card">
      <div className="finding-header">
        <span className={`severity-badge severity-${finding.severity}`}>
          {SEVERITY_LABEL[finding.severity]} risk
        </span>
        <h4>{finding.title}</h4>
      </div>
      <p className="reading-meta">{finding.description}</p>
      <p className="finding-basis">Evidence basis: {finding.basis === 'potential-threat' ? 'Potential concern — identity requires verification'
        : finding.basis === 'administrator-confirmed' ? 'Administrator-reported confirmation — see supplied evidence'
          : finding.basis === 'coverage' ? 'Recorded coverage observation — not a breach indicator' : 'User-supplied security configuration'}</p>
      <div>
        <p className="finding-label">Affected readings ({affected.length})</p>
        <ul className="detail-list">
          {affected.map((measurement) => {
            const config = getSecurityConfiguration(measurement);
            return <li key={measurement.id}>
              <strong>{measurement.locationName}</strong> ({measurement.zone}, {measurement.signalDbm} dBm)
              <div>Network: {measurement.ssid} · BSSID: {measurement.bssid || 'Not supplied'}</div>
              <div>Security: {SECURITY_LABELS[config.securityMode]} · Purpose: {PURPOSE_LABELS[config.networkPurpose]}</div>
              {config.networkPurpose === 'public-guest' && <div>Guest isolation: {ISOLATION_LABELS[config.guestIsolation]}</div>}
              {config.authorizationStatus === 'confirmed-unauthorized-internal' && <div>Administrator evidence: {config.evidenceNotes}</div>}
            </li>;
          })}
        </ul>
      </div>
      <div>
        <p className="finding-label">Recommended actions</p>
        <ul className="detail-list">
          {finding.recommendations.map((recommendation) => (
            <li key={recommendation}>{recommendation}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
