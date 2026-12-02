import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APPROVED_ACCESS_POINTS, DEMO_MEASUREMENTS, isDemoSurvey } from '../data/demoSurvey';
import type { Measurement, SecurityConfiguration } from '../types';
import { analyzeWifiMeasurements } from './wifiAnalysis';
import { sortFindingsBySeverity, summarizeRiskAssessment } from './findingPresentation';
import { getSecurityConfiguration } from './securityConfiguration';
import { EMPTY_FORM_VALUES, toFormValues, validateMeasurementForm } from './validation';
import { exportSurvey, importSurvey } from './surveyTransfer';

const base: Measurement = { id: 'test', locationName: 'Office', zone: 'Indoor', x: 20, y: 20,
  ssid: APPROVED_ACCESS_POINTS[0].ssid, bssid: APPROVED_ACCESS_POINTS[0].bssid, signalDbm: -55 };
const analyze = (config: Partial<Measurement> = {}) => analyzeWifiMeasurements([{ ...base, ...config }], APPROVED_ACCESS_POINTS);

describe('configuration risk rules', () => {
  const cases: [string, SecurityConfiguration, string | null, string | null][] = [
    ['missing security', {}, null, null],
    ['explicit unknown security', { securityMode: 'unknown' }, null, null],
    ['WEP', { securityMode: 'wep' }, 'wep-security', 'critical'],
    ['legacy WPA', { securityMode: 'wpa-tkip' }, 'legacy-wpa-tkip', 'medium'],
    ['WPA2 AES', { securityMode: 'wpa2-personal-aes' }, null, null],
    ['WPA2 Enterprise', { securityMode: 'wpa2-enterprise' }, null, null],
    ['WPA3 Personal', { securityMode: 'wpa3-personal' }, null, null],
    ['WPA3 Enterprise', { securityMode: 'wpa3-enterprise' }, null, null],
    ['transition mode', { securityMode: 'wpa2-wpa3-transition' }, null, null],
    ['open sensitive business', { securityMode: 'open', networkPurpose: 'sensitive-business' }, 'open-sensitive-business', 'critical'],
    ['open business with unknown sensitivity', { securityMode: 'open', networkPurpose: 'business' }, 'open-network-review', 'medium'],
    ['open with unknown purpose', { securityMode: 'open' }, 'open-network-review', 'medium'],
    ['isolated public open guest', { securityMode: 'open', networkPurpose: 'public-guest', guestIsolation: 'isolated' }, null, null],
    ['open guest with unknown isolation', { securityMode: 'open', networkPurpose: 'public-guest' }, 'guest-isolation-unassessed', 'medium'],
    ['unisolated open guest', { securityMode: 'open', networkPurpose: 'public-guest', guestIsolation: 'not-isolated' }, 'guest-not-isolated', 'medium'],
    ['unisolated encrypted guest', { securityMode: 'wpa3-personal', networkPurpose: 'public-guest', guestIsolation: 'not-isolated' }, 'guest-not-isolated', 'medium'],
  ];
  for (const [name, config, expectedType, severity] of cases) {
    it(`classifies ${name} using supplied configuration`, () => {
      const findings = analyze(config);
      assert.equal(findings.length, expectedType ? 1 : 0);
      if (expectedType) {
        assert.equal(findings[0].type, expectedType);
        assert.equal(findings[0].severity, severity);
        assert.equal(findings[0].basis, 'reported-configuration');
      }
    });
  }

  it('classifies weak and fair indoor coverage as LOW without suggesting a breach', () => {
    for (const signalDbm of [-80, -70, -67]) {
      const [finding] = analyze({ signalDbm });
      assert.equal(finding.severity, 'low');
      assert.equal(finding.basis, 'coverage');
      assert.match(finding.recommendations.join(' '), /placement/);
    }
  });

  it('detects weak intended outdoor coverage, but not intended strong outdoor coverage', () => {
    const outdoor = { zone: 'Parking Lot' as const, bssid: APPROVED_ACCESS_POINTS[1].bssid };
    assert.equal(analyze({ ...outdoor, signalDbm: -80 })[0].type, 'weak-outdoor-signal');
    assert.deepEqual(analyze({ ...outdoor, signalDbm: -50 }), []);
  });

  it('flags approved business SSID impersonation with normalized BSSIDs as potential, not confirmed', () => {
    const readings = [
      { ...base, id: 'a', bssid: ' 02:ff:ee:dd:cc:99 ' },
      { ...base, id: 'b', bssid: '02:FF:EE:DD:CC:99' },
    ];
    const [finding] = analyzeWifiMeasurements(readings, APPROVED_ACCESS_POINTS);
    assert.equal(finding.type, 'suspected-evil-twin');
    assert.equal(finding.severity, 'critical');
    assert.equal(finding.basis, 'potential-threat');
    assert.match(finding.description, /not proof of an active attack/);
    assert.deepEqual(finding.affectedMeasurementIds, ['a', 'b']);
    assert.equal(finding.evidence[0].bssid, '02:FF:EE:DD:CC:99');
    assert.equal(analyzeWifiMeasurements([...readings, ...readings], APPROVED_ACCESS_POINTS).length, 1);
  });

  it('does not conflate a neighbor, a public guest SSID, or a different-case SSID with business impersonation', () => {
    for (const ssid of ['Neighbor', APPROVED_ACCESS_POINTS[1].ssid, base.ssid.toLowerCase()]) {
      const [finding] = analyze({ bssid: '02:FF:EE:DD:CC:99', ssid });
      assert.equal(finding.type, 'unrecognized-access-point');
      assert.equal(finding.severity, 'medium');
    }
    assert.deepEqual(analyze({ bssid: base.bssid.toLowerCase() }), []);
    assert.deepEqual(analyze({ bssid: '' }), []);
  });

  it('requires documented administrator evidence for a confirmed unauthorized internal AP', () => {
    const config = { bssid: '02:FF:EE:DD:CC:99', ssid: 'Unverified', authorizationStatus: 'confirmed-unauthorized-internal' as const };
    assert.equal(analyze(config)[0].type, 'unrecognized-access-point');
    const findings = analyze({ ...config, evidenceNotes: 'IT verified the switch port and unauthorized device inventory.' });
    assert.equal(findings.length, 1);
    assert.equal(findings[0].type, 'confirmed-unauthorized-internal');
    assert.equal(findings[0].basis, 'administrator-confirmed');
    assert.match(findings[0].evidence[0].evidenceNotes, /switch port/);
  });

  it('includes location, SSID, BSSID, signal, configuration, explanation, and remediation in each finding', () => {
    const [finding] = analyze({ securityMode: 'wep' });
    const [evidence] = finding.evidence;
    assert.equal(evidence.locationName, base.locationName);
    assert.equal(evidence.ssid, base.ssid);
    assert.equal(evidence.bssid, base.bssid);
    assert.equal(evidence.signalDbm, base.signalDbm);
    assert.equal(evidence.securityMode, 'wep');
    assert.ok(finding.title && finding.description && finding.recommendations.length);
    assert.match(finding.recommendations.join(' '), /Disable WEP.*WPA3.*WPA2-AES/);
  });

  it('uses one identity finding per BSSID across observations with different evidence', () => {
    const neighbor = { ...base, id: 'neighbor', ssid: 'Neighbor', bssid: '02:FF:EE:DD:CC:99' };
    const business = { ...neighbor, id: 'business', ssid: base.ssid };
    let findings = analyzeWifiMeasurements([neighbor, business], APPROVED_ACCESS_POINTS);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].type, 'suspected-evil-twin');
    assert.deepEqual(findings[0].affectedMeasurementIds, ['neighbor', 'business']);
    findings = analyzeWifiMeasurements([neighbor, { ...business, authorizationStatus: 'confirmed-unauthorized-internal', evidenceNotes: 'IT verified unauthorized ownership and the internal switch port.' }], APPROVED_ACCESS_POINTS);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].type, 'confirmed-unauthorized-internal');
    assert.equal(findings[0].evidence.length, 2);
  });
});

