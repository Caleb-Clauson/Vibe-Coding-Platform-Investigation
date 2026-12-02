import '../test/setupDom';
import { afterEach, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, render, screen } from '@testing-library/react';
import { MeasurementProvider } from '../context/MeasurementContext';
import { ExtenderSection } from './ExtenderSection';

afterEach(() => { cleanup(); window.localStorage.clear(); });

it('asks for indoor evidence rather than declaring outdoor-only surveys adequate', () => {
  window.localStorage.setItem('signalsafe.measurements.v1', JSON.stringify([{
    id: 'outside', locationName: 'Parking lot', zone: 'Parking Lot', x: 50, y: 90,
    ssid: 'Test', bssid: '02:A1:B2:C3:D4:01', signalDbm: -85,
  }]));
  render(<MeasurementProvider><ExtenderSection /></MeasurementProvider>);
  assert.ok(screen.getByText(/Add valid indoor readings/));
  assert.equal(screen.queryByText(/No weak indoor coverage/), null);
  assert.equal(screen.queryByRole('heading', { name: 'Recommended placements' }), null);
});

it('keeps the existing empty-survey guidance', () => {
  window.localStorage.setItem('signalsafe.measurements.v1', '[]');
  render(<MeasurementProvider><ExtenderSection /></MeasurementProvider>);
  assert.ok(screen.getByText('No readings yet. Add readings in the Survey section first.'));
});
