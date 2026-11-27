import type { GreenComplex, Polygon2D } from '../types/golf';

export interface SlopeSample {
  elevationFt: number;
  /** Slope magnitude in percent (rise / run * 100). */
  slopePct: number;
  /** Unit vector pointing downhill in green-local yards (+x right, +y back). */
  downhillX: number;
  downhillY: number;
}

export interface HeatmapCell {
  x: number;
  y: number;
  w: number;
  h: number;
  slopePct: number;
  color: string;
}

export interface BreakArrow {
  x: number;
  y: number;
  dx: number;
  dy: number;
  slopePct: number;
  color: string;
}

export interface ContourSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  levelFt: number;
  major: boolean;
}

export interface PuttRead {
  distanceFt: number;
  elevationDeltaIn: number;
  avgCrossSlopePct: number;
  maxSlopePct: number;
  breakDirection: 'Right-to-Left' | 'Left-to-Right' | 'Straight';
  summary: string;
}

export function pointInPolygon(x: number, y: number, polygon: Polygon2D): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Distance from point (x, y) to the nearest polygon edge (yards). */
function distanceToPolygonEdge(x: number, y: number, polygon: Polygon2D): number {
  let minDist = Infinity;
  for (let i = 0; i < polygon.length; i += 1) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq)) : 0;
    const dist = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

export function slopeColor(slopePct: number): string {
  if (slopePct < 1.2) return '#1f8a52';
  if (slopePct < 2.2) return '#65a30d';
  if (slopePct < 3.4) return '#d4af37';
  if (slopePct < 4.8) return '#ea580c';
  return '#dc2626';
}

export function sampleGreenElevation(complex: GreenComplex, x: number, y: number): number {
  const { cols, rows, minX, maxX, minY, maxY, elevationsFt } = complex;
  const u = Math.max(0, Math.min(cols - 1.0001, ((x - minX) / Math.max(1e-6, maxX - minX)) * (cols - 1)));
  const v = Math.max(0, Math.min(rows - 1.0001, ((maxY - y) / Math.max(1e-6, maxY - minY)) * (rows - 1)));
  const c0 = Math.floor(u);
  const r0 = Math.floor(v);
  const du = u - c0;
  const dv = v - r0;
  const z00 = elevationsFt[r0 * cols + c0];
  const z10 = elevationsFt[r0 * cols + (c0 + 1)];
  const z01 = elevationsFt[(r0 + 1) * cols + c0];
  const z11 = elevationsFt[(r0 + 1) * cols + (c0 + 1)];
  return (z00 * (1 - du) + z10 * du) * (1 - dv) + (z01 * (1 - du) + z11 * du) * dv;
}

export function sampleGreenSlope(complex: GreenComplex, x: number, y: number): SlopeSample {
  const stepYd = 1.25;
  const zCenter = sampleGreenElevation(complex, x, y);
  const zRight = sampleGreenElevation(complex, x + stepYd, y);
  const zLeft = sampleGreenElevation(complex, x - stepYd, y);
  const zBack = sampleGreenElevation(complex, x, y + stepYd);
  const zFront = sampleGreenElevation(complex, x, y - stepYd);

  const dzdx = (zRight - zLeft) / (2 * stepYd * 3);
  const dzdy = (zBack - zFront) / (2 * stepYd * 3);
  const gradMag = Math.hypot(dzdx, dzdy);
  const slopePct = gradMag * 100;
  return {
    elevationFt: zCenter,
    slopePct,
    downhillX: gradMag > 1e-6 ? -dzdx / gradMag : 0,
    downhillY: gradMag > 1e-6 ? -dzdy / gradMag : 0,
  };
}

