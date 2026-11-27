import { describe, expect, it } from 'vitest';
import { calculatePlaysLike, signedYards, windLabel } from '../playsLike';

const base = {
  rawDistanceYards: 150,
  elevationDeltaFt: 0,
  windSpeedMph: 0,
  windFromDeg: 0,
  shotBearingDeg: 0,
  temperatureF: 70,
  altitudeFt: 0,
};

describe('plays-like physics engine', () => {
  it('adds one yard per three feet of uphill elevation', () => {
    const result = calculatePlaysLike({ ...base, elevationDeltaFt: 30 });
    expect(result.elevationAdjustmentYards).toBeCloseTo(10, 9);
    expect(result.adjustedDistanceYards).toBeCloseTo(160, 9);
  });

  it('subtracts distance for downhill elevation', () => {
    const result = calculatePlaysLike({ ...base, elevationDeltaFt: -15 });
    expect(result.elevationAdjustmentYards).toBeCloseTo(-5, 9);
    expect(result.adjustedDistanceYards).toBeCloseTo(145, 9);
  });

  it('applies scaled headwind and tailwind adjustments', () => {
    const headwind = calculatePlaysLike({ ...base, windSpeedMph: 10, windFromDeg: 0, shotBearingDeg: 0 });
    expect(headwind.headwindComponentMph).toBeCloseTo(10, 9);
    expect(headwind.windAdjustmentYards).toBeCloseTo(9, 9);
    expect(headwind.adjustedDistanceYards).toBeCloseTo(159, 9);

    const tailwind = calculatePlaysLike({ ...base, windSpeedMph: 10, windFromDeg: 180, shotBearingDeg: 0 });
    expect(tailwind.headwindComponentMph).toBeCloseTo(-10, 9);
    expect(tailwind.windAdjustmentYards).toBeCloseTo(-5.5, 9);
    expect(tailwind.adjustedDistanceYards).toBeCloseTo(144.5, 9);
  });

  it('computes crosswind push and opposite aim offset', () => {
    const result = calculatePlaysLike({ ...base, windSpeedMph: 10, windFromDeg: 270, shotBearingDeg: 0 });
    expect(result.crosswindRightMph).toBeCloseTo(10, 9);
    expect(result.aimOffsetYards).toBeCloseTo(-5.5, 9);
    expect(windLabel(result)).toContain('left-to-right');
  });

  it('applies temperature and altitude density carry factors exactly', () => {
    const result = calculatePlaysLike({
      ...base,
      rawDistanceYards: 100,
      temperatureF: 90,
      altitudeFt: 1000,
    });
    expect(result.densityAdjustmentYards).toBeCloseTo(-4.4, 9);
    expect(result.adjustedDistanceYards).toBeCloseTo(95.6, 9);
  });

  it('scales wind adjustment for longer shots', () => {
    const result = calculatePlaysLike({ ...base, rawDistanceYards: 300, windSpeedMph: 10, windFromDeg: 0 });
    expect(result.windAdjustmentYards).toBeCloseTo(18, 9);
  });

  it('never renders positive or negative zero for signed yardage', () => {
    expect(signedYards(0)).toBe('0');
    expect(signedYards(0.49)).toBe('0');
    expect(signedYards(-0.49)).toBe('0');
    expect(signedYards(0.5)).toBe('+1');
    expect(signedYards(-0.5)).toBe('−1');
  });
});
