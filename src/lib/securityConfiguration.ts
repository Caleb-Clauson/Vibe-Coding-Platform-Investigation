import {
  SECURITY_MODES, NETWORK_PURPOSES, GUEST_ISOLATION_OPTIONS, AUTHORIZATION_STATUSES,
  type SecurityConfiguration, type SecurityMode, type NetworkPurpose, type GuestIsolation,
} from '../types';

export const SECURITY_LABELS: Record<SecurityMode, string> = {
  unknown: 'Unknown / Not assessed', open: 'Open / No encryption', wep: 'WEP',
  'wpa-tkip': 'WPA / TKIP', 'wpa2-personal-aes': 'WPA2-Personal (AES)',
  'wpa2-enterprise': 'WPA2-Enterprise', 'wpa3-personal': 'WPA3-Personal',
  'wpa3-enterprise': 'WPA3-Enterprise', 'wpa2-wpa3-transition': 'WPA2/WPA3 Transition Mode',
};
export const PURPOSE_LABELS: Record<NetworkPurpose, string> = {
  unknown: 'Unknown / Not assessed', business: 'Business (traffic sensitivity not assessed)',
  'sensitive-business': 'Sensitive business traffic', 'public-guest': 'Intentionally public guest network',
};
export const ISOLATION_LABELS: Record<GuestIsolation, string> = {
  unknown: 'Unknown / Not assessed', isolated: 'Isolated from internal business resources',
  'not-isolated': 'Not isolated from internal business resources',
};

function option<T extends string>(values: readonly T[], value: unknown, fallback: T): T {
  return values.find(candidate => candidate === value) ?? fallback;
}

/** Missing or invalid saved configuration is unassessed, never evidence of an insecure protocol. */
export function getSecurityConfiguration(value: SecurityConfiguration): Required<SecurityConfiguration> {
  const evidenceNotes = typeof value.evidenceNotes === 'string' ? value.evidenceNotes.trim().slice(0, 500) : '';
  return {
    securityMode: option(SECURITY_MODES, value.securityMode, 'unknown'),
    networkPurpose: option(NETWORK_PURPOSES, value.networkPurpose, 'unknown'),
    guestIsolation: option(GUEST_ISOLATION_OPTIONS, value.guestIsolation, 'unknown'),
    authorizationStatus: evidenceNotes
      ? option(AUTHORIZATION_STATUSES, value.authorizationStatus, 'unknown') : 'unknown',
    evidenceNotes,
  };
}
