import { it } from 'node:test';
import assert from 'node:assert/strict';
import { getIndoorExtenderReadings, pickExtenderType, recommendExtenderPlacements } from './extenderPlacement';
import type { Measurement } from '../types';

const indoor: Measurement = {
  id: 'indoor', locationName: 'Office', zone: 'Indoor', x: 30, y: 30,
  ssid: 'Test', bssid: '02:A1:B2:C3:D4:01', signalDbm: -85,
};
const outdoor: Measurement = { ...indoor, id: 'outdoor', locationName: 'Parking lot', zone: 'Parking Lot', y: 90 };

it('chooses a lower-cost device for a small, modest coverage need', () => {
  assert.equal(pickExtenderType(4, 2).type.id, 'wifi5-range-extender');
});

it('changes device selection as the estimated area and lift increase', () => {
  assert.equal(pickExtenderType(4, 20).type.id, 'wifi6-range-extender');
  assert.equal(pickExtenderType(380, 2).type.id, 'mesh-node-wifi6-wireless');
  assert.equal(pickExtenderType(380, 20).type.id, 'mesh-node-wifi6');
});

it('never derives indoor placements from an empty or outdoor-only survey', () => {
  assert.deepEqual(recommendExtenderPlacements([]), []);
  assert.deepEqual(recommendExtenderPlacements([outdoor]), []);
  assert.deepEqual(recommendExtenderPlacements([outdoor, { ...outdoor, id: 'second', signalDbm: -40 }]), []);
});

it('excludes invalid indoor measurements from the coverage estimate', () => {
  for (const changes of [{ signalDbm: NaN }, { signalDbm: -121 }, { signalDbm: 1 }, { x: Infinity }, { y: -1 }]) {
    assert.deepEqual(getIndoorExtenderReadings([{ ...indoor, ...changes }, outdoor]), []);
    assert.deepEqual(recommendExtenderPlacements([{ ...indoor, ...changes }, outdoor]), []);
  }
});

it('outdoor readings neither manufacture indoor dead zones nor hide indoor weak signal', () => {
  const goodIndoor = { ...indoor, signalDbm: -45 };
  assert.deepEqual(recommendExtenderPlacements([goodIndoor, outdoor]), []);
  const baseline = recommendExtenderPlacements([indoor]);
  assert.ok(baseline.length > 0 && baseline.length <= 5);
  assert.ok(baseline.every(item => item.point.y < 74 && item.nearestReadingName === 'Office'));
  assert.deepEqual(recommendExtenderPlacements([indoor, { ...outdoor, signalDbm: -30 }]), baseline);
  assert.equal(indoor.signalDbm, -85);
});
