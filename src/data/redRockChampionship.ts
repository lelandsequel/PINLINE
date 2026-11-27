import { localPointToLatLon, playingHoleGeometry } from '../lib/geo';
import type { Course, Dogleg, Hazard, Hole, LatLon } from '../types/golf';

export interface HoleInput {
  number: number;
  name: string;
  par: 3 | 4 | 5;
  handicapIndex: number;
  lengthYards: number;
  bearingDeg: number;
  elevationChangeFt: number;
  fairwayWidthYards: number;
  tee: LatLon;
  greenWidthYards: number;
  greenDepthYards: number;
  dogleg?: Dogleg;
  hazards: Hazard[];
  caddieNote: string;
}

export function buildHole(input: HoleInput): Hole {
  const geometry = playingHoleGeometry(input);
  const forwardX = Math.sin(geometry.approachAngleRad);
  const forwardY = Math.cos(geometry.approachAngleRad);
  const localGreenPoint = (alongFromCenter: number) =>
    localPointToLatLon(
      {
        x: geometry.greenX + forwardX * alongFromCenter,
        y: geometry.greenY + forwardY * alongFromCenter,
      },
      input,
    );
  const center = localGreenPoint(0);
  const front = localGreenPoint(-input.greenDepthYards / 2);
  const back = localGreenPoint(input.greenDepthYards / 2);
  return {
    id: `hole-${input.number}`,
    number: input.number,
    name: input.name,
    par: input.par,
    handicapIndex: input.handicapIndex,
    lengthYards: input.lengthYards,
    bearingDeg: input.bearingDeg,
    elevationChangeFt: input.elevationChangeFt,
    fairwayWidthYards: input.fairwayWidthYards,
    tee: input.tee,
    green: {
      widthYards: input.greenWidthYards,
      depthYards: input.greenDepthYards,
      front,
      center,
      back,
    },
    dogleg: input.dogleg,
    hazards: input.hazards,
    caddieNote: input.caddieNote,
  };
}

function bunker(id: string, x: number, y: number, widthYards: number, lengthYards: number, rotationDeg = 0): Hazard {
  return { id, type: 'bunker', x, y, widthYards, lengthYards, rotationDeg };
}

function water(id: string, x: number, y: number, widthYards: number, lengthYards: number, rotationDeg = 0, label?: string): Hazard {
  return { id, type: 'water', x, y, widthYards, lengthYards, rotationDeg, label };
}

function desert(id: string, x: number, y: number, widthYards: number, lengthYards: number, rotationDeg = 0): Hazard {
  return { id, type: 'desert', x, y, widthYards, lengthYards, rotationDeg };
}

function trees(id: string, x: number, y: number, widthYards: number, lengthYards: number, rotationDeg = 0): Hazard {
  return { id, type: 'trees', x, y, widthYards, lengthYards, rotationDeg };
}

const t = (lat: number, lon: number): LatLon => ({ lat, lon });

