import type { Measurement } from '../types';
import type { MapPoint } from './signalEstimate';
import { estimateSignalAt } from './signalEstimate';
import { HEAT_CELL_STEP } from './heatmapGrid';
import { WIFI_THRESHOLDS } from './wifiAnalysis';

export interface ExtenderType {
  id: string;
  name: string;
  /** Typical one-device price in USD. */
  priceUsd: number;
  /** Max rated wireless link speed in Mbps. */
  maxSpeedMbps: number;
  /** Effective indoor coverage radius in map units (0-100). */
  coverageRadius: number;
  /** Whether the device needs a wired ethernet backhaul. */
  wiredBackhaul: boolean;
  /** Short consumer-facing description. */
  description: string;
}

export const EXTENDER_TYPES: ExtenderType[] = [
  {
    id: 'mesh-node-wifi6',
    name: 'Wi-Fi 6 mesh node (wired backhaul)',
    priceUsd: 150,
    maxSpeedMbps: 1800,
    coverageRadius: 26,
    wiredBackhaul: true,
    description:
      'Best throughput and reliability when an ethernet jack is available. Lowest latency for streaming and calls.',
  },
  {
    id: 'mesh-node-wifi6-wireless',
    name: 'Wi-Fi 6 mesh node (wireless backhaul)',
    priceUsd: 130,
    maxSpeedMbps: 1200,
    coverageRadius: 22,
    wiredBackhaul: false,
    description:
      'Easy placement anywhere there is power. Wireless backhaul halves the available speed compared with a wired node.',
  },
  {
    id: 'wifi6-range-extender',
    name: 'Wi-Fi 6 range extender',
    priceUsd: 60,
    maxSpeedMbps: 1500,
    coverageRadius: 18,
    wiredBackhaul: false,
    description:
      'Cheapest option for a single weak room. Single-band repeaters lose about half the link speed; dual-band models perform better.',
  },
  {
    id: 'wifi5-range-extender',
    name: 'Wi-Fi 5 range extender (budget)',
    priceUsd: 30,
    maxSpeedMbps: 750,
    coverageRadius: 16,
    wiredBackhaul: false,
    description:
      'Lowest cost. Suitable for light browsing in a small dead zone, but expect slower speeds and more congestion.',
  },
];

export interface ExtenderTypePick {
  type: ExtenderType;
  score: number;
  reason: string;
}

export interface ExtenderRecommendation {
  id: string;
  point: MapPoint;
  signalDbm: number;
  /** Average signal improvement (dB) a nearby extender would provide, estimated against the weak cells it covers. */
  estimatedLiftDb: number;
  /** Number of weak coverage cells this extender would serve. */
  coverageCellCount: number;
  /** Distance (in map units, 0-100) to the nearest existing reading. */
  nearestReadingDistance: number;
  nearestReadingName: string;
  rationale: string;
  /** Recommended extender type for this spot, balancing cost, coverage, and speed. */
  recommendedType: ExtenderTypePick;
}

const EXTENDER_COVERAGE_RADIUS = 22;
const MIN_SPACING = 24;
const MAX_EXTENDERS = 5;

interface WeakCell extends MapPoint {
  signalDbm: number;
}

/** Only indoor measurements with usable coordinates and signal can support indoor placements. */
export function getIndoorExtenderReadings(measurements: readonly Measurement[]): Measurement[] {
  return measurements.filter(reading => reading.zone === 'Indoor' &&
    Number.isFinite(reading.x) && reading.x >= 0 && reading.x <= 100 &&
    Number.isFinite(reading.y) && reading.y >= 0 && reading.y <= 100 &&
    Number.isFinite(reading.signalDbm) && reading.signalDbm >= -120 && reading.signalDbm <= 0);
}

function collectWeakCells(measurements: readonly Measurement[]): WeakCell[] {
  const cells: WeakCell[] = [];
  for (let y = HEAT_CELL_STEP / 2; y < 100; y += HEAT_CELL_STEP) {
    for (let x = HEAT_CELL_STEP / 2; x < 100; x += HEAT_CELL_STEP) {
      const estimate = estimateSignalAt({ x, y }, measurements);
      if (estimate && estimate.signalDbm < WIFI_THRESHOLDS.weakIndoorDbm) {
        cells.push({ x, y, signalDbm: estimate.signalDbm });
      }
    }
  }
  return cells;
}

function isIndoor(point: MapPoint): boolean {
  return point.y < 74;
}

function nearestReading(point: MapPoint, measurements: readonly Measurement[]) {
  let best = measurements[0];
  let bestDist = Infinity;
  for (const m of measurements) {
    const dist = Math.hypot(m.x - point.x, m.y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = m;
    }
  }
  return { measurement: best, distance: bestDist };
}

/**
 * Recommend extender placements by clustering weak-coverage cells and picking
 * the centroid of each cluster. Indoor-only — extenders are not suggested outdoors.
 */
