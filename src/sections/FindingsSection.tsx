import { useMeasurements } from '../context/MeasurementContext';
import { sortFindingsBySeverity } from '../lib/findingPresentation';
import { FindingCard } from '../findings/FindingCard';
import { RiskOverview } from '../findings/RiskOverview';
import { useState } from 'react';
import type { FindingSeverity } from '../types';

export function FindingsSection() {
  const { measurements, findings, riskAssessment } = useMeasurements();
  const [filter, setFilter] = useState<FindingSeverity | 'all'>('all');
  const sorted = sortFindingsBySeverity(findings).filter(finding => filter === 'all' || finding.severity === filter);

  return (
    <section className="section-stack" aria-labelledby="findings-heading">
      <header className="section-header">
        <h2 id="findings-heading">Findings</h2>
        <p>Security and reliability issues in the current survey, listed from highest to lowest risk.</p>
      </header>

      <RiskOverview assessment={riskAssessment} />
      <div className="risk-filters no-print" role="group" aria-label="Filter findings by risk">
        {(['all', 'critical', 'medium', 'low'] as const).map(level => <button key={level} type="button"
          className="button button-secondary" aria-pressed={filter === level} onClick={() => setFilter(level)}>
          {level === 'all' ? `All findings (${riskAssessment.total})` : `${level.toUpperCase()} (${riskAssessment[level]})`}
        </button>)}
      </div>

      {measurements.length === 0 ? (
        <p className="empty-state">No readings yet. Add readings in the Survey section to see findings.</p>
      ) : findings.length === 0 ? (
        <p className="alert alert-success" role="status">
          {riskAssessment.status === 'no-issues-detected' ? 'No issues detected by these rules in assessed readings.' : 'Record security configuration information to complete the assessment.'}
        </p>
      ) : sorted.length === 0 ? (
        <p className="empty-state">No {filter.toUpperCase()} findings in this survey.</p>
      ) : (
        <ul className="finding-list">
          {sorted.map((finding) => (
            <li key={finding.id}>
              <FindingCard finding={finding} measurements={measurements} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
