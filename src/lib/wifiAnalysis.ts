import type { ApprovedAccessPoint } from '../data/demoSurvey';
import type { FindingBasis, FindingSeverity, Measurement, WiFiFinding, WiFiFindingType } from '../types';
import { getSecurityConfiguration } from './securityConfiguration';

export type IndoorSignalQuality = 'weak' | 'fair' | 'good' | 'unknown';

/** These thresholds apply to recorded signal strength, not throughput or channel congestion. */
export const WIFI_THRESHOLDS = {
  weakIndoorDbm: -70,
  fairIndoorMaxDbm: -67,
  parkingLotLeakageDbm: -67,
} as const;

function isValidSignal(signalDbm: number): boolean {
  return Number.isFinite(signalDbm) && signalDbm >= -120 && signalDbm <= 0;
}

export function classifyIndoorSignal(signalDbm: number): IndoorSignalQuality {
  if (!isValidSignal(signalDbm)) return 'unknown';
  if (signalDbm < WIFI_THRESHOLDS.weakIndoorDbm) return 'weak';
  if (signalDbm <= WIFI_THRESHOLDS.fairIndoorMaxDbm) return 'fair';
  return 'good';
}

function normalizeBssid(bssid: string): string {
  return bssid.trim().toUpperCase();
}

function indoorLocationKey(measurement: Measurement): string {
  return `${measurement.locationName.trim().toLowerCase()}|${measurement.x}|${measurement.y}`;
}

type FindingDetails = Pick<WiFiFinding, 'severity' | 'basis' | 'title' | 'description' | 'recommendations'>;

function rule(severity: FindingSeverity, basis: FindingBasis, title: string, description: string, ...recommendations: string[]): FindingDetails {
  return { severity, basis, title, description, recommendations };
}

