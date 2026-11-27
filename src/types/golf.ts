export interface LatLon {
  lat: number;
  lon: number;
}

export interface LocalPoint {
  /** Yards right of the hole centerline when facing the green. */
  x: number;
  /** Yards forward from the tee along the hole bearing. */
  y: number;
}

export type HazardType = 'bunker' | 'water' | 'desert' | 'trees';

export interface Hazard {
  id: string;
  type: HazardType;
  /** Center point in hole-local yards: x right, y forward from tee. */
  x: number;
  y: number;
  widthYards: number;
  lengthYards: number;
  rotationDeg?: number;
  label?: string;
}

export interface Dogleg {
  /** Distance from tee where the centerline bends. */
  atYards: number;
  /** Signed lateral offset in yards at the green; negative is left. */
  offsetYards: number;
}

export type Polygon2D = [number, number][];

export interface GreenComplex {
  source: string;
  /** Approach-aligned green outline in yards relative to green center (+x right, +y back). */
  polygon: Polygon2D;
  /** Greenside bunkers in approach-aligned green-local yards. */
  surroundBunkers: Polygon2D[];
  /** Greenside water hazards in approach-aligned green-local yards. */
  surroundWaters: Polygon2D[];
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  reliefFt: number;
  avgSlopePct: number;
  maxSlopePct: number;
  dominantDrain: string;
  /** Row-major relative elevation in feet (row 0 = maxY/back, row rows-1 = minY/front). */
  elevationsFt: number[];
}

export interface Hole {
  id: string;
  number: number;
  name: string;
  par: 3 | 4 | 5;
  handicapIndex: number;
  lengthYards: number;
  bearingDeg: number;
  approachBearingDeg?: number;
  elevationChangeFt: number;
  fairwayWidthYards: number;
  tee: LatLon;
  green: {
    widthYards: number;
    depthYards: number;
    front: LatLon;
    center: LatLon;
    back: LatLon;
  };
  dogleg?: Dogleg;
  hazards: Hazard[];
  centerline?: Polygon2D;
  greenHolePolygon?: Polygon2D;
  fairwayPolygons?: Polygon2D[];
  bunkerPolygons?: Polygon2D[];
  waterPolygons?: Polygon2D[];
  greenComplex?: GreenComplex;
  caddieNote: string;
}

export interface Course {
  id: string;
  name: string;
  shortName?: string;
  location: string;
  altitudeFt?: number;
  par: number;
  rating: number;
  slope: number;
  holes: Hole[];
}

export type ShotShape = 'draw' | 'straight' | 'fade';

export interface Club {
  id: string;
  name: string;
  carryYards: number;
  shape: ShotShape;
  /** Signed typical lateral miss in yards. Positive misses right, negative misses left. */
  missBiasYards: number;
}

export interface PinSheet {
  /** Signed yards right of green center when looking from tee to green. */
  xFromCenterYards: number;
  /** Signed yards behind green center; positive is toward the back edge. */
  yFromCenterYards: number;
  note: string;
  updatedAt: string;
}

export type FairwayResult = 'left' | 'hit' | 'right';
export type UpAndDownResult = 'none' | 'opportunity' | 'converted';
export type SandSaveResult = 'none' | 'opportunity' | 'converted';

export interface HoleStats {
  score: number | null;
  fairway: FairwayResult | null;
  gir: boolean | null;
  putts: number | null;
  upAndDown: UpAndDownResult;
  sandSave: SandSaveResult;
  penalties: number;
}

export interface Player {
  id: 'you' | 'opponent';
  name: string;
  handicap: number;
}

export interface RoundState {
  holes: Record<number, HoleStats>;
  players: [Player, Player];
  /** Gross scores by player id; index 0 is unused, indexes 1-18 are holes. */
  matchScores: Record<Player['id'], (number | null)[]>;
}

export interface Environment {
  windSpeedMph: number;
  /** Compass bearing the wind is coming FROM, in degrees. */
  windFromDeg: number;
  temperatureF: number;
  altitudeFt: number;
}

export type AppView = 'play' | 'green' | 'bag' | 'score' | 'match';

export interface Yardages {
  front: number;
  center: number;
  back: number;
  pin: number;
}

export interface TargetMath {
  carry: number;
  remaining: number;
  totalDirect: number;
}