export function computeGreenCells(complex: GreenComplex): HeatmapCell[] {
  const { cols, rows, minX, maxX, minY, maxY, polygon } = complex;
  const cellW = (maxX - minX) / (cols - 1);
  const cellH = (maxY - minY) / (rows - 1);
  const cells: HeatmapCell[] = [];

  for (let r = 0; r < rows - 1; r += 1) {
    const yTop = maxY - r * cellH;
    const yMid = yTop - cellH / 2;
    for (let c = 0; c < cols - 1; c += 1) {
      const xLeft = minX + c * cellW;
      const xMid = xLeft + cellW / 2;
      if (!pointInPolygon(xMid, yMid, polygon)) continue;
      // Avoid greenside bunker/bulkhead cliffs polluting putting surface heatmap
      const edgeDist = distanceToPolygonEdge(xMid, yMid, polygon);
      const rawSlope = sampleGreenSlope(complex, xMid, yMid).slopePct;
      const slopePct = edgeDist < 1.5 ? Math.min(rawSlope, 5.5) : Math.min(rawSlope, 7.5);
      cells.push({
        x: xLeft,
        y: yTop,
        w: cellW + 0.08,
        h: cellH + 0.08,
        slopePct,
        color: slopeColor(slopePct),
      });
    }
  }
  return cells;
}

export function computeBreakArrows(complex: GreenComplex, spacingYards = 4.2): BreakArrow[] {
  const { minX, maxX, minY, maxY, polygon } = complex;
  const arrows: BreakArrow[] = [];
  for (let y = minY + 2; y <= maxY - 2; y += spacingYards) {
    for (let x = minX + 2; x <= maxX - 2; x += spacingYards) {
      if (!pointInPolygon(x, y, polygon)) continue;
      if (distanceToPolygonEdge(x, y, polygon) < 1.6) continue;
      const sample = sampleGreenSlope(complex, x, y);
      if (sample.slopePct < 0.75) continue;
      const clamped = Math.min(sample.slopePct, 6.0);
      arrows.push({
        x,
        y,
        dx: sample.downhillX,
        dy: sample.downhillY,
        slopePct: clamped,
        color: slopeColor(clamped),
      });
    }
  }
  return arrows;
}