const FINDING_DETAILS: Record<WiFiFindingType, FindingDetails> = {
  'weak-outdoor-signal': rule('low', 'coverage', 'Weak intended outdoor coverage',
    'An approved AP intended to cover outdoors was measured below -70 dBm in the parking lot. This is a reliability concern, not evidence of a breach.',
    'Check obstructions and reposition the approved outdoor access point, or add an approved wired access point if needed. Repeat outdoor measurements.'),
  'suspected-evil-twin': rule('critical', 'potential-threat', 'Suspected business SSID impersonation (possible evil twin)',
    'An unrecognized BSSID advertises an approved business SSID. This indicates a potential impersonation attempt, not proof of an active attack; legitimate replacements and neighboring networks can also explain the observation.',
    'Verify the BSSID, ownership, and any recent AP replacements with the administrator. Avoid connecting until verified; isolate or remove the device only if confirmed unauthorized.'),
  'wep-security': rule('critical', 'reported-configuration', 'WEP security reported',
    'The supplied configuration reports obsolete WEP protection. SignalSafe has not independently verified the device configuration or an exploit.',
    'Disable WEP. Configure WPA3, or WPA2-AES where WPA3 is unavailable; replace devices that cannot support these options and repeat the configuration review.'),
  'legacy-wpa-tkip': rule('medium', 'reported-configuration', 'Legacy WPA / TKIP security reported',
    'The supplied configuration reports legacy WPA/TKIP rather than modern wireless protection.',
    'Disable legacy WPA/TKIP. Enable WPA3 where supported or WPA2-AES, then verify client compatibility and configuration.'),
  'open-sensitive-business': rule('critical', 'reported-configuration', 'Open network carrying sensitive business traffic',
    'The survey explicitly reports no wireless encryption and sensitive business traffic on this network. This configuration creates exposure; it does not establish that an attack occurred.',
    'Stop carrying sensitive business traffic over the open wireless network. Enable WPA3 or WPA2-AES, and keep any public guest service separated from internal business resources.'),
  'open-network-review': rule('medium', 'reported-configuration', 'Open network requires a purpose review',
    'The network is reported as unencrypted, but sensitive traffic or safe public guest isolation has not been established. The available data does not justify a critical classification.',
    'Verify the intended use and traffic sensitivity. Enable WPA3 or WPA2-AES for business use; if intentionally public, isolate guest service from internal business resources.'),
  'guest-not-isolated': rule('medium', 'reported-configuration', 'Guest network not isolated from business resources',
    'The survey reports a public guest network without separation from internal business resources. No unauthorized access has been independently confirmed.',
    'Place guest service on an isolated guest network or VLAN and block access to internal business resources. Verify the separation with the administrator.'),
  'guest-isolation-unassessed': rule('medium', 'reported-configuration', 'Open public guest network isolation unassessed',
    'This is an intentionally public open network, but separation from sensitive business resources has not been assessed. Being open alone is not a critical finding.',
    'Verify and document guest isolation from internal business resources before treating public guest service as appropriate for the intended use.'),
  'confirmed-unauthorized-internal': rule('critical', 'administrator-confirmed', 'Administrator-reported unauthorized internal access point',
    'The survey explicitly reports that an unauthorized AP is connected to the internal business network and includes administrator evidence. This confirmation was supplied by the survey author, not independently established by SignalSafe.',
    'Have the administrator isolate or remove the confirmed unauthorized AP from the business network, review affected access, and document the remediation and inventory correction.'),
  'weak-indoor-signal': {
    severity: 'low',
    basis: 'coverage',
    title: 'Weak indoor signal',
    description:
      'Indoor readings below -70 dBm suggest weak coverage at the measured locations. Signal strength alone does not establish connection speed or reliability.',
    recommendations: [
      'Check access point placement and obstructions; move the access point toward the affected indoor locations where practical.',
      'If weak coverage remains, consider an additional approved access point with a wired connection.',
      'Repeat measurements at the affected locations after changes to confirm improvement.',
    ],
  },
  'fair-indoor-signal': {
    severity: 'low',
    basis: 'coverage',
    title: 'Fair indoor signal',
    description:
      'Indoor readings from -70 through -67 dBm indicate fair signal strength. Coverage may need improvement for applications that require a stronger signal.',
    recommendations: [
      'Check whether service at the affected locations meets the business needs and monitor signal strength.',
      'Consider adjusting access point placement or reducing physical obstructions, then repeat the survey.',
    ],
  },
  'possible-signal-leakage': {
    severity: 'medium',
    basis: 'coverage',
    title: 'Possible parking-lot signal leakage',
    description:
      'An approved access point was measured stronger than -67 dBm in the parking lot. Review whether this outdoor coverage is intended; this is not proof of unauthorized access.',
    recommendations: [
      'Confirm whether parking-lot coverage is intentional, including any approved outdoor guest service.',
      'If coverage extends beyond the intended area, consider lowering transmit power or repositioning the access point or antenna, while preserving needed indoor coverage.',
      'Repeat indoor and parking-lot measurements after changes to verify the intended coverage boundary.',
    ],
  },
  'unrecognized-access-point': {
    severity: 'medium',
    basis: 'potential-threat',
    title: 'Unrecognized access point',
    description:
      'The observed BSSID is absent from the approved access point inventory. It may belong to a neighbor or an undocumented device; this does not establish malicious activity.',
    recommendations: [
      'Ask the network administrator to verify the BSSID and ownership against the approved inventory.',
      'If the device is authorized, document it in the approved inventory; otherwise investigate its location and ownership before taking action.',
      'Avoid connecting business devices to the unverified access point during the review.',
    ],
  },
};

/**
 * Analyze a snapshot without changing measurements or the approved inventory.
 * Identity, configuration, and parking-lot findings are grouped by issue and BSSID. Indoor coverage is judged per location
 * from the strongest valid approved reading there, and grouped by location.
 * Call again with the current data after an edit, deletion, or survey replacement.
 */
