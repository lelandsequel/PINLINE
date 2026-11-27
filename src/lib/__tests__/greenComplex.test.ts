import { describe, expect, it } from 'vitest';
import { paiuteWolf } from '../../data/paiuteWolf';
import { findNearestHole } from '../geo';
import {
  analyzePuttLine,
  computeBreakArrows,
  computeContourSegments,
  computeGreenCells,
  sampleGreenElevation,
} from '../greenComplex';
import type { GreenComplex } from '../../types/golf';

describe('Paiute Wolf OSM + USGS 3DEP 1m LiDAR green complexes', () => {
  it('loads all 18 Paiute Wolf holes with real OSM polygons and 21x21 LiDAR elevation grids', () => {
    expect(paiuteWolf.holes).toHaveLength(18);
    for (const hole of paiuteWolf.holes) {
      expect(hole.greenHolePolygon?.length).toBeGreaterThanOrEqual(4);
      expect(hole.greenComplex).toBeDefined();
      const gc = hole.greenComplex!;
      expect(gc.cols).toBe(21);
      expect(gc.rows).toBe(21);
      expect(gc.elevationsFt).toHaveLength(441);
      expect(gc.polygon.length).toBeGreaterThanOrEqual(4);
      expect(gc.source).toContain('USGS 3DEP');
    }
  });

  it('includes Hole 15 (The Island) surrounding lake water, contours, and break arrows', () => {
    const hole15 = paiuteWolf.holes.find((h) => h.number === 15)!;
    expect(hole15.par).toBe(3);
    expect(hole15.waterPolygons?.length).toBeGreaterThanOrEqual(1);
    const gc = hole15.greenComplex!;
    expect(gc.surroundWaters.length).toBeGreaterThanOrEqual(1);
    expect(gc.surroundBunkers.length).toBeGreaterThanOrEqual(1);

    const cells = computeGreenCells(gc);
    const contours = computeContourSegments(gc, 0.5);
    const arrows = computeBreakArrows(gc, 4.2);
    expect(cells.length).toBeGreaterThan(20);
    expect(contours.length).toBeGreaterThan(5);
    expect(arrows.length).toBeGreaterThan(5);
  });

  it('computes accurate uphill/downhill and L->R vs R->L break reads on a tilted green plane', () => {
    // Synthetic plane: slopes UP toward back (+y) at 2% and DOWN toward right (+x) at 3%
    // So putting straight forward (+y) is uphill and breaks Left-to-Right (falling right)!
    const cols = 11;
    const rows = 11;
    const minX = -15;
    const maxX = 15;
    const minY = -15;
    const maxY = 15;
    const elevationsFt: number[] = [];
    for (let r = 0; r < rows; r += 1) {
      const y = maxY - (r / (rows - 1)) * (maxY - minY);
      for (let c = 0; c < cols; c += 1) {
        const x = minX + (c / (cols - 1)) * (maxX - minX);
        // z(x, y) in feet: +0.02 * (y*3) - 0.03 * (x*3)
        elevationsFt.push(0.06 * y - 0.09 * x);
      }
    }
    const plane: GreenComplex = {
      source: 'test-plane',
      polygon: [
        [-12, -12],
        [12, -12],
        [12, 12],
        [-12, 12],
      ],
      surroundBunkers: [],
      surroundWaters: [],
      cols,
      rows,
      minX,
      maxX,
      minY,
      maxY,
      reliefFt: 2.0,
      avgSlopePct: 3.6,
      maxSlopePct: 3.6,
      dominantDrain: 'front-right',
      elevationsFt,
    };

    expect(sampleGreenElevation(plane, 0, 0)).toBeCloseTo(0, 2);

    // Putt from front (0, -6) to back (0, +4): 10 yards = 30 ft, uphill +0.6 ft = +7 in, breaks L->R
    const uphill = analyzePuttLine(plane, 0, -6, 0, 4);
    expect(uphill.distanceFt).toBe(30);
    expect(uphill.elevationDeltaIn).toBe(7);
    expect(uphill.breakDirection).toBe('Left-to-Right');
    expect(uphill.avgCrossSlopePct).toBeCloseTo(3.0, 1);

    // Reverse putt from back (0, +4) to front (0, -6): downhill -7 in, breaks R->L
    const downhill = analyzePuttLine(plane, 0, 4, 0, -6);
    expect(downhill.distanceFt).toBe(30);
    expect(downhill.elevationDeltaIn).toBe(-7);
    expect(downhill.breakDirection).toBe('Right-to-Left');
  });

  it('auto-detects the nearest Paiute Wolf hole from a live GPS coordinate', () => {
    const hole10 = paiuteWolf.holes.find((h) => h.number === 10)!;
    const match10 = findNearestHole(hole10.tee, paiuteWolf.holes);
    expect(match10?.hole.number).toBe(10);
    expect(match10?.nearTee).toBe(true);
    expect(match10?.distanceYards).toBeLessThan(2);

    const hole15 = paiuteWolf.holes.find((h) => h.number === 15)!;
    const match15 = findNearestHole(hole15.green.center, paiuteWolf.holes);
    expect(match15?.hole.number).toBe(15);
    expect(match15?.distanceYards).toBeLessThan(2);
  });
});
