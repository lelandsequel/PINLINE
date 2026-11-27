import { DEFAULT_COURSE_ID, getCourseById } from '../data/courses';
import { defaultBag } from '../data/defaultBag';
import type {
  AppView,
  Club,
  Environment,
  Hazard,
  Hole,
  HoleStats,
  LatLon,
  PinSheet,
  Player,
  RoundState,
} from '../types/golf';
import { blankHoleStats, normalizeHoleStats } from '../lib/scoring';

export interface PinlineState {
  version: 1;
  courseId: string;
  selectedHoleNumber: number;
  tournamentMode: boolean;
  simMode: boolean;
  ballPosition: LatLon | null;
  targetPosition: LatLon | null;
  environment: Environment;
  bag: Club[];
  pinSheets: Record<string, PinSheet>;
  round: RoundState;
  customHoles: Hole[];
  activeView: AppView;
  mapperOpen: boolean;
}

export type PinlineAction =
  | { type: 'selectCourse'; courseId: string }
  | { type: 'selectHole'; holeNumber: number }
  | { type: 'setTournamentMode'; enabled: boolean }
  | { type: 'setSimMode'; enabled: boolean }
  | { type: 'setBallPosition'; position: LatLon | null }
  | { type: 'setTargetPosition'; position: LatLon | null }
  | { type: 'setEnvironment'; patch: Partial<Environment> }
  | { type: 'updateClub'; club: Club }
  | { type: 'resetBag' }
  | { type: 'setPinSheet'; holeId: string; pin: PinSheet }
  | { type: 'clearPinSheet'; holeId: string }
  | { type: 'updateHoleStats'; holeNumber: number; patch: Partial<HoleStats> }
  | { type: 'updatePlayer'; player: Player }
  | { type: 'setMatchScore'; playerId: Player['id']; holeNumber: number; score: number | null }
  | { type: 'saveCustomHole'; hole: Hole }
  | { type: 'deleteCustomHole'; holeNumber: number }
  | { type: 'resetRound' }
  | { type: 'setView'; view: AppView }
  | { type: 'setMapperOpen'; open: boolean };

function emptyMatchScores(): (number | null)[] {
  return Array.from({ length: 19 }, () => null);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function definedValues<T extends object>(patch: Partial<T>): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<T>;
}

function validLatLon(value: unknown): value is LatLon {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<LatLon>;
  return (
    finiteNumber(candidate.lat) &&
    finiteNumber(candidate.lon) &&
    Math.abs(candidate.lat) <= 90 &&
    Math.abs(candidate.lon) <= 180
  );
}

function normalizeLatLon(value: unknown): LatLon | null {
  return validLatLon(value) ? { lat: value.lat, lon: value.lon } : null;
}

function normalizeScoreArray(scores: unknown): (number | null)[] {
  const normalized = emptyMatchScores();
  if (!Array.isArray(scores)) return normalized;
  for (let index = 1; index <= 18; index += 1) {
    const value = scores[index];
    normalized[index] = finiteNumber(value) ? value : null;
  }
  return normalized;
}

function normalizeHoleStatsRecord(holes: unknown): Record<number, HoleStats> {
  const source: Record<number, Partial<HoleStats> | undefined> =
    holes && typeof holes === 'object' ? (holes as Record<number, Partial<HoleStats> | undefined>) : {};
  const normalized: Record<number, HoleStats> = {};
  for (let holeNumber = 1; holeNumber <= 18; holeNumber += 1) {
    normalized[holeNumber] = normalizeHoleStats(source[holeNumber]);
  }
  return normalized;
}

function normalizePlayers(players: unknown, fallback: [Player, Player]): [Player, Player] {
  const source = Array.isArray(players)
    ? players.filter((player): player is Partial<Player> => Boolean(player && typeof player === 'object'))
    : [];
  return fallback.map((fallbackPlayer, index) => {
    const candidate = source.find((player) => player.id === fallbackPlayer.id) ?? source[index];
    if (!candidate) return { ...fallbackPlayer };
    return {
      id: fallbackPlayer.id,
      name: typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name : fallbackPlayer.name,
      handicap: finiteNumber(candidate.handicap) ? clampNumber(Math.round(candidate.handicap), 0, 54) : fallbackPlayer.handicap,
    };
  }) as [Player, Player];
}

function normalizeEnvironment(environment: unknown): Environment {
  const fallback: Environment = {
    windSpeedMph: 8,
    windFromDeg: 225,
    temperatureF: 86,
    altitudeFt: 2200,
  };
  if (!environment || typeof environment !== 'object') return fallback;
  const candidate = environment as Partial<Environment>;
  return {
    windSpeedMph: finiteNumber(candidate.windSpeedMph) ? Math.max(0, candidate.windSpeedMph) : fallback.windSpeedMph,
    windFromDeg: finiteNumber(candidate.windFromDeg) ? ((candidate.windFromDeg % 360) + 360) % 360 : fallback.windFromDeg,
    temperatureF: finiteNumber(candidate.temperatureF) ? candidate.temperatureF : fallback.temperatureF,
    altitudeFt: finiteNumber(candidate.altitudeFt) ? candidate.altitudeFt : fallback.altitudeFt,
  };
}