export const redRockChampionship: Course = {
  id: 'red-rock-championship',
  name: 'Red Rock Championship',
  location: 'Las Vegas, Nevada',
  par: 72,
  rating: 74.8,
  slope: 141,
  holes: [
    buildHole({
      number: 1,
      name: 'Canyon Gate',
      par: 4,
      handicapIndex: 7,
      lengthYards: 432,
      bearingDeg: 18,
      elevationChangeFt: 18,
      fairwayWidthYards: 31,
      tee: t(36.1028, -115.3492),
      greenWidthYards: 29,
      greenDepthYards: 34,
      dogleg: { atYards: 255, offsetYards: 28 },
      hazards: [
        bunker('1-fl', -23, 252, 16, 25, -12),
        bunker('1-fr', 22, 270, 15, 24, 8),
        bunker('1-gl', -18, 421, 11, 18, -18),
        bunker('1-gr', 17, 438, 10, 16, 20),
        desert('1-desert-r', 48, 285, 38, 180, 8),
      ],
      caddieNote: 'Favor the left-center shelf. Right side feeds into the arroyo.',
    }),
    buildHole({
      number: 2,
      name: 'Sundown Ridge',
      par: 5,
      handicapIndex: 13,
      lengthYards: 574,
      bearingDeg: 74,
      elevationChangeFt: 34,
      fairwayWidthYards: 34,
      tee: t(36.1035, -115.3468),
      greenWidthYards: 32,
      greenDepthYards: 31,
      dogleg: { atYards: 310, offsetYards: -35 },
      hazards: [
        bunker('2-fl', -21, 286, 16, 28, 10),
        bunker('2-fr', 25, 326, 18, 29, -8),
        bunker('2-layup', -14, 430, 14, 22, 0),
        bunker('2-gr', 19, 566, 12, 18, 12),
        desert('2-desert-l', -52, 365, 48, 230, -8),
      ],
      caddieNote: 'Three-shot hole for most winds. Layup number is 92 yards short of center.',
    }),
    buildHole({
      number: 3,
      name: 'Quarry Shelf',
      par: 3,
      handicapIndex: 17,
      lengthYards: 178,
      bearingDeg: 128,
      elevationChangeFt: -28,
      fairwayWidthYards: 22,
      tee: t(36.1047, -115.3417),
      greenWidthYards: 27,
      greenDepthYards: 36,
      hazards: [
        bunker('3-front', 0, 160, 24, 12, 0),
        bunker('3-gl', -16, 181, 10, 17, -8),
        desert('3-quarry', 18, 130, 42, 95, 10),
      ],
      caddieNote: 'Everything releases right. Front pin is effectively ten yards shorter.',
    }),
    buildHole({
      number: 4,
      name: 'Arroyo Turn',
      par: 4,
      handicapIndex: 3,
      lengthYards: 468,
      bearingDeg: 166,
      elevationChangeFt: 10,
      fairwayWidthYards: 29,
      tee: t(36.1032, -115.3379),
      greenWidthYards: 30,
      greenDepthYards: 33,
      dogleg: { atYards: 262, offsetYards: -42 },
      hazards: [
        water('4-arroyo', -30, 275, 26, 165, -14, 'arroyo'),
        bunker('4-corner', 21, 262, 16, 28, 12),
        bunker('4-gl', -17, 455, 11, 18, 0),
        bunker('4-back', 2, 485, 19, 10, 0),
      ],
      caddieNote: 'Do not chase the corner. A 250-yard tee ball leaves a full wedge.',
    }),
    buildHole({
      number: 5,
      name: 'Mesa Post',
      par: 4,
      handicapIndex: 9,
      lengthYards: 411,
      bearingDeg: 205,
      elevationChangeFt: -14,
      fairwayWidthYards: 33,
      tee: t(36.1001, -115.3347),
      greenWidthYards: 34,
      greenDepthYards: 30,
      hazards: [
        bunker('5-fr', 24, 238, 17, 27, -5),
        bunker('5-gl', -19, 398, 12, 19, -18),
        trees('5-trees-l', -43, 235, 28, 150, 4),
      ],
      caddieNote: 'Downhill tee ball. Centerline is perfect; the green tilts hard back-to-front.',
    }),
    buildHole({
      number: 6,
      name: 'Calico Short',
      par: 3,
      handicapIndex: 15,
      lengthYards: 154,
      bearingDeg: 244,
      elevationChangeFt: 12,
      fairwayWidthYards: 24,
      tee: t(36.0979, -115.3384),
      greenWidthYards: 25,
      greenDepthYards: 29,
      hazards: [
        bunker('6-fr', 15, 143, 12, 16, 15),
        bunker('6-left', -15, 153, 10, 18, -8),
        water('6-rock-wash', 5, 104, 55, 18, 0, 'rock wash'),
      ],
      caddieNote: 'Short is dead when the pin is front. Take the middle tier and putt uphill.',
    }),
    buildHole({
      number: 7,
      name: 'Redtail Reach',
      par: 5,
      handicapIndex: 1,
      lengthYards: 612,
      bearingDeg: 291,
      elevationChangeFt: 42,
      fairwayWidthYards: 32,
      tee: t(36.0967, -115.3428),
      greenWidthYards: 31,
      greenDepthYards: 36,
      dogleg: { atYards: 300, offsetYards: 46 },
      hazards: [
        bunker('7-fr', 26, 282, 18, 31, 8),
        bunker('7-fl', -24, 312, 15, 28, -10),
        water('7-lake', -32, 482, 34, 108, -18, 'lake'),
        bunker('7-gl', -18, 602, 12, 18, 0),
        bunker('7-gr', 19, 610, 10, 17, 0),
      ],
      caddieNote: 'The lake guards every second shot after 240. Back pin is a sucker number.',
    }),
    buildHole({
      number: 8,
      name: 'Ironwood',
      par: 4,
      handicapIndex: 11,
      lengthYards: 386,
      bearingDeg: 334,
      elevationChangeFt: 6,
      fairwayWidthYards: 35,
      tee: t(36.0996, -115.3508),
      greenWidthYards: 33,
      greenDepthYards: 32,
      hazards: [
        bunker('8-fr', 22, 218, 15, 25, -5),
        trees('8-ironwood', -37, 230, 30, 145, 0),
        bunker('8-green', 18, 381, 12, 18, 12),
      ],
      caddieNote: 'Position over power. The narrowest entrance is 24 yards at the front.',
    }),
    buildHole({
      number: 9,
      name: 'Gallery Rise',
      par: 4,
      handicapIndex: 5,
      lengthYards: 449,
      bearingDeg: 8,
      elevationChangeFt: 30,
      fairwayWidthYards: 30,
      tee: t(36.1023, -115.3545),
      greenWidthYards: 30,
      greenDepthYards: 34,
      dogleg: { atYards: 250, offsetYards: -30 },
      hazards: [
        bunker('9-corner', -23, 249, 17, 29, 10),
        bunker('9-fr', 22, 275, 14, 25, -8),
        bunker('9-gl', -18, 437, 11, 18, 0),
        desert('9-desert-r', 49, 310, 44, 190, 0),
      ],
      caddieNote: 'Uphill approach plays a half-club more. Long is a difficult downhill chip.',
    }),
    buildHole({
      number: 10,
      name: 'Shadow Creek Wash',
      par: 4,
      handicapIndex: 8,
      lengthYards: 424,
      bearingDeg: 96,
      elevationChangeFt: -8,
      fairwayWidthYards: 31,
      tee: t(36.1064, -115.3509),
      greenWidthYards: 29,
      greenDepthYards: 35,
      hazards: [
        water('10-wash', 0, 292, 78, 20, 0, 'wash'),
        bunker('10-fl', -21, 255, 16, 24, 0),
        bunker('10-gr', 18, 419, 12, 19, 10),
      ],
      caddieNote: 'The wash is 292 from the back tee. Driver is only for a perfect number.',
    }),
    buildHole({
      number: 11,
      name: 'Benchcraft',
      par: 4,
      handicapIndex: 2,
      lengthYards: 477,
      bearingDeg: 143,
      elevationChangeFt: 22,
      fairwayWidthYards: 28,
      tee: t(36.1055, -115.3462),
      greenWidthYards: 28,
      greenDepthYards: 37,
      dogleg: { atYards: 270, offsetYards: 38 },
      hazards: [
        bunker('11-corner', 24, 268, 18, 31, -10),
        desert('11-desert-l', -51, 300, 50, 220, 0),
        bunker('11-gl', -17, 465, 11, 18, -8),
        bunker('11-back', 1, 496, 20, 11, 0),
      ],
      caddieNote: 'A brutal par four into the prevailing southwest wind. Par is excellent.',
    }),
    buildHole({
      number: 12,
      name: 'Copper Bowl',
      par: 3,
      handicapIndex: 18,
      lengthYards: 141,
      bearingDeg: 188,
      elevationChangeFt: -35,
      fairwayWidthYards: 23,
      tee: t(36.1024, -115.3428),
      greenWidthYards: 26,
      greenDepthYards: 28,
      hazards: [
        bunker('12-front', 0, 126, 21, 11, 0),
        bunker('12-right', 15, 143, 10, 15, 12),
      ],
      caddieNote: 'Plays downhill and usually downwind. Land it front-middle and let it feed.',
    }),
    buildHole({
      number: 13,
      name: 'Sandstone Crossing',
      par: 5,
      handicapIndex: 12,
      lengthYards: 548,
      bearingDeg: 231,
      elevationChangeFt: 4,
      fairwayWidthYards: 36,
      tee: t(36.1003, -115.3413),
      greenWidthYards: 35,
      greenDepthYards: 32,
      dogleg: { atYards: 285, offsetYards: -38 },
      hazards: [
        water('13-crossing', -5, 318, 92, 23, -6, 'sandstone creek'),
        bunker('13-layup', 18, 402, 15, 24, 5),
        bunker('13-gl', -20, 539, 12, 18, 0),
        bunker('13-gr', 20, 551, 11, 17, 0),
      ],
      caddieNote: 'Creek carry is 282 on the direct line. Left layup opens the green.',
    }),
    buildHole({
      number: 14,
      name: 'The Narrows',
      par: 4,
      handicapIndex: 6,
      lengthYards: 438,
      bearingDeg: 268,
      elevationChangeFt: 16,
      fairwayWidthYards: 27,
      tee: t(36.0983, -115.3482),
      greenWidthYards: 27,
      greenDepthYards: 33,
      hazards: [
        trees('14-left', -35, 235, 32, 170, 0),
        desert('14-right', 41, 250, 38, 200, 0),
        bunker('14-fl', -15, 423, 11, 17, -8),
        bunker('14-fr', 16, 431, 10, 17, 8),
      ],
      caddieNote: 'Tightest driving corridor on the course. Position first, ego second.',
    }),
    buildHole({
      number: 15,
      name: 'Petrified Falls',
      par: 4,
      handicapIndex: 10,
      lengthYards: 402,
      bearingDeg: 314,
      elevationChangeFt: -24,
      fairwayWidthYards: 33,
      tee: t(36.0998, -115.3546),
      greenWidthYards: 32,
      greenDepthYards: 30,
      dogleg: { atYards: 235, offsetYards: 32 },
      hazards: [
        water('15-falls', 24, 252, 31, 93, 15, 'waterfall'),
        bunker('15-corner', -22, 239, 16, 26, 0),
        bunker('15-green', -17, 397, 12, 18, -12),
      ],
      caddieNote: 'Right side is wet. Left-center leaves a straight look up the shallow green.',
    }),
    buildHole({
      number: 16,
      name: 'High Noon',
      par: 3,
      handicapIndex: 14,
      lengthYards: 207,
      bearingDeg: 352,
      elevationChangeFt: 26,
      fairwayWidthYards: 24,
      tee: t(36.1014, -115.3587),
      greenWidthYards: 29,
      greenDepthYards: 35,
      hazards: [
        bunker('16-front-left', -13, 190, 12, 19, 0),
        bunker('16-right', 16, 205, 11, 20, 0),
        desert('16-drop', 0, 128, 58, 38, 0),
      ],
      caddieNote: 'Uphill long iron or hybrid. Missing short is better than either bunker.',
    }),
    buildHole({
      number: 17,
      name: 'Gambler\'s Oasis',
      par: 5,
      handicapIndex: 4,
      lengthYards: 589,
      bearingDeg: 42,
      elevationChangeFt: -6,
      fairwayWidthYards: 34,
      tee: t(36.1035, -115.3602),
      greenWidthYards: 34,
      greenDepthYards: 38,
      dogleg: { atYards: 320, offsetYards: 44 },
      hazards: [
        water('17-oasis', 22, 480, 42, 126, 12, 'oasis'),
        bunker('17-drive', -24, 295, 17, 29, -8),
        bunker('17-green-left', -19, 577, 12, 20, 0),
        bunker('17-back', 4, 609, 21, 11, 0),
      ],
      caddieNote: 'A true risk-reward finisher. Water begins 96 yards short of center on the right.',
    }),
    buildHole({
      number: 18,
      name: 'Red Rock Finale',
      par: 4,
      handicapIndex: 16,
      lengthYards: 391,
      bearingDeg: 78,
      elevationChangeFt: 20,
      fairwayWidthYards: 32,
      tee: t(36.1068, -115.3553),
      greenWidthYards: 36,
      greenDepthYards: 31,
      hazards: [
        bunker('18-fl', -22, 224, 17, 28, 10),
        bunker('18-fr', 23, 244, 15, 25, -8),
        bunker('18-gl', -20, 382, 12, 18, -10),
        bunker('18-gr', 20, 390, 12, 18, 10),
      ],
      caddieNote: 'Wide enough to be aggressive. The final green is the most severe back-to-front.',
    }),
  ],
};

export function holesWithCustomOverrides(customHoles: Hole[]): Hole[] {
  const customByNumber = new Map(customHoles.map((hole) => [hole.number, hole]));
  return redRockChampionship.holes.map((hole) => customByNumber.get(hole.number) ?? hole);
}
