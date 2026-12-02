import { ZONES, type Measurement } from '../types';
import { getSecurityConfiguration } from './securityConfiguration';

const STORAGE_KEY = 'signalsafe.measurements.v1';

export const SAMPLE_MEASUREMENT: Measurement = {
  id: 'sample-fictional-1',
  locationName: 'SAMPLE: Front lobby (fictional)',
  zone: 'Indoor',
  x: 50,
  y: 40,
  ssid: 'Sample-Demo-Network',
  bssid: '00:00:5E:00:53:01',
  signalDbm: -58,
};

function isMeasurement(value: unknown): value is Measurement {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.locationName === 'string' &&
    ZONES.some((zone) => zone === candidate.zone) &&
    typeof candidate.x === 'number' && Number.isFinite(candidate.x) &&
    typeof candidate.y === 'number' && Number.isFinite(candidate.y) &&
    typeof candidate.ssid === 'string' &&
    typeof candidate.bssid === 'string' &&
    typeof candidate.signalDbm === 'number' && Number.isFinite(candidate.signalDbm)
  );
}

export function loadMeasurements(): Measurement[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [SAMPLE_MEASUREMENT];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every(isMeasurement)) {
      return parsed.map(reading => ({ ...reading, ...getSecurityConfiguration(reading) }));
    }
  } catch {
    // Storage is unavailable or holds unreadable data; start from the sample reading.
  }
  return [SAMPLE_MEASUREMENT];
}

export function saveMeasurements(measurements: Measurement[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(measurements));
    return true;
  } catch {
    return false;
  }
}