function normalizeClub(candidate: Partial<Club>, fallback: Club): Club {
  return {
    id: fallback.id,
    name: typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name : fallback.name,
    carryYards: finiteNumber(candidate.carryYards) ? candidate.carryYards : fallback.carryYards,
    shape:
      candidate.shape === 'draw' || candidate.shape === 'straight' || candidate.shape === 'fade'
        ? (candidate.shape as Club['shape'])
        : fallback.shape,
    missBiasYards: finiteNumber(candidate.missBiasYards) ? candidate.missBiasYards : fallback.missBiasYards,
  };
}

function normalizeBag(bag: unknown): Club[] {
  const fallback = defaultBag.map((club) => ({ ...club }));
  if (!Array.isArray(bag)) return fallback;
  const candidates = bag.filter((club): club is Partial<Club> => Boolean(club && typeof club === 'object'));
  const candidatesById = new Map<string, Partial<Club>>(
    candidates.filter((club) => typeof club.id === 'string').map((club) => [club.id as string, club] as const),
  );
  return fallback.map((club) => normalizeClub(candidatesById.get(club.id) ?? {}, club));
}

function normalizePinSheet(pin: unknown): PinSheet {
  const candidate: Partial<PinSheet> = pin && typeof pin === 'object' ? (pin as Partial<PinSheet>) : {};
  return {
    xFromCenterYards: finiteNumber(candidate.xFromCenterYards) ? candidate.xFromCenterYards : 0,
    yFromCenterYards: finiteNumber(candidate.yFromCenterYards) ? candidate.yFromCenterYards : 0,
    note: typeof candidate.note === 'string' ? candidate.note : '',
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date(0).toISOString(),
  };
}

function normalizePinSheets(pinSheets: unknown): Record<string, PinSheet> {
  if (!pinSheets || typeof pinSheets !== 'object') return {};
  const normalized: Record<string, PinSheet> = {};
  for (const [holeId, pin] of Object.entries(pinSheets as Record<string, unknown>)) {
    if (!pin || typeof pin !== 'object') continue;
    normalized[holeId] = normalizePinSheet(pin);
  }
  return normalized;
}

function normalizeHazards(hazards: unknown): Hazard[] {
  if (!Array.isArray(hazards)) return [];
  return hazards.flatMap((hazard, index) => {
    if (!hazard || typeof hazard !== 'object') return [];
    const candidate = hazard as Partial<Hazard>;
    const type: Hazard['type'] | null =
      candidate.type === 'bunker' || candidate.type === 'water' || candidate.type === 'desert' || candidate.type === 'trees'
        ? (candidate.type as Hazard['type'])
        : null;
    if (
      !type ||
      !finiteNumber(candidate.x) ||
      !finiteNumber(candidate.y) ||
      !finiteNumber(candidate.widthYards) ||
      !finiteNumber(candidate.lengthYards)
    ) {
      return [];
    }
    return [
      {
        id: typeof candidate.id === 'string' && candidate.id ? candidate.id : `hazard-${index}`,
        type,
        x: candidate.x as number,
        y: candidate.y as number,
        widthYards: Math.max(1, candidate.widthYards as number),
        lengthYards: Math.max(1, candidate.lengthYards as number),
        rotationDeg: finiteNumber(candidate.rotationDeg) ? candidate.rotationDeg : undefined,
        label: typeof candidate.label === 'string' ? candidate.label : undefined,
      },
    ];
  });
}

function normalizeDogleg(dogleg: unknown): Hole['dogleg'] | undefined {
  if (!dogleg || typeof dogleg !== 'object') return undefined;
  const candidate = dogleg as Partial<NonNullable<Hole['dogleg']>>;
  if (!finiteNumber(candidate.atYards) || !finiteNumber(candidate.offsetYards)) return undefined;
  return { atYards: candidate.atYards as number, offsetYards: candidate.offsetYards as number };
}