export function computeContourSegments(complex: GreenComplex, intervalFt = 0.5): ContourSegment[] {
  const { cols, rows, minX, maxX, minY, maxY, elevationsFt, polygon } = complex;
  const cellW = (maxX - minX) / (cols - 1);
  const cellH = (maxY - minY) / (rows - 1);

  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let r = 0; r < rows; r += 1) {
    const y = maxY - r * cellH;
    for (let c = 0; c < cols; c += 1) {
      const x = minX + c * cellW;
      if (pointInPolygon(x, y, polygon)) {
        const z = elevationsFt[r * cols + c];
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
  }
  if (!Number.isFinite(minZ) || maxZ - minZ < intervalFt * 0.5) return [];

  const startLevel = Math.ceil(minZ / intervalFt) * intervalFt;
  const endLevel = Math.floor(maxZ / intervalFt) * intervalFt;
  const segments: ContourSegment[] = [];

  for (let level = startLevel; level <= endLevel + 1e-6; level += intervalFt) {
    const roundedLevel = Math.round(level * 100) / 100;
    const major = Math.abs(roundedLevel - Math.round(roundedLevel)) < 0.05;

    for (let r = 0; r < rows - 1; r += 1) {
      const yTop = maxY - r * cellH;
      const yBot = yTop - cellH;
      for (let c = 0; c < cols - 1; c += 1) {
        const xLeft = minX + c * cellW;
        const xRight = xLeft + cellW;
        if (!pointInPolygon((xLeft + xRight) / 2, (yTop + yBot) / 2, polygon)) continue;

        const zTL = elevationsFt[r * cols + c];
        const zTR = elevationsFt[r * cols + (c + 1)];
        const zBR = elevationsFt[(r + 1) * cols + (c + 1)];
        const zBL = elevationsFt[(r + 1) * cols + c];

        const crossings: [number, number][] = [];
        const addCrossing = (xA: number, yA: number, zA: number, xB: number, yB: number, zB: number) => {
          if ((zA < level && zB >= level) || (zB < level && zA >= level)) {
            const t = (level - zA) / (zB - zA);
            crossings.push([xA + t * (xB - xA), yA + t * (yB - yA)]);
          }
        };

        addCrossing(xLeft, yTop, zTL, xRight, yTop, zTR);
        addCrossing(xRight, yTop, zTR, xRight, yBot, zBR);
        addCrossing(xRight, yBot, zBR, xLeft, yBot, zBL);
        addCrossing(xLeft, yBot, zBL, xLeft, yTop, zTL);

        if (crossings.length >= 2) {
          segments.push({
            x1: crossings[0][0],
            y1: crossings[0][1],
            x2: crossings[1][0],
            y2: crossings[1][1],
            levelFt: roundedLevel,
            major,
          });
        }
        if (crossings.length === 4) {
          segments.push({
            x1: crossings[2][0],
            y1: crossings[2][1],
            x2: crossings[3][0],
            y2: crossings[3][1],
            levelFt: roundedLevel,
            major,
          });
        }
      }
    }
  }
  return segments;
}

export function analyzePuttLine(
  complex: GreenComplex,
  ballX: number,
  ballY: number,
  pinX: number,
  pinY: number,
): PuttRead {
  const dx = pinX - ballX;
  const dy = pinY - ballY;
  const distYd = Math.hypot(dx, dy);
  const distanceFt = Math.round(distYd * 3);

  const zBall = sampleGreenElevation(complex, ballX, ballY);
  const zPin = sampleGreenElevation(complex, pinX, pinY);
  const elevationDeltaIn = Math.round((zPin - zBall) * 12);

  if (distYd < 0.35) {
    return {
      distanceFt: Math.max(1, distanceFt),
      elevationDeltaIn,
      avgCrossSlopePct: 0,
      maxSlopePct: 0,
      breakDirection: 'Straight',
      summary: `${Math.max(1, distanceFt)} ft · Tap-in`,
    };
  }

  // Forward unit vector along putt line; right-hand perpendicular is (dy/L, -dx/L)
  const fx = dx / distYd;
  const fy = dy / distYd;
  const rx = fy;
  const ry = -fx;

  const steps = Math.max(6, Math.min(24, Math.round(distYd * 2)));
  let crossSum = 0;
  let maxSlopePct = 0;

  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const px = ballX + dx * t;
    const py = ballY + dy * t;
    const sample = sampleGreenSlope(complex, px, py);
    const clampedSlope = Math.min(sample.slopePct, 6.5);
    if (clampedSlope > maxSlopePct) maxSlopePct = clampedSlope;
    // Dot downhill vector with right-hand perpendicular:
    // > 0 means slope falls to the golfer's right => putt breaks Left-to-Right
    const cross = (sample.downhillX * rx + sample.downhillY * ry) * clampedSlope;
    crossSum += cross;
  }

  const avgCross = crossSum / Math.max(1, steps - 1);
  const absCross = Math.round(Math.abs(avgCross) * 10) / 10;
  const breakDirection: PuttRead['breakDirection'] =
    avgCross > 0.45 ? 'Left-to-Right' : avgCross < -0.45 ? 'Right-to-Left' : 'Straight';

  const elevPhrase =
    elevationDeltaIn > 1
      ? `Uphill ${elevationDeltaIn} in`
      : elevationDeltaIn < -1
        ? `Downhill ${Math.abs(elevationDeltaIn)} in`
        : 'Level';

  const breakPhrase =
    breakDirection === 'Straight'
      ? 'Straight'
      : `Breaks ${breakDirection === 'Left-to-Right' ? 'L→R' : 'R→L'} (avg ${absCross.toFixed(1)}%)`;

  return {
    distanceFt,
    elevationDeltaIn,
    avgCrossSlopePct: absCross,
    maxSlopePct: Math.round(maxSlopePct * 10) / 10,
    breakDirection,
    summary: `${distanceFt} ft · ${elevPhrase} · ${breakPhrase}`,
  };
}
