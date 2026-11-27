import { degToRad, normalizeBearing, signedAngleDelta } from './geo';

export interface PlaysLikeInput {
  rawDistanceYards: number;
  /** Positive means the target is uphill from the ball; negative means downhill. */
  elevationDeltaFt: number;
  windSpeedMph: number;
  /** Compass bearing the wind is coming FROM. */
  windFromDeg: number;
  /** Compass bearing of the shot. */
  shotBearingDeg: number;
  temperatureF: number;
  altitudeFt: number;
}

export interface PlaysLikeResult {
  rawDistanceYards: number;
  adjustedDistanceYards: number;
  elevationAdjustmentYards: number;
  windAdjustmentYards: number;
  densityAdjustmentYards: number;
  /** Positive means the wind pushes the ball right; negative means left. */
  crosswindRightMph: number;
  /** Positive means aim right; negative means aim left. */
  aimOffsetYards: number;
  /** Positive headwind component, negative tailwind component. */
  headwindComponentMph: number;
  densityFactor: number;
}

/**
 * Calculates a transparent tour-caddie "plays like" number.
 *
 * Model constants are intentionally simple and testable:
 * - elevation: 1 yard per 3 feet of elevation change
 * - headwind: +0.9 yards per mph at a 150-yard shot, scaled linearly
 * - tailwind: -0.55 yards per mph at a 150-yard shot, scaled linearly
 * - crosswind aim: 0.55 yards per mph at a 150-yard shot, scaled linearly
 * - temperature: ball carries about 0.12% farther per °F above 70°F
 * - altitude: ball carries about 2.0% farther per 1,000 ft
 */
export function calculatePlaysLike(input: PlaysLikeInput): PlaysLikeResult {
  const raw = Math.max(0, input.rawDistanceYards);
  const scale = Math.max(raw, 1) / 150;
  const elevationAdjustmentYards = input.elevationDeltaFt / 3;

  const windAttackAngle = degToRad(signedAngleDelta(input.windFromDeg - input.shotBearingDeg));
  const headwindComponentMph = input.windSpeedMph * Math.cos(windAttackAngle);
  const windRate = headwindComponentMph >= 0 ? 0.9 : 0.55;
  const windAdjustmentYards = headwindComponentMph * windRate * scale;

  const windTowardDeg = normalizeBearing(input.windFromDeg + 180);
  const crossAngle = degToRad(signedAngleDelta(windTowardDeg - input.shotBearingDeg));
  const crosswindRightMph = input.windSpeedMph * Math.sin(crossAngle);
  const aimOffsetYards = -crosswindRightMph * 0.55 * scale;

  const temperatureCarryFactor = (input.temperatureF - 70) * 0.0012;
  const altitudeCarryFactor = input.altitudeFt * 0.00002;
  const densityFactor = 1 - temperatureCarryFactor - altitudeCarryFactor;
  const densityAdjustmentYards = -raw * (temperatureCarryFactor + altitudeCarryFactor);

  const adjustedDistanceYards = Math.max(
    0,
    raw + elevationAdjustmentYards + windAdjustmentYards + densityAdjustmentYards,
  );

  return {
    rawDistanceYards: raw,
    adjustedDistanceYards,
    elevationAdjustmentYards,
    windAdjustmentYards,
    densityAdjustmentYards,
    crosswindRightMph,
    aimOffsetYards,
    headwindComponentMph,
    densityFactor,
  };
}

export function windLabel(result: PlaysLikeResult): string {
  const head = Math.abs(result.headwindComponentMph);
  const cross = Math.abs(result.crosswindRightMph);
  const parts: string[] = [];
  if (head >= 0.5) parts.push(`${head.toFixed(0)} mph ${result.headwindComponentMph >= 0 ? 'into' : 'helping'}`);
  if (cross >= 0.5) parts.push(`${cross.toFixed(0)} mph ${result.crosswindRightMph >= 0 ? 'left-to-right' : 'right-to-left'}`);
  return parts.length ? parts.join(' · ') : 'calm';
}

export function signedYards(value: number): string {
  const magnitude = Math.round(Math.abs(value));
  if (magnitude === 0) return '0';
  return `${value > 0 ? '+' : '−'}${magnitude}`;
}
