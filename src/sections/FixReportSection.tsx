import { useMeasurements } from '../context/MeasurementContext';
import { APPROVED_ACCESS_POINTS } from '../data/demoSurvey';
import { FindingCard } from '../findings/FindingCard';
import { sortFindingsBySeverity } from '../lib/findingPresentation';
import { RiskOverview } from '../findings/RiskOverview';
import { SECURITY_LABELS, PURPOSE_LABELS, getSecurityConfiguration } from '../lib/securityConfiguration';

export function FixReportSection() {
  const { measurements, findings, riskAssessment } = useMeasurements();
  const sorted = sortFindingsBySeverity(findings);

  return (
    <section className="section-stack" aria-labelledby="report-heading">
      <header className="section-header-row no-print">
        <div className="section-header">
          <h2 id="report-heading">Fix report</h2>
          <p>A summary of findings and recommended fixes. Use Print to save it as a PDF or paper copy.</p>
        </div>
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.print()}
          disabled={measurements.length === 0}
        >
          Print report
        </button>
      </header>

      {measurements.length === 0 ? (
        <p className="empty-state">No readings yet. Add readings in the Survey section to build a report.</p>
      ) : (
        <article className="card fix-report">
          <header className="report-header">
            <h3>Wi-Fi Fix Report</h3>
            <p className="reading-meta">Prepared {new Date().toLocaleDateString()}</p>
          </header>

          <section className="report-block">
            <h4>Summary</h4>
            <p>
              {measurements.length} {measurements.length === 1 ? 'reading' : 'readings'} reviewed.{' '}
              Findings are prioritized CRITICAL, MEDIUM, then LOW. Potential threats require verification; administrator-confirmed issues are explicitly labeled.
            </p>
            <RiskOverview assessment={riskAssessment} />
          </section>

          <section className="report-block">
            <h4>Approved access points</h4>
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Network</th>
                  <th scope="col">Access point ID</th>
                  <th scope="col">Placement</th>
                </tr>
              </thead>
              <tbody>
                {APPROVED_ACCESS_POINTS.map((accessPoint) => (
                  <tr key={accessPoint.bssid}>
                    <td>{accessPoint.name}</td>
                    <td>{accessPoint.ssid}</td>
                    <td>{accessPoint.bssid}</td>
                    <td>{accessPoint.placement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="report-block">
            <h4>Findings and recommended fixes</h4>
            {sorted.length === 0 ? (
              <p>{riskAssessment.status === 'no-issues-detected' ? 'No remediation was identified by these rules in the assessed readings.' : 'Complete the security configuration assessment before concluding that no remediation is needed.'}</p>
            ) : (
              <div className="report-findings">
                {sorted.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} measurements={measurements} />
                ))}
              </div>
            )}
          </section>

          <section className="report-block">
            <h4>All readings</h4>
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Location</th>
                  <th scope="col">Zone</th>
                  <th scope="col">Network</th>
                  <th scope="col">Access point ID</th>
                  <th scope="col">Signal</th>
                  <th scope="col">Security / purpose</th>
                </tr>
              </thead>
              <tbody>
                {measurements.map((measurement) => (
                  <tr key={measurement.id}>
                    <td>{measurement.locationName}</td>
                    <td>{measurement.zone}</td>
                    <td>{measurement.ssid}</td>
                    <td>{measurement.bssid}</td>
                    <td>{measurement.signalDbm} dBm</td>
                    <td>{SECURITY_LABELS[getSecurityConfiguration(measurement).securityMode]}<br />{PURPOSE_LABELS[getSecurityConfiguration(measurement).networkPurpose]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </article>
      )}
    </section>
  );
}
