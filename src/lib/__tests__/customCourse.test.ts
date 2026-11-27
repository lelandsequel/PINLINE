import { describe, expect, it } from 'vitest';
import { createCustomHole, validateCustomHoleInput } from '../customCourse';
import type { CustomHoleInput } from '../customCourse';
import { bearingDegrees, destinationPoint, haversineYards } from '../geo';

function fixture(overrides: Partial<CustomHoleInput> = {}): CustomHoleInput {
  const tee = { lat: 36.1028, lon: -115.3492 };
  return {
    number: 7,
    par: 4,
    handicapIndex: 9,
    tee,
    greenCenter: destinationPoint(tee, 35, 421),
    greenWidthYards: 30,
    greenDepthYards: 32,
    elevationChangeFt: 18,
    name: 'Home hole',
    ...overrides,
  };
}

describe('custom course mapper math', () => {
  it('creates a playable hole from tee and green GPS coordinates', () => {
    const input = fixture();
    const hole = createCustomHole(input);
    expect(hole.id).toBe('custom-hole-7');
    expect(hole.number).toBe(7);
    expect(hole.name).toBe('Home hole');
    expect(hole.lengthYards).toBe(421);
    expect(hole.bearingDeg).toBeCloseTo(bearingDegrees(input.tee, input.greenCenter), 5);
    expect(haversineYards(hole.tee, hole.green.center)).toBeCloseTo(421, 0);
    expect(hole.green.widthYards).toBe(30);
    expect(hole.green.depthYards).toBe(32);
  });

  it('rejects out-of-range and incomplete coordinates', () => {
    expect(validateCustomHoleInput(fixture({ tee: { lat: 91, lon: 0 } }))).toMatch(/tee coordinate/i);
    expect(validateCustomHoleInput(fixture({ greenCenter: { lat: 0, lon: 181 } }))).toMatch(/green coordinate/i);
    expect(validateCustomHoleInput(fixture({ tee: { lat: Number.NaN, lon: 0 } }))).toMatch(/tee coordinate/i);
  });

  it('rejects impossible geometry and invalid metadata', () => {
    const input = fixture();
    expect(validateCustomHoleInput(fixture({ greenCenter: destinationPoint(input.tee, 35, 40) }))).toMatch(/too close/i);
    expect(validateCustomHoleInput(fixture({ handicapIndex: 19 }))).toMatch(/handicap/i);
    expect(validateCustomHoleInput(fixture({ greenWidthYards: 61 }))).toMatch(/width/i);
    expect(validateCustomHoleInput(fixture({ greenDepthYards: Number.NaN }))).toMatch(/depth/i);
  });
});