export function analyzeWifiMeasurements(
  measurements: readonly Measurement[],
  approvedAccessPoints: readonly ApprovedAccessPoint[],
): WiFiFinding[] {
  const approvedBssids = new Set(approvedAccessPoints.map((ap) => normalizeBssid(ap.bssid)));
  const approvedSsids = new Set(approvedAccessPoints.filter(ap => ap.networkPurpose !== 'public-guest').map(ap => ap.ssid.trim()));
  const intendedOutdoorBssids = new Set(approvedAccessPoints.filter(ap => ap.intendedOutdoorCoverage).map(ap => normalizeBssid(ap.bssid)));
  const byId = new Map(measurements.map(measurement => [measurement.id, measurement]));
  const findings = new Map<string, WiFiFinding>();
  const affectedIds = new Map<string, Set<string>>();

  function addFinding(type: WiFiFindingType, key: string, context: string, measurementId: string) {
    const id = `${type}:${key}`;
    let finding = findings.get(id);
    if (!finding) {
      const details = FINDING_DETAILS[type];
      finding = {
        id,
        type,
        ...details,
        description: `${details.description} ${context}`,
        affectedMeasurementIds: [],
        evidence: [],
        recommendations: [...details.recommendations],
      };
      findings.set(id, finding);
      affectedIds.set(id, new Set());
    }
    const ids = affectedIds.get(id)!;
    if (!ids.has(measurementId)) {
      ids.add(measurementId);
      finding.affectedMeasurementIds.push(measurementId);
      const reading = byId.get(measurementId)!;
      finding.evidence.push({
        ...getSecurityConfiguration(reading), measurementId, locationName: reading.locationName,
        zone: reading.zone, ssid: reading.ssid, bssid: normalizeBssid(reading.bssid), signalDbm: reading.signalDbm,
      });
    }
  }

  const approvedIndoorByLocation = new Map<string, Measurement[]>();
  // Use the strongest supplied identity evidence across every observation of a BSSID.
  const identityByBssid = new Map<string, { type: WiFiFindingType; rank: number }>();
  for (const measurement of measurements) {
    const bssid = normalizeBssid(measurement.bssid);
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(bssid)) continue;
    const confirmed = getSecurityConfiguration(measurement).authorizationStatus === 'confirmed-unauthorized-internal';
    const suspected = !approvedBssids.has(bssid) && approvedSsids.has(measurement.ssid.trim());
    const rank = confirmed ? 3 : suspected ? 2 : !approvedBssids.has(bssid) ? 1 : 0;
    if (rank > (identityByBssid.get(bssid)?.rank ?? 0)) {
      identityByBssid.set(bssid, { rank, type: confirmed ? 'confirmed-unauthorized-internal'
        : suspected ? 'suspected-evil-twin' : 'unrecognized-access-point' });
    }
  }

  for (const measurement of measurements) {
    const bssid = normalizeBssid(measurement.bssid);
    const isApproved = approvedBssids.has(bssid);

    const config = getSecurityConfiguration(measurement);
    const add = (type: WiFiFindingType) => addFinding(type, bssid, `Access point BSSID: ${bssid || 'not supplied'}.`, measurement.id);

    // Identity findings are mutually exclusive, avoiding three counts for one impersonation concern.
    const identity = identityByBssid.get(bssid);
    if (identity) add(identity.type);
    if (config.securityMode === 'wep') add('wep-security');
    if (config.securityMode === 'wpa-tkip') add('legacy-wpa-tkip');
    if (config.networkPurpose === 'public-guest' && config.guestIsolation === 'not-isolated') add('guest-not-isolated');
    if (config.securityMode === 'open') {
      if (config.networkPurpose === 'sensitive-business') add('open-sensitive-business');
      else if (config.networkPurpose === 'public-guest') {
        if (config.guestIsolation === 'unknown') add('guest-isolation-unassessed');
      } else add('open-network-review');
    }

    if (measurement.zone === 'Indoor') {
      if (isApproved && isValidSignal(measurement.signalDbm)) {
        const key = indoorLocationKey(measurement);
        const group = approvedIndoorByLocation.get(key);
        if (group) group.push(measurement);
        else approvedIndoorByLocation.set(key, [measurement]);
      }
    } else if (
      measurement.zone === 'Parking Lot' &&
      isApproved &&
      isValidSignal(measurement.signalDbm) &&
      !intendedOutdoorBssids.has(bssid) &&
      measurement.signalDbm > WIFI_THRESHOLDS.parkingLotLeakageDbm
    ) {
      addFinding('possible-signal-leakage', bssid, `Access point BSSID: ${bssid}.`, measurement.id);
    } else if (measurement.zone === 'Parking Lot' && isApproved && intendedOutdoorBssids.has(bssid) &&
      isValidSignal(measurement.signalDbm) && measurement.signalDbm < WIFI_THRESHOLDS.weakIndoorDbm) {
      add('weak-outdoor-signal');
    }
  }

  for (const [key, readings] of approvedIndoorByLocation) {
    const strongest = Math.max(...readings.map((reading) => reading.signalDbm));
    const quality = classifyIndoorSignal(strongest);
    if (quality !== 'weak' && quality !== 'fair') continue;

    const type: WiFiFindingType = quality === 'weak' ? 'weak-indoor-signal' : 'fair-indoor-signal';
    const location = readings[0].locationName.trim();
    for (const reading of readings) {
      if (classifyIndoorSignal(reading.signalDbm) === quality) {
        addFinding(type, key, `Location: ${location}.`, reading.id);
      }
    }
  }

  return [...findings.values()];
}
