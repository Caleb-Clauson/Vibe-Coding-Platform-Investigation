import type { MapPoint } from './signalEstimate';
import type { Measurement } from '../types';
import { WALLS } from '../map/floorLayout';

export type ObstacleMaterial = 'drywall' | 'concrete' | 'brick' | 'metal' | 'glass' | 'appliance';

export interface Obstacle {
  id: string;
  /** Wall segment or box defining the obstacle. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  material: ObstacleMaterial;
  /** Display label. */
  label: string;
  /** Estimated signal attenuation in dB at 5 GHz. */
  attenuationDb: number;
  /** Confidence in the estimate: inferred from layout, not measured. */
  inferred: boolean;
}

export interface InterferenceImpact {
  obstacleId: string;
  /** Weak measurements whose straight-line path to the nearest access point crosses this obstacle. */
  affectedReadings: string[];
  /** Combined attenuation along the worst affected path. */
  estimatedLossDb: number;
}

export interface InterferenceReport {
  obstacles: Obstacle[];
  impacts: InterferenceImpact[];
}

const MATERIAL_ATTENUATION: Record<ObstacleMaterial, number> = {
  drywall: 4,
  concrete: 18,
  brick: 12,
  metal: 24,
  glass: 3,
  appliance: 16,
};

/**
 * Static obstacle catalog inferred from the floor layout walls.
 * Materials are assumptions based on typical small-business construction.
 */
export const OBSTACLES: Obstacle[] = WALLS.map((wall, index) => {
  const isExteriorOrKitchen = index === 2 || index === 3 || index === 4;
  const material: ObstacleMaterial = isExteriorOrKitchen ? 'concrete' : 'drywall';
  const labels = [
    'Front counter / dining partition',
    'Storage / interior partition',
    'Dining / back office exterior wall',
    'Back office / kitchen partition',
    'Kitchen / storage partition',
  ];
  return {
    id: `obs-${index + 1}`,
    x1: wall.x1,
    y1: wall.y1,
    x2: wall.x2,
    y2: wall.y2,
    material,
    label: labels[index] ?? `Wall ${index + 1}`,
    attenuationDb: MATERIAL_ATTENUATION[material],
    inferred: true,
  };
});

/** Extra point obstacles (appliances, metal shelving) inferred from room context. */
export const POINT_OBSTACLES: Obstacle[] = [
  {
    id: 'obs-kitchen-appliances',
    x1: 70,
    y1: 47,
    x2: 96,
    y2: 70,
    material: 'appliance',
    label: 'Kitchen appliances & metal exhaust hood',
    attenuationDb: MATERIAL_ATTENUATION.appliance,
    inferred: true,
  },
  {
    id: 'obs-storage-shelving',
    x1: 4,
    y1: 54,
    x2: 32,
    y2: 70,
    material: 'metal',
    label: 'Storage metal shelving units',
    attenuationDb: MATERIAL_ATTENUATION.metal,
    inferred: true,
  },
];

const ALL_OBSTACLES: Obstacle[] = [...OBSTACLES, ...POINT_OBSTACLES];

/** Treat an obstacle as a line segment; test whether it intersects the path a→b. */
function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const d1x = bx - ax, d1y = by - ay;
  const d2x = dx - cx, d2y = dy - cy;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-9) return false;
  const t = ((cx - ax) * d2y - (cy - ay) * d2x) / denom;
  const u = ((cx - ax) * d1y - (cy - ay) * d1x) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function pathCrossesObstacle(from: MapPoint, to: MapPoint, obstacle: Obstacle): boolean {
  return segmentsIntersect(from.x, from.y, to.x, to.y, obstacle.x1, obstacle.y1, obstacle.x2, obstacle.y2);
}

/** Find the strongest indoor approved-style reading to use as a proxy access-point location. */
function proxyAccessPoints(measurements: readonly Measurement[]): MapPoint[] {
  const indoor = measurements.filter((m) => m.zone === 'Indoor');
  if (indoor.length === 0) return [];
  const sorted = [...indoor].sort((a, b) => b.signalDbm - a.signalDbm);
  const top = sorted.slice(0, 2);
  return top.map((m) => ({ x: m.x, y: m.y }));
}

/**
 * Estimate which obstacles sit between access points and weak readings.
 * Weak readings (below -70 dBm) are traced toward the strongest proxy APs;
 * each obstacle crossed along that path is reported with its attenuation.
 */
export function analyzeInterference(
  measurements: readonly Measurement[],
): InterferenceReport {
  const aps = proxyAccessPoints(measurements);
  if (aps.length === 0 || measurements.length === 0) {
    return { obstacles: ALL_OBSTACLES, impacts: [] };
  }

  const weak = measurements.filter((m) => m.zone === 'Indoor' && m.signalDbm < -70);
  const impacts = new Map<string, InterferenceImpact>();

  for (const reading of weak) {
    const from = { x: reading.x, y: reading.y };
    let bestAp: MapPoint | null = null;
    let bestApDist = Infinity;
    for (const ap of aps) {
      const d = Math.hypot(ap.x - from.x, ap.y - from.y);
      if (d < bestApDist) {
        bestApDist = d;
        bestAp = ap;
      }
    }
    if (!bestAp) continue;

    for (const obstacle of ALL_OBSTACLES) {
      if (pathCrossesObstacle(from, bestAp, obstacle)) {
        const existing = impacts.get(obstacle.id);
        if (existing) {
          if (!existing.affectedReadings.includes(reading.id)) {
            existing.affectedReadings.push(reading.id);
          }
          existing.estimatedLossDb = Math.max(existing.estimatedLossDb, obstacle.attenuationDb);
        } else {
          impacts.set(obstacle.id, {
            obstacleId: obstacle.id,
            affectedReadings: [reading.id],
            estimatedLossDb: obstacle.attenuationDb,
          });
        }
      }
    }
  }

  return {
    obstacles: ALL_OBSTACLES,
    impacts: [...impacts.values()].sort((a, b) => b.estimatedLossDb - a.estimatedLossDb),
  };
}

export const MATERIAL_LABELS: Record<ObstacleMaterial, string> = {
  drywall: 'Drywall / interior partition',
  concrete: 'Concrete / exterior wall',
  brick: 'Brick',
  metal: 'Metal shelving / door',
  glass: 'Glass partition',
  appliance: 'Kitchen appliances / hood',
};