export function recommendExtenderPlacements(
  measurements: readonly Measurement[],
): ExtenderRecommendation[] {
  const indoorReadings = getIndoorExtenderReadings(measurements);
  if (indoorReadings.length === 0) return [];

  const weakCells = collectWeakCells(indoorReadings).filter(isIndoor);
  if (weakCells.length === 0) return [];

  const remaining = [...weakCells];
  const recommendations: ExtenderRecommendation[] = [];

  while (remaining.length > 0 && recommendations.length < MAX_EXTENDERS) {
    let bestCenter: WeakCell = remaining[0];
    let bestCovered: WeakCell[] = [];

    for (const candidate of remaining) {
      const covered = remaining.filter(
        (cell) => Math.hypot(cell.x - candidate.x, cell.y - candidate.y) <= EXTENDER_COVERAGE_RADIUS,
      );
      if (covered.length > bestCovered.length) {
        bestCovered = covered;
        bestCenter = candidate;
      }
    }

    const avgSignal = bestCovered.reduce((sum, c) => sum + c.signalDbm, 0) / bestCovered.length;
    const target = WIFI_THRESHOLDS.fairIndoorMaxDbm + 3;
    const lift = Math.max(0, Math.round(target - avgSignal));
    const nearest = nearestReading(bestCenter, indoorReadings);
    const room = describeRoom(bestCenter);
    const recommendedType = pickExtenderType(bestCovered.length, lift);

    recommendations.push({
      id: `ext-${recommendations.length + 1}`,
      point: { x: bestCenter.x, y: bestCenter.y },
      signalDbm: Math.round(avgSignal),
      estimatedLiftDb: lift,
      coverageCellCount: bestCovered.length,
      nearestReadingDistance: Math.round(nearest.distance),
      nearestReadingName: nearest.measurement?.locationName ?? 'Unknown',
      rationale: `Centered over ${bestCovered.length} weak coverage cells in ${room}. Current average signal ${Math.round(
        avgSignal,
      )} dBm; the planning target is ${target} dBm. Confirm connectivity requirements for the selected device and re-survey after installation.`,
      recommendedType,
    });

    for (let i = remaining.length - 1; i >= 0; i--) {
      const cell = remaining[i];
      const tooClose = recommendations.some(
        (rec) => Math.hypot(rec.point.x - cell.x, rec.point.y - cell.y) < MIN_SPACING,
      );
      if (tooClose) remaining.splice(i, 1);
    }
  }

  return recommendations;
}

function describeRoom(point: MapPoint): string {
  if (point.x < 35 && point.y < 52) return 'the front counter / storage area';
  if (point.x >= 35 && point.x < 68 && point.y < 52) return 'the dining room';
  if (point.x >= 68 && point.y < 28) return 'the back office';
  if (point.x >= 68 && point.y >= 28 && point.y < 45) return 'the kitchen corridor';
  if (point.x >= 68 && point.y >= 45) return 'the kitchen';
  return 'the storage area';
}

/**
 * Pick the best extender type for a given spot by balancing cost, coverage, and speed.
 * Coverage fit is weighted most (an extender that cannot cover the weak area is useless),
 * then speed adequacy, then cost. Wired-backhaul types are preferred when the coverage
 * need is large, since wireless backhaul halves available throughput.
 */
export function pickExtenderType(
  coverageCellCount: number,
  estimatedLiftDb: number,
): ExtenderTypePick {
  // Approximate the weak cells as an equal-area circle; do not reward excess
  // coverage for a small patch. This is a planning heuristic, not a site measurement.
  const requiredRadius = Math.min(EXTENDER_COVERAGE_RADIUS,
    Math.sqrt(Math.max(1, coverageCellCount) * HEAT_CELL_STEP ** 2 / Math.PI));
  const minPrice = Math.min(...EXTENDER_TYPES.map(type => type.priceUsd));
  const maxPrice = Math.max(...EXTENDER_TYPES.map(type => type.priceUsd));
  let bestScore = -Infinity;
  let best: ExtenderTypePick | null = null;

  for (const type of EXTENDER_TYPES) {
    const coverageFit = Math.min(1, type.coverageRadius / requiredRadius);
    const coverageScore = coverageFit * 60;

    const speedAdequacy = Math.min(1, type.maxSpeedMbps / Math.max(600, estimatedLiftDb * 80 + 400));
    const speedScore = speedAdequacy * 25;

    const costScore = maxPrice === minPrice ? 15 : 15 * (maxPrice - type.priceUsd) / (maxPrice - minPrice);

    const largeAreaPenalty = type.coverageRadius < requiredRadius ? -25 : 0;

    const total = coverageScore + speedScore + costScore + largeAreaPenalty;

    if (total > bestScore) {
      bestScore = total;
      const reason =
        type.coverageRadius >= requiredRadius
          ? `Fits the estimated weak-area size; rated link speed up to ${type.maxSpeedMbps} Mbps, about $${type.priceUsd}.`
          : `Lighter coverage (radius ${type.coverageRadius} units) with a rated link speed of ${type.maxSpeedMbps} Mbps for about $${type.priceUsd}; best when the dead zone is small.`;
      best = { type, score: Math.round(total * 10) / 10, reason };
    }
  }

  return best ?? { type: EXTENDER_TYPES[0], score: 0, reason: 'Default pick.' };
}
