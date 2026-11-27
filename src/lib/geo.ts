import type { Hole, LatLon, LocalPoint, PinSheet, TargetMath, Yardages } from '../types/golf';

export const EARTH_RADIUS_YARDS = 6_371_000 * 1.0936132983377078;
export const METERS_TO_YARDS = 1.0936132983377078;

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function normalizeBearing(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Signed smallest angular delta in degrees, in the range [-180, 180). */
export function signedAngleDelta(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

export function metersToYards(meters: number): number {
  return meters * METERS_TO_YARDS;
}

/** Great-circle distance using the haversine formula, returned in exact yards. */
export function haversineYards(a: LatLon, b: LatLon): number {
  const phi1 = degToRad(a.lat);
  const phi2 = degToRad(b.lat);
  const deltaPhi = degToRad(b.lat - a.lat);
  const deltaLambda = degToRad(b.lon - a.lon);

  const sinHalfPhi = Math.sin(deltaPhi / 2);
  const sinHalfLambda = Math.sin(deltaLambda / 2);
  const h =
    sinHalfPhi * sinHalfPhi +
    Math.cos(phi1) * Math.cos(phi2) * sinHalfLambda * sinHalfLambda;

  return 2 * EARTH_RADIUS_YARDS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Initial great-circle bearing from point a to point b. 0 is north, 90 is east. */
export function bearingDegrees(a: LatLon, b: LatLon): number {
  const phi1 = degToRad(a.lat);
  const phi2 = degToRad(b.lat);
  const deltaLambda = degToRad(b.lon - a.lon);
  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  return normalizeBearing(radToDeg(Math.atan2(y, x)));
}

/** Destination point after traveling distanceYards on bearingDeg from origin. */
export function destinationPoint(origin: LatLon, bearingDeg: number, distanceYards: number): LatLon {
  const angularDistance = distanceYards / EARTH_RADIUS_YARDS;
  const bearing = degToRad(bearingDeg);
  const phi1 = degToRad(origin.lat);
  const lambda1 = degToRad(origin.lon);

  const sinPhi2 =
    Math.sin(phi1) * Math.cos(angularDistance) +
    Math.cos(phi1) * Math.sin(angularDistance) * Math.cos(bearing);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const lambda2 =
    lambda1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(phi1),
      Math.cos(angularDistance) - Math.sin(phi1) * Math.sin(phi2),
    );

  return { lat: radToDeg(phi2), lon: radToDeg(lambda2) };
}

/**
 * Projects a coordinate into hole-local yards relative to the tee.
 * x is positive to the golfer's right when facing along the hole bearing;
 * y is positive forward along the hole bearing.
 */
export function projectLatLonToLocal(point: LatLon, hole: Pick<Hole, 'tee' | 'bearingDeg'>): LocalPoint {
  const bearing = degToRad(hole.bearingDeg);
  const averageLat = degToRad((point.lat + hole.tee.lat) / 2);
  const north = degToRad(point.lat - hole.tee.lat) * EARTH_RADIUS_YARDS;
  const east = degToRad(point.lon - hole.tee.lon) * EARTH_RADIUS_YARDS * Math.cos(averageLat);

  return {
    x: east * Math.cos(bearing) - north * Math.sin(bearing),
    y: east * Math.sin(bearing) + north * Math.cos(bearing),
  };
}

/** Inverse of projectLatLonToLocal for distances used on a golf hole. */
export function localPointToLatLon(point: LocalPoint, hole: Pick<Hole, 'tee' | 'bearingDeg'>): LatLon {
  const bearing = degToRad(hole.bearingDeg);
  const east = point.y * Math.sin(bearing) + point.x * Math.cos(bearing);
  const north = point.y * Math.cos(bearing) - point.x * Math.sin(bearing);
  const lat = hole.tee.lat + radToDeg(north / EARTH_RADIUS_YARDS);
  const lon = hole.tee.lon + radToDeg(east / (EARTH_RADIUS_YARDS * Math.cos(degToRad(lat))));
  return { lat, lon };
}

export function defaultPinSheet(): PinSheet {
  return {
    xFromCenterYards: 0,
    yFromCenterYards: 0,
    note: '',
    updatedAt: new Date(0).toISOString(),
  };
}

export interface PlayingHoleGeometry {
  /** Lateral green-center position in the original tee-shot frame. */
  greenX: number;
  /** Forward green-center position in the original tee-shot frame. */
  greenY: number;
  /** Final approach angle relative to the original tee bearing, in radians. */
  approachAngleRad: number;
}

/**
 * Converts scorecard playing length into tee-frame green geometry for a dogleg.
 * The scorecard length is measured along the two playing segments, while GPS
 * coordinates use the resulting straight-line green position.
 */
export function playingHoleGeometry(hole: Pick<Hole, 'lengthYards' | 'dogleg'>): PlayingHoleGeometry {
  if (!hole.dogleg) return { greenX: 0, greenY: hole.lengthYards, approachAngleRad: 0 };
  const at = Math.max(1, Math.min(hole.lengthYards - 1, hole.dogleg.atYards));
  const remaining = Math.max(1, hole.lengthYards - at);
  const offset = hole.dogleg.offsetYards;
  const forwardAfterTurn = Math.sqrt(Math.max(1, remaining * remaining - offset * offset));
  return {
    greenX: offset,
    greenY: at + forwardAfterTurn,
    approachAngleRad: Math.atan2(offset, forwardAfterTurn),
  };
}

export function clampPinSheet(
  sheet: Pick<PinSheet, 'xFromCenterYards' | 'yFromCenterYards'>,
  hole: Hole,
): Pick<PinSheet, 'xFromCenterYards' | 'yFromCenterYards'> {
  const radiusX = Math.max(1, hole.green.widthYards / 2 - 1);
  const radiusY = Math.max(1, hole.green.depthYards / 2 - 1);
  const x = Number.isFinite(sheet.xFromCenterYards) ? sheet.xFromCenterYards : 0;
  const y = Number.isFinite(sheet.yFromCenterYards) ? sheet.yFromCenterYards : 0;
  const ellipseUnits = (x / radiusX) ** 2 + (y / radiusY) ** 2;
  const scale = ellipseUnits > 1 ? 1 / Math.sqrt(ellipseUnits) : 1;
  return {
    xFromCenterYards: x * scale,
    yFromCenterYards: y * scale,
  };
}

/** Returns the exact pin coordinate for a hole and pin-sheet placement. */
export function pinLatLon(hole: Hole, sheet?: PinSheet | null): LatLon {
  if (!sheet) return hole.green.center;
  const clamped = clampPinSheet(sheet, hole);
  if (hole.approachBearingDeg !== undefined) {
    return localPointToLatLon(
      { x: clamped.xFromCenterYards, y: clamped.yFromCenterYards },
      { tee: hole.green.center, bearingDeg: hole.approachBearingDeg },
    );
  }
  const geometry = playingHoleGeometry(hole);
  const forwardX = Math.sin(geometry.approachAngleRad);
  const forwardY = Math.cos(geometry.approachAngleRad);
  const rightX = Math.cos(geometry.approachAngleRad);
  const rightY = -Math.sin(geometry.approachAngleRad);
  return localPointToLatLon(
    {
      x: geometry.greenX + rightX * clamped.xFromCenterYards + forwardX * clamped.yFromCenterYards,
      y: geometry.greenY + rightY * clamped.xFromCenterYards + forwardY * clamped.yFromCenterYards,
    },
    hole,
  );
}

/** Front, center, back, and exact pin distances in yards from ball. */
export function greenYardages(ball: LatLon, hole: Hole, sheet?: PinSheet | null): Yardages {
  return {
    front: haversineYards(ball, hole.green.front),
    center: haversineYards(ball, hole.green.center),
    back: haversineYards(ball, hole.green.back),
    pin: haversineYards(ball, pinLatLon(hole, sheet)),
  };
}

/** Tour caddie two-segment math: ball to target, then target to pin. */
export function twoSegmentTargetMath(ball: LatLon, target: LatLon, pin: LatLon): TargetMath {
  const carry = haversineYards(ball, target);
  const remaining = haversineYards(target, pin);
  return {
    carry,
    remaining,
    totalDirect: haversineYards(ball, pin),
  };
}

export interface PinPaces {
  fromFront: number;
  fromBack: number;
  fromLeft: number;
  fromRight: number;
}

/** Converts a pin-sheet placement into edge paces in whole rounded yards. */
export function pinPaces(sheet: PinSheet, hole: Hole): PinPaces {
  const clamped = clampPinSheet(sheet, hole);
  const radiusX = hole.green.widthYards / 2;
  const radiusY = hole.green.depthYards / 2;
  const halfWidthAtPinDepth = radiusX * Math.sqrt(Math.max(0, 1 - (clamped.yFromCenterYards / radiusY) ** 2));
  const halfDepthAtPinWidth = radiusY * Math.sqrt(Math.max(0, 1 - (clamped.xFromCenterYards / radiusX) ** 2));
  return {
    fromFront: Math.round(clamped.yFromCenterYards + halfDepthAtPinWidth),
    fromBack: Math.round(halfDepthAtPinWidth - clamped.yFromCenterYards),
    fromLeft: Math.round(clamped.xFromCenterYards + halfWidthAtPinDepth),
    fromRight: Math.round(halfWidthAtPinDepth - clamped.xFromCenterYards),
  };
}

export function formatYards(value: number): string {
  return `${Math.round(value)}`;
}

export function formatPreciseYards(value: number): string {
  return value.toFixed(1);
}

export interface NearestHoleMatch {
  hole: Hole;
  distanceYards: number;
  nearTee: boolean;
}

/**
 * Finds the closest hole to a live GPS coordinate by checking distance to each hole's
 * tee, green center, and OSM centerline waypoints (if present).
 */
export function findNearestHole(position: LatLon, holes: Hole[]): NearestHoleMatch | null {
  if (holes.length === 0) return null;
  let best: NearestHoleMatch | null = null;

  for (const hole of holes) {
    const teeDist = haversineYards(position, hole.tee);
    let minDist = Math.min(teeDist, haversineYards(position, hole.green.center));
    if (hole.centerline && hole.centerline.length >= 2) {
      for (const [cx, cy] of hole.centerline) {
        const pt = localPointToLatLon({ x: cx, y: cy }, hole);
        const d = haversineYards(position, pt);
        if (d < minDist) minDist = d;
      }
    }
    if (!best || minDist < best.distanceYards) {
      best = { hole, distanceYards: minDist, nearTee: teeDist <= 45 };
    }
  }
  return best;
}
