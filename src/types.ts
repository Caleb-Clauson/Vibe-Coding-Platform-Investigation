export const ZONES = ['Indoor', 'Parking Lot'] as const;

export type Zone = (typeof ZONES)[number];

export const SECURITY_MODES = ['unknown', 'open', 'wep', 'wpa-tkip', 'wpa2-personal-aes', 'wpa2-enterprise', 'wpa3-personal', 'wpa3-enterprise', 'wpa2-wpa3-transition'] as const;
export type SecurityMode = (typeof SECURITY_MODES)[number];
export const NETWORK_PURPOSES = ['unknown', 'business', 'sensitive-business', 'public-guest'] as const;
export type NetworkPurpose = (typeof NETWORK_PURPOSES)[number];
export const GUEST_ISOLATION_OPTIONS = ['unknown', 'isolated', 'not-isolated'] as const;
export type GuestIsolation = (typeof GUEST_ISOLATION_OPTIONS)[number];
export const AUTHORIZATION_STATUSES = ['unknown', 'confirmed-unauthorized-internal'] as const;
export type AuthorizationStatus = (typeof AUTHORIZATION_STATUSES)[number];

export interface SecurityConfiguration {
  /** Optional for saved surveys created before security assessment was introduced. */
  securityMode?: SecurityMode;
  networkPurpose?: NetworkPurpose;
  guestIsolation?: GuestIsolation;
  authorizationStatus?: AuthorizationStatus;
  evidenceNotes?: string;
}

export interface Measurement extends SecurityConfiguration {
  id: string;
  locationName: string;
  zone: Zone;
  x: number;
  y: number;
  ssid: string;
  bssid: string;
  signalDbm: number;
}

export type MeasurementInput = Omit<Measurement, 'id'>;

export type WiFiFindingType =
  | 'weak-indoor-signal'
  | 'fair-indoor-signal'
  | 'weak-outdoor-signal'
  | 'possible-signal-leakage'
  | 'unrecognized-access-point'
  | 'suspected-evil-twin'
  | 'wep-security'
  | 'legacy-wpa-tkip'
  | 'open-sensitive-business'
  | 'open-network-review'
  | 'guest-not-isolated'
  | 'guest-isolation-unassessed'
  | 'confirmed-unauthorized-internal';

export type FindingSeverity = 'critical' | 'medium' | 'low';
export type FindingBasis = 'coverage' | 'potential-threat' | 'reported-configuration' | 'administrator-confirmed';

export interface FindingEvidence extends Required<SecurityConfiguration> {
  measurementId: string;
  locationName: string;
  zone: Zone;
  ssid: string;
  bssid: string;
  signalDbm: number;
}

export interface WiFiFinding {
  /** Stable for the same issue type and normalized BSSID across survey edits. */
  id: string;
  type: WiFiFindingType;
  severity: FindingSeverity;
  basis: FindingBasis;
  title: string;
  description: string;
  affectedMeasurementIds: string[];
  evidence: FindingEvidence[];
  recommendations: string[];
}

export interface RiskAssessment {
  total: number;
  critical: number;
  medium: number;
  low: number;
  overallRisk: FindingSeverity | null;
  status: 'issues-found' | 'no-issues-detected' | 'insufficient-data';
  assessedReadings: number;
  unassessedReadings: number;
}
