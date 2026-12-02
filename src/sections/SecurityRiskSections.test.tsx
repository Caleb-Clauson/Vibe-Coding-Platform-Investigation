import '../test/setupDom';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, it, mock } from 'node:test';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MapSection } from './MapSection';
import { ComparisonSection } from './ComparisonSection';
import { MeasurementProvider, useMeasurements } from '../context/MeasurementContext';
import { APPROVED_ACCESS_POINTS, DEMO_MEASUREMENTS } from '../data/demoSurvey';
import { FindingsSection } from './FindingsSection';
import { FixReportSection } from './FixReportSection';
import { SurveySection } from './SurveySection';
import type { Measurement } from '../types';

const key = 'signalsafe.measurements.v1';
const legacy: Measurement = { id: 'legacy', locationName: 'Existing office', zone: 'Indoor', x: 20, y: 30,
  ssid: APPROVED_ACCESS_POINTS[0].ssid, bssid: APPROVED_ACCESS_POINTS[0].bssid, signalDbm: -55 };

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: window.localStorage });
  localStorage.clear();
  localStorage.setItem(key, '[]');
  mock.method(window, 'confirm', () => true);
});
afterEach(() => { cleanup(); mock.restoreAll(); });

it('loads the enhanced demo, shows exact risk counts, and filters by critical, medium, and low', () => {
  render(<MeasurementProvider><SurveySection /><FindingsSection /></MeasurementProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Load Demo Survey' }));
  assert.equal(JSON.parse(localStorage.getItem(key)!).length, DEMO_MEASUREMENTS.length);
  const findingsRegion = within(screen.getByRole('region', { name: 'Findings' }));
  const summary = screen.getByRole('region', { name: 'Wi-Fi risk overview' });
  for (const [label, count] of [['Total findings', '9'], ['CRITICAL', '3'], ['MEDIUM', '4'], ['LOW', '2']]) {
    assert.equal(within(summary).getByText(label, { selector: 'dt' }).nextElementSibling?.textContent, count);
  }
  const filter = screen.getByRole('group', { name: 'Filter findings by risk' });
  fireEvent.click(within(filter).getByRole('button', { name: 'CRITICAL (3)' }));
  assert.equal(findingsRegion.getAllByRole('heading', { level: 4 }).length, 3);
  assert.ok(screen.getByText(/potential impersonation attempt/));
  fireEvent.click(within(filter).getByRole('button', { name: 'MEDIUM (4)' }));
  assert.equal(findingsRegion.getAllByRole('heading', { level: 4 }).length, 4);
  fireEvent.click(within(filter).getByRole('button', { name: 'LOW (2)' }));
  assert.equal(findingsRegion.getAllByRole('heading', { level: 4 }).length, 2);
  fireEvent.click(within(filter).getByRole('button', { name: 'All findings (9)' }));
  const titles = findingsRegion.getAllByRole('heading', { level: 4 }).map(heading => heading.textContent);
  assert.match(titles[0]!, /impersonation/);
  assert.equal(titles.at(-1), 'Weak indoor signal');
});

it('updates the same shared assessment after add, security edit, and deletion', () => {
  function Controls() {
    const data = useMeasurements();
    return <>
      <button onClick={() => data.addMeasurement({ ...legacy, securityMode: 'wep' })}>Add WEP</button>
      <button onClick={() => data.updateMeasurement(data.measurements[0].id, { ...legacy, securityMode: 'wpa3-personal' })}>Secure it</button>
      <button onClick={() => data.deleteMeasurement(data.measurements[0].id)}>Delete test reading</button>
    </>;
  }
  render(<MeasurementProvider><Controls /><FindingsSection /></MeasurementProvider>);
  assert.ok(screen.getByText('Insufficient data for a complete assessment'));
  fireEvent.click(screen.getByRole('button', { name: 'Add WEP' }));
  assert.ok(screen.getByRole('heading', { name: 'WEP security reported' }));
  assert.ok(screen.getByText('CRITICAL — findings detected'));
  fireEvent.click(screen.getByRole('button', { name: 'Secure it' }));
  assert.ok(screen.getByText('No detected issues in assessed readings'));
  assert.equal(screen.queryByRole('heading', { name: 'WEP security reported' }), null);
  fireEvent.click(screen.getByRole('button', { name: 'Delete test reading' }));
  assert.ok(screen.getByText('Insufficient data for a complete assessment'));
});

it('loads a legacy survey with Unknown configuration and preserves editing and saving', () => {
  localStorage.setItem(key, JSON.stringify([legacy]));
  render(<MeasurementProvider><SurveySection /></MeasurementProvider>);
  assert.ok(screen.getByText('Security: Unknown / Not assessed'));
  fireEvent.click(screen.getByRole('button', { name: 'Edit Existing office' }));
  assert.equal((screen.getByLabelText('Wireless security') as HTMLSelectElement).value, 'unknown');
  fireEvent.change(screen.getByLabelText('Wireless security'), { target: { value: 'wep' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  const saved = JSON.parse(localStorage.getItem(key)!);
  assert.equal(saved[0].securityMode, 'wep');
  assert.equal(saved[0].id, 'legacy');
  assert.equal(saved[0].x, 20);
});

it('rejects unsupported administrator confirmation without evidence in the actual form', () => {
  localStorage.setItem(key, JSON.stringify([legacy]));
  render(<MeasurementProvider><SurveySection /></MeasurementProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Existing office' }));
  fireEvent.change(screen.getByLabelText('Administrator verification'), { target: { value: 'confirmed-unauthorized-internal' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  assert.ok(screen.getByText(/Document the administrator verification/));
  assert.equal(JSON.parse(localStorage.getItem(key)!)[0].authorizationStatus, 'unknown');
});

it('prints a report with the same prioritized issues, network details, risk counts, and limitations', () => {
  localStorage.setItem(key, JSON.stringify(DEMO_MEASUREMENTS));
  const print = mock.method(window, 'print', () => {});
  render(<MeasurementProvider><FixReportSection /></MeasurementProvider>);
  assert.ok(screen.getByRole('heading', { name: 'Overall Wi-Fi risk assessment' }));
  assert.ok(screen.getByText('CRITICAL — findings detected'));
  assert.match(document.querySelector('.report-findings h4')!.textContent!, /impersonation/);
  assert.ok(screen.getAllByText(/Maple-POS-Setup/).length > 0);
  assert.ok(screen.getAllByText(/02:FF:EE:DD:CC:14/).length > 0);
  assert.ok(screen.getByText(/does not independently confirm vulnerabilities/));
  fireEvent.click(screen.getByRole('button', { name: 'Print report' }));
  assert.equal(print.mock.callCount(), 1);
});

it('does not declare an unassessed survey safe in the Findings or Fix Report', () => {
  localStorage.setItem(key, JSON.stringify([legacy]));
  render(<MeasurementProvider><FixReportSection /></MeasurementProvider>);
  assert.ok(screen.getByText('Insufficient data for a complete assessment'));
  assert.ok(screen.getByText(/Complete the security configuration assessment before concluding/));
  cleanup();
  render(<MeasurementProvider><FindingsSection /></MeasurementProvider>);
  assert.ok(screen.getByText('Insufficient data for a complete assessment'));
  assert.equal(screen.queryByText('No detected issues in assessed readings'), null);
});

it('retains the map and comparison workflow alongside the risk feature', () => {
  localStorage.setItem(key, JSON.stringify(DEMO_MEASUREMENTS));
  render(<MeasurementProvider><MapSection /></MeasurementProvider>);
  assert.ok(document.querySelector('svg'));
  cleanup();
  render(<MeasurementProvider><ComparisonSection /></MeasurementProvider>);
  assert.ok(screen.getByLabelText('Survey name'));
  cleanup();
  render(<MeasurementProvider><FixReportSection /></MeasurementProvider>);
  assert.ok(screen.getByRole('button', { name: 'Print report' }));
});

it('renders empty Findings and disables printing for an empty survey', () => {
  render(<MeasurementProvider><FindingsSection /></MeasurementProvider>);
  assert.ok(screen.getByText('Insufficient data for a complete assessment'));
  assert.ok(screen.getByText(/No readings yet/));
  cleanup();
  render(<MeasurementProvider><FixReportSection /></MeasurementProvider>);
  assert.equal((screen.getByRole('button', { name: 'Print report' }) as HTMLButtonElement).disabled, true);
});