function normalizeCustomHoles(customHoles: unknown): Hole[] {
  if (!Array.isArray(customHoles)) return [];
  const holesByNumber = new Map<number, Hole>();
  for (const value of customHoles) {
    if (!value || typeof value !== 'object') continue;
    const candidate = value as Partial<Hole>;
    const green = candidate.green && typeof candidate.green === 'object' ? candidate.green : null;
    const par: Hole['par'] | null =
      candidate.par === 3 || candidate.par === 4 || candidate.par === 5 ? (candidate.par as Hole['par']) : null;
    if (
      !par ||
      typeof candidate.id !== 'string' ||
      typeof candidate.name !== 'string' ||
      !finiteNumber(candidate.number) ||
      candidate.number < 1 ||
      candidate.number > 18 ||
      !finiteNumber(candidate.handicapIndex) ||
      !finiteNumber(candidate.lengthYards) ||
      candidate.lengthYards <= 0 ||
      !finiteNumber(candidate.bearingDeg) ||
      !finiteNumber(candidate.elevationChangeFt) ||
      !finiteNumber(candidate.fairwayWidthYards) ||
      !validLatLon(candidate.tee) ||
      !green ||
      !finiteNumber(green.widthYards) ||
      !finiteNumber(green.depthYards) ||
      !validLatLon(green.front) ||
      !validLatLon(green.center) ||
      !validLatLon(green.back)
    ) {
      continue;
    }
    const number = Math.round(candidate.number as number);
    holesByNumber.set(number, {
      id: candidate.id as string,
      number,
      name: candidate.name as string,
      par,
      handicapIndex: clampNumber(Math.round(candidate.handicapIndex as number), 1, 18),
      lengthYards: candidate.lengthYards as number,
      bearingDeg: candidate.bearingDeg as number,
      elevationChangeFt: candidate.elevationChangeFt as number,
      fairwayWidthYards: Math.max(1, candidate.fairwayWidthYards as number),
      tee: { ...(candidate.tee as LatLon) },
      green: {
        widthYards: Math.max(1, green.widthYards),
        depthYards: Math.max(1, green.depthYards),
        front: { ...green.front },
        center: { ...green.center },
        back: { ...green.back },
      },
      dogleg: normalizeDogleg(candidate.dogleg),
      hazards: normalizeHazards(candidate.hazards),
      caddieNote: typeof candidate.caddieNote === 'string' ? candidate.caddieNote : '',
    });
  }
  return [...holesByNumber.values()].sort((a, b) => a.number - b.number);
}

function normalizeHoleNumber(holeNumber: unknown): number {
  return finiteNumber(holeNumber) ? clampNumber(Math.round(holeNumber), 1, 18) : 1;
}

function normalizeActiveView(view: unknown): AppView {
  return view === 'play' || view === 'green' || view === 'bag' || view === 'score' || view === 'match' ? (view as AppView) : 'play';
}

export function createEmptyRound(): RoundState {
  const holes: Record<number, HoleStats> = {};
  for (let holeNumber = 1; holeNumber <= 18; holeNumber += 1) {
    holes[holeNumber] = blankHoleStats();
  }
  return {
    holes,
    players: [
      { id: 'you', name: 'You', handicap: 0 },
      { id: 'opponent', name: 'Opponent', handicap: 20 },
    ],
    matchScores: {
      you: emptyMatchScores(),
      opponent: emptyMatchScores(),
    },
  };
}

export function createInitialState(persisted?: Partial<PinlineState> | null): PinlineState {
  const baseRound = createEmptyRound();
  const persistedRound = persisted?.round;
  const round: RoundState = {
    holes: normalizeHoleStatsRecord(persistedRound?.holes),
    players: normalizePlayers(persistedRound?.players, baseRound.players),
    matchScores: {
      you: normalizeScoreArray(persistedRound?.matchScores?.you),
      opponent: normalizeScoreArray(persistedRound?.matchScores?.opponent),
    },
  };

  const course = getCourseById(typeof persisted?.courseId === 'string' ? persisted.courseId : DEFAULT_COURSE_ID);
  const envInput =
    persisted?.environment ??
    (course.altitudeFt !== undefined ? { altitudeFt: course.altitudeFt } : undefined);

  return {
    version: 1,
    courseId: course.id,
    selectedHoleNumber: normalizeHoleNumber(persisted?.selectedHoleNumber),
    tournamentMode: persisted?.tournamentMode === true,
    simMode: persisted?.simMode === undefined ? true : persisted.simMode === true,
    ballPosition: normalizeLatLon(persisted?.ballPosition),
    targetPosition: normalizeLatLon(persisted?.targetPosition),
    environment: normalizeEnvironment(envInput),
    bag: normalizeBag(persisted?.bag),
    pinSheets: normalizePinSheets(persisted?.pinSheets),
    round,
    customHoles: normalizeCustomHoles(persisted?.customHoles),
    activeView: normalizeActiveView(persisted?.activeView),
    mapperOpen: false,
  };
}

function updateYouScoreFromMatch(round: RoundState, holeNumber: number, score: number | null): RoundState {
  const current = normalizeHoleStats(round.holes?.[holeNumber]);
  return {
    ...round,
    holes: {
      ...round.holes,
      [holeNumber]: {
        ...current,
        score,
      },
    },
  };
}

