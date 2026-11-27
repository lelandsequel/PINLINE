import { describe, expect, it } from 'vitest';
import {
  EARTH_RADIUS_YARDS,
  bearingDegrees,
  clampPinSheet,
  destinationPoint,
  greenYardages,
  haversineYards,
  localPointToLatLon,
  pinLatLon,
  pinPaces,
  playingHoleGeometry,
  projectLatLonToLocal,
  signedAngleDelta,
  twoSegmentTargetMath,
} from '../geo';
import { buildHole } from '../../data/redRockChampionship';

const equator: Parameters<typeof buildHole>[0] = {
  number: 1,
  name: 'Fixture',
  par: 3,
  handicapIndex: 1,
  lengthYards: 150,
  bearingDeg: 90,
  elevationChangeFt: 0,
  fairwayWidthYards: 24,
  tee: { lat: 0, lon: 0 },
  greenWidthYards: 30,
  greenDepthYards: 30,
  hazards: [],
  caddieNote: '',
};

describe('geo math', () => {
  it('computes exact known equatorial haversine yardage and bearing', () => {
    const oneDegreeEast = { lat: 0, lon: 1 };
    const expected = (Math.PI / 180) * EARTH_RADIUS_YARDS;
    expect(haversineYards({ lat: 0, lon: 0 }, oneDegreeEast)).toBeCloseTo(expected, 7);
    expect(bearingDegrees({ lat: 0, lon: 0 }, oneDegreeEast)).toBeCloseTo(90, 9);
    expect(bearingDegrees({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0, 9);
  });

  it('round-trips destination coordinates with sub-milliyard error', () => {
    const origin = { lat: 36.1028, lon: -115.3492 };
    const destination = destinationPoint(origin, 123, 432.1);
    expect(haversineYards(origin, destination)).toBeCloseTo(432.1, 8);
    expect(bearingDegrees(origin, destination)).toBeCloseTo(123, 6);
  });

  it('normalizes signed angle deltas for extreme positive and negative angles', () => {
    expect(signedAngleDelta(-1000)).toBeCloseTo(80, 9);
    expect(signedAngleDelta(-721)).toBeCloseTo(-1, 9);
    expect(signedAngleDelta(-540)).toBeCloseTo(-180, 9);
    expect(signedAngleDelta(540)).toBeCloseTo(-180, 9);
    expect(signedAngleDelta(1000)).toBeCloseTo(-80, 9);
    for (const degrees of [-2000, -1000, -721, -540, -181, -180, -1, 0, 1, 180, 181, 540, 721, 1000, 2000]) {
      const delta = signedAngleDelta(degrees);
      expect(delta).toBeGreaterThanOrEqual(-180);
      expect(delta).toBeLessThan(180);
    }
  });

  it('projects and inverse-projects hole-local points', () => {
    const hole = buildHole(equator);
    const local = { x: 7.5, y: 112.25 };
    const coordinate = localPointToLatLon(local, hole);
    const projected = projectLatLonToLocal(coordinate, hole);
    expect(projected.x).toBeCloseTo(local.x, 7);
    expect(projected.y).toBeCloseTo(local.y, 7);
  });

  it('builds dogleg greens at the playing-length corner geometry', () => {
    const hole = buildHole({
      ...equator,
      par: 4,
      lengthYards: 420,
      bearingDeg: 0,
      dogleg: { atYards: 250, offsetYards: 48 },
    });
    const geometry = playingHoleGeometry(hole);
    const centerLocal = projectLatLonToLocal(hole.green.center, hole);
    expect(centerLocal.x).toBeCloseTo(48, 5);
    expect(centerLocal.y).toBeCloseTo(geometry.greenY, 5);
    expect(geometry.greenY).toBeLessThan(420);
    expect(haversineYards(hole.tee, hole.green.center)).toBeLessThan(420);
  });

  it('computes exact front, center, back, and pin yardages from the tee fixture', () => {
    const hole = buildHole(equator);
    const sheet = {
      xFromCenterYards: 0,
      yFromCenterYards: 5,
      note: '',
      updatedAt: new Date(0).toISOString(),
    };
    const yardages = greenYardages(hole.tee, hole, sheet);
    expect(yardages.front).toBeCloseTo(135, 6);
    expect(yardages.center).toBeCloseTo(150, 6);
    expect(yardages.back).toBeCloseTo(165, 6);
    expect(yardages.pin).toBeCloseTo(155, 6);
  });

  it('orients pin-sheet offsets along the final dogleg approach', () => {
    const hole = buildHole({
      ...equator,
      par: 4,
      lengthYards: 420,
      bearingDeg: 0,
      dogleg: { atYards: 250, offsetYards: 48 },
    });
    const sheet = {
      xFromCenterYards: 5,
      yFromCenterYards: 4,
      note: '',
      updatedAt: new Date(0).toISOString(),
    };
    const geometry = playingHoleGeometry(hole);
    const coordinate = pinLatLon(hole, sheet);
    const local = projectLatLonToLocal(coordinate, hole);
    const forwardX = Math.sin(geometry.approachAngleRad);
    const forwardY = Math.cos(geometry.approachAngleRad);
    const rightX = Math.cos(geometry.approachAngleRad);
    const rightY = -Math.sin(geometry.approachAngleRad);
    expect(local.x).toBeCloseTo(geometry.greenX + rightX * 5 + forwardX * 4, 5);
    expect(local.y).toBeCloseTo(geometry.greenY + rightY * 5 + forwardY * 4, 5);
  });

  it('places pin coordinates from pin-sheet offsets', () => {
    const hole = buildHole(equator);
    const sheet = {
      xFromCenterYards: 3,
      yFromCenterYards: -6,
      note: '',
      updatedAt: new Date(0).toISOString(),
    };
    const coordinate = pinLatLon(hole, sheet);
    const local = projectLatLonToLocal(coordinate, hole);
    expect(local.x).toBeCloseTo(3, 7);
    expect(local.y).toBeCloseTo(144, 7);
    expect(pinPaces(sheet, hole)).toEqual({ fromFront: 9, fromBack: 21, fromLeft: 17, fromRight: 11 });
  });

  it('clamps pin placements to the elliptical green surface', () => {
    const hole = buildHole(equator);
    const clamped = clampPinSheet({ xFromCenterYards: 14, yFromCenterYards: 14 }, hole);
    const radiusX = hole.green.widthYards / 2 - 1;
    const radiusY = hole.green.depthYards / 2 - 1;
    expect((clamped.xFromCenterYards / radiusX) ** 2 + (clamped.yFromCenterYards / radiusY) ** 2).toBeCloseTo(1, 7);
    expect(clamped.xFromCenterYards).toBeLessThan(14);
    expect(clamped.yFromCenterYards).toBeLessThan(14);
  });

  it('computes two-segment carry and remaining caddie math', () => {
    const ball = { lat: 0, lon: 0 };
    const target = destinationPoint(ball, 90, 100);
    const pin = destinationPoint(ball, 90, 150);
    const result = twoSegmentTargetMath(ball, target, pin);
    expect(result.carry).toBeCloseTo(100, 7);
    expect(result.remaining).toBeCloseTo(50, 7);
    expect(result.totalDirect).toBeCloseTo(150, 7);
  });
});
