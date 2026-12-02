import type { RiskAssessment } from '../types';
import { ASSESSMENT_LIMITATION, SEVERITY_LABEL } from '../lib/findingPresentation';

export function RiskOverview({ assessment }: { assessment: RiskAssessment }) {
  const status = assessment.overallRisk
    ? `${SEVERITY_LABEL[assessment.overallRisk]} — findings detected`
    : assessment.status === 'no-issues-detected' ? 'No detected issues in assessed readings'
      : 'Insufficient data for a complete assessment';

  return <section className="card risk-summary" aria-label="Wi-Fi risk overview">
    <h3>Overall Wi-Fi risk assessment</h3>
    <p className="risk-status" role="status">
      {assessment.overallRisk ? <span className={`severity-badge severity-${assessment.overallRisk}`}>{status}</span> : status}
    </p>
    <dl className="risk-counts">
      <div><dt>Total findings</dt><dd>{assessment.total}</dd></div>
      <div><dt>CRITICAL</dt><dd>{assessment.critical}</dd></div>
      <div><dt>MEDIUM</dt><dd>{assessment.medium}</dd></div>
      <div><dt>LOW</dt><dd>{assessment.low}</dd></div>
    </dl>
    <p className="reading-meta">Counts represent distinct issues, not the number of access points or readings.</p>
    {assessment.unassessedReadings > 0 && <p className="risk-incomplete">
      Configuration assessment incomplete: {assessment.unassessedReadings} reading{assessment.unassessedReadings === 1 ? '' : 's'} lack assessed security or guest isolation information. Additional issues may exist.
    </p>}
    <p className="reading-meta">{ASSESSMENT_LIMITATION}</p>
  </section>;
}