export function pinlineReducer(state: PinlineState, action: PinlineAction): PinlineState {
  switch (action.type) {
    case 'selectCourse': {
      const course = getCourseById(action.courseId);
      return {
        ...state,
        courseId: course.id,
        selectedHoleNumber: 1,
        ballPosition: null,
        targetPosition: null,
        environment:
          course.altitudeFt !== undefined
            ? { ...state.environment, altitudeFt: course.altitudeFt }
            : state.environment,
      };
    }
    case 'selectHole':
      return {
        ...state,
        selectedHoleNumber: normalizeHoleNumber(action.holeNumber),
        ballPosition: null,
        targetPosition: null,
      };
    case 'setTournamentMode':
      return { ...state, tournamentMode: action.enabled };
    case 'setSimMode':
      return { ...state, simMode: action.enabled };
    case 'setBallPosition':
      return {
        ...state,
        ballPosition: normalizeLatLon(action.position),
        simMode: action.position ? true : state.simMode,
      };
    case 'setTargetPosition':
      return { ...state, targetPosition: normalizeLatLon(action.position) };
    case 'setEnvironment':
      return { ...state, environment: normalizeEnvironment({ ...state.environment, ...definedValues(action.patch) }) };
    case 'updateClub':
      return {
        ...state,
        bag: state.bag.map((club) => (club.id === action.club.id ? normalizeClub(action.club, club) : club)),
      };
    case 'resetBag':
      return { ...state, bag: defaultBag.map((club) => ({ ...club })) };
    case 'setPinSheet':
      return {
        ...state,
        pinSheets: { ...state.pinSheets, [action.holeId]: normalizePinSheet(action.pin) },
      };
    case 'clearPinSheet': {
      const pinSheets = { ...state.pinSheets };
      delete pinSheets[action.holeId];
      return { ...state, pinSheets };
    }
    case 'updateHoleStats': {
      const current = normalizeHoleStats(state.round.holes?.[action.holeNumber]);
      const nextStats = normalizeHoleStats({ ...current, ...definedValues(action.patch) });
      const matchScores = {
        you: normalizeScoreArray(state.round.matchScores?.you),
        opponent: normalizeScoreArray(state.round.matchScores?.opponent),
      };
      let nextRound: RoundState = {
        ...state.round,
        holes: { ...state.round.holes, [action.holeNumber]: nextStats },
        matchScores,
      };
      if (Object.prototype.hasOwnProperty.call(action.patch, 'score')) {
        nextRound = {
          ...nextRound,
          matchScores: {
            ...nextRound.matchScores,
            you: nextRound.matchScores.you.map((score, index) =>
              index === action.holeNumber ? nextStats.score : score,
            ),
          },
        };
      }
      return { ...state, round: nextRound };
    }
    case 'updatePlayer': {
      const players = normalizePlayers(state.round.players, createEmptyRound().players);
      return {
        ...state,
        round: {
          ...state.round,
          players: players.map((player) =>
            player.id === action.player.id ? { ...player, ...action.player, id: player.id } : player,
          ) as [Player, Player],
        },
      };
    }
    case 'setMatchScore': {
      const matchScores = {
        you: normalizeScoreArray(state.round.matchScores?.you),
        opponent: normalizeScoreArray(state.round.matchScores?.opponent),
      };
      if (action.playerId === 'you') {
        matchScores.you = matchScores.you.map((score, index) => (index === action.holeNumber ? action.score : score));
      } else {
        matchScores.opponent = matchScores.opponent.map((score, index) => (index === action.holeNumber ? action.score : score));
      }
      const nextRound: RoundState = {
        ...state.round,
        matchScores,
      };
      return {
        ...state,
        round: action.playerId === 'you' ? updateYouScoreFromMatch(nextRound, action.holeNumber, action.score) : nextRound,
      };
    }
    case 'saveCustomHole': {
      const existing = state.customHoles.filter((hole) => hole.number !== action.hole.number);
      return {
        ...state,
        customHoles: [...existing, action.hole].sort((a, b) => a.number - b.number),
        ballPosition: null,
        targetPosition: null,
      };
    }
    case 'deleteCustomHole':
      return {
        ...state,
        customHoles: state.customHoles.filter((hole) => hole.number !== action.holeNumber),
        ballPosition: null,
        targetPosition: null,
      };
    case 'resetRound': {
      const nextRound = createEmptyRound();
      return { ...state, round: { ...nextRound, players: normalizePlayers(state.round.players, nextRound.players) } };
    }
    case 'setView':
      return { ...state, activeView: normalizeActiveView(action.view) };
    case 'setMapperOpen':
      return { ...state, mapperOpen: action.open };
    default:
      return state;
  }
}
