import type { FindingSeverity, Measurement, RiskAssessment, WiFiFinding } from '../types';
import { getSecurityConfiguration } from './securityConfiguration';

export const SEVERITY_LABEL: Record<FindingSeverity, string> = {
  critical: 'CRITICAL',
  medium: 'MEDIUM',
  low: 'LOW',
};

const SEVERITY_RANK: Record<FindingSeverity, number> = { critical: 0, medium: 1, low: 2 };

export function sortFindingsBySeverity(findings: readonly WiFiFinding[]): WiFiFinding[] {
  return [...findings].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

export const ASSESSMENT_LIMITATION = 'Assessment uses supplied survey data only. It does not independently confirm vulnerabilities, unauthorized access, or active attacks. No live Wi-Fi scanning is performed.';

export function summarizeRiskAssessment(measurements: readonly Measurement[], findings: readonly WiFiFinding[]): RiskAssessment {
  const unique = [...new Map(findings.map(finding => [finding.id, finding])).values()];
  const count = (severity: FindingSeverity) => unique.filter(finding => finding.severity === severity).length;
  const unassessedReadings = measurements.filter(reading => {
    const config = getSecurityConfiguration(reading);
    return config.securityMode === 'unknown' || !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(reading.bssid.trim()) ||
      (config.networkPurpose === 'public-guest' && config.guestIsolation === 'unknown');
  }).length;
  const critical = count('critical');
  const medium = count('medium');
  const low = count('low');
  return {
    total: unique.length, critical, medium, low,
    overallRisk: critical ? 'critical' : medium ? 'medium' : low ? 'low' : null,
    status: unique.length ? 'issues-found' : !measurements.length || unassessedReadings ? 'insufficient-data' : 'no-issues-detected',
    assessedReadings: measurements.length - unassessedReadings,
    unassessedReadings,
  };
}