describe('risk summary and backward compatibility', () => {
  it('sorts highest risk first without changing the source list', () => {
    const findings = analyzeWifiMeasurements(DEMO_MEASUREMENTS, APPROVED_ACCESS_POINTS);
    const originalIds = findings.map(finding => finding.id);
    const sorted = sortFindingsBySeverity(findings);
    assert.deepEqual(sorted.map(finding => finding.severity), ['critical', 'critical', 'critical', 'medium', 'medium', 'medium', 'medium', 'low', 'low']);
    assert.deepEqual(findings.map(finding => finding.id), originalIds);
  });

  it('counts distinct findings once and reports the highest risk with incomplete configuration disclosure', () => {
    const findings = analyzeWifiMeasurements(DEMO_MEASUREMENTS, APPROVED_ACCESS_POINTS);
    const summary = summarizeRiskAssessment(DEMO_MEASUREMENTS, [...findings, ...findings]);
    assert.deepEqual(summary, { total: 9, critical: 3, medium: 4, low: 2, overallRisk: 'critical',
      status: 'issues-found', assessedReadings: 12, unassessedReadings: 2 });
  });

  it('distinguishes empty and unknown surveys from assessed surveys with no detected issues', () => {
    assert.equal(summarizeRiskAssessment([], []).status, 'insufficient-data');
    assert.equal(summarizeRiskAssessment([base], []).status, 'insufficient-data');
    const assessed = { ...base, securityMode: 'wpa2-personal-aes' as const };
    const summary = summarizeRiskAssessment([assessed], analyze(assessed));
    assert.equal(summary.status, 'no-issues-detected');
    assert.equal(summary.overallRisk, null);
    assert.equal(summary.unassessedReadings, 0);
    assert.equal(summarizeRiskAssessment([{ ...assessed, bssid: '' }], []).status, 'insufficient-data');
  });

  it('returns MEDIUM or LOW as the highest applicable finding', () => {
    assert.equal(summarizeRiskAssessment([base], analyze({ securityMode: 'wpa-tkip' })).overallRisk, 'medium');
    assert.equal(summarizeRiskAssessment([base], analyze({ signalDbm: -80 })).overallRisk, 'low');
  });

  it('defaults missing or invalid legacy configuration to Unknown instead of insecure', () => {
    assert.equal(toFormValues(base).securityMode, 'unknown');
    assert.equal(getSecurityConfiguration({ securityMode: 'invalid' as never }).securityMode, 'unknown');
    const validated = validateMeasurementForm(toFormValues(base));
    assert.equal(validated.input?.securityMode, 'unknown');
    assert.equal(getSecurityConfiguration(base).authorizationStatus, 'unknown');
  });

  it('validates security selections and requires notes for a confirmed internal unauthorized device', () => {
    const values = { ...EMPTY_FORM_VALUES, ...toFormValues(base), authorizationStatus: 'confirmed-unauthorized-internal' };
    assert.ok(validateMeasurementForm(values).errors.evidenceNotes);
    assert.equal(validateMeasurementForm({ ...values, evidenceNotes: 'IT verified both the device and its internal switch port.' }).input?.authorizationStatus, 'confirmed-unauthorized-internal');
    assert.ok(validateMeasurementForm({ ...toFormValues(base), securityMode: 'not-a-mode' }).errors.securityMode);
  });

  it('round-trips new configuration in exports and imports legacy readings without inventing security', () => {
    const [configured] = importSurvey(exportSurvey([{ ...base, securityMode: 'wep' }]));
    assert.equal(configured.securityMode, 'wep');
    const [legacy] = importSurvey(exportSurvey([base]));
    assert.equal(getSecurityConfiguration(legacy).securityMode, 'unknown');
  });

  it('detects demo changes in security fields while treating default Unknown values consistently', () => {
    assert.equal(isDemoSurvey(DEMO_MEASUREMENTS), true);
    assert.equal(isDemoSurvey(DEMO_MEASUREMENTS.map(reading => ({ ...reading, ...getSecurityConfiguration(reading) }))), true);
    assert.equal(isDemoSurvey(DEMO_MEASUREMENTS.map((reading, index) => index ? reading : { ...reading, securityMode: 'wep' })), false);
  });
});
