import type { Hole, HoleStats, Player } from '../types/golf';

export function blankHoleStats(): HoleStats {
  return {
    score: null,
    fairway: null,
    gir: null,
    putts: null,
    upAndDown: 'none',
    sandSave: 'none',
    penalties: 0,
  };
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function normalizeHoleStats(stats?: Partial<HoleStats> | null): HoleStats {
  const blank = blankHoleStats();
  if (!stats || typeof stats !== 'object') return blank;
  return {
    score: finiteNumber(stats.score) ? stats.score : null,
    fairway: stats.fairway === 'left' || stats.fairway === 'hit' || stats.fairway === 'right' ? stats.fairway : null,
    gir: typeof stats.gir === 'boolean' ? stats.gir : null,
    putts: finiteNumber(stats.putts) ? stats.putts : null,
    upAndDown: stats.upAndDown === 'opportunity' || stats.upAndDown === 'converted' ? stats.upAndDown : 'none',
    sandSave: stats.sandSave === 'opportunity' || stats.sandSave === 'converted' ? stats.sandSave : 'none',
    penalties: finiteNumber(stats.penalties) ? Math.max(0, stats.penalties) : 0,
  };
}

export interface RoundSummary {
  holesPlayed: number;
  front9: number;
  back9: number;
  total: number;
  frontPar: number;
  backPar: number;
  totalPar: number;
  toPar: number;
  fairwaysHit: number;
  fairwayOpportunities: number;
  firPercent: number;
  greensInRegulation: number;
  girOpportunities: number;
  girPercent: number;
  putts: number;
  scramblingConverted: number;
  scramblingOpportunities: number;
  scramblingPercent: number;
  sandSavesConverted: number;
  sandSaveOpportunities: number;
  sandSavePercent: number;
  penalties: number;
}

function percent(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : (numerator / denominator) * 100;
}

export function summarizeRound(stats: Record<number, HoleStats> | null | undefined, holes: Hole[]): RoundSummary {
  const summary: RoundSummary = {
    holesPlayed: 0,
    front9: 0,
    back9: 0,
    total: 0,
    frontPar: 0,
    backPar: 0,
    totalPar: 0,
    toPar: 0,
    fairwaysHit: 0,
    fairwayOpportunities: 0,
    firPercent: 0,
    greensInRegulation: 0,
    girOpportunities: 0,
    girPercent: 0,
    putts: 0,
    scramblingConverted: 0,
    scramblingOpportunities: 0,
    scramblingPercent: 0,
    sandSavesConverted: 0,
    sandSaveOpportunities: 0,
    sandSavePercent: 0,
    penalties: 0,
  };

  const source: Partial<Record<number, HoleStats>> = stats ?? {};
  for (const hole of holes) {
    const stat = normalizeHoleStats(source[hole.number]);
    if (stat.score !== null) {
      summary.holesPlayed += 1;
      if (hole.number <= 9) {
        summary.front9 += stat.score;
        summary.frontPar += hole.par;
      } else {
        summary.back9 += stat.score;
        summary.backPar += hole.par;
      }
      summary.total += stat.score;
      summary.totalPar += hole.par;
    }
    if (hole.par > 3 && stat.fairway) {
      summary.fairwayOpportunities += 1;
      if (stat.fairway === 'hit') summary.fairwaysHit += 1;
    }
    if (stat.gir !== null) {
      summary.girOpportunities += 1;
      if (stat.gir) summary.greensInRegulation += 1;
    }
    if (stat.putts !== null) summary.putts += stat.putts;
    const hasScramblingOpportunity = stat.upAndDown !== 'none' || stat.sandSave !== 'none';
    if (hasScramblingOpportunity) {
      summary.scramblingOpportunities += 1;
      if (stat.upAndDown === 'converted' || stat.sandSave === 'converted') summary.scramblingConverted += 1;
    }
    if (stat.sandSave !== 'none') {
      summary.sandSaveOpportunities += 1;
      if (stat.sandSave === 'converted') summary.sandSavesConverted += 1;
    }
    summary.penalties += stat.penalties;
  }

  summary.toPar = summary.total - summary.totalPar;
  summary.firPercent = percent(summary.fairwaysHit, summary.fairwayOpportunities);
  summary.girPercent = percent(summary.greensInRegulation, summary.girOpportunities);
  summary.scramblingPercent = percent(summary.scramblingConverted, summary.scramblingOpportunities);
  summary.sandSavePercent = percent(summary.sandSavesConverted, summary.sandSaveOpportunities);
  return summary;
}

/** Allocates handicap strokes using each hole's handicap index, wrapping after 18. */
export function strokesReceivedByHole(playerHandicap: number, opponentHandicap: number, holes: Hole[]): Record<number, number> {
  const difference = Math.max(0, Math.round(playerHandicap - opponentHandicap));
  const allocation: Record<number, number> = {};
  for (const hole of holes) allocation[hole.number] = 0;
  if (difference === 0) return allocation;

  const base = Math.floor(difference / 18);
  const remainder = difference % 18;
  const rankedHoles = [...holes].sort((a, b) => a.handicapIndex - b.handicapIndex || a.number - b.number);
  rankedHoles.forEach((hole, rank) => {
    allocation[hole.number] = base + (rank < remainder ? 1 : 0);
  });
  return allocation;
}

export function netScore(gross: number, holeNumber: number, allocation: Record<number, number>): number {
  return gross - (allocation[holeNumber] ?? 0);
}

export type NassauSegment = 'front' | 'back' | 'overall';

export interface NassauSegmentResult {
  segment: NassauSegment;
  holesPlayed: number;
  youWins: number;
  opponentWins: number;
  tied: number;
  winner: Player['id'] | null;
  margin: number;
}

export interface NassauResult {
  front: NassauSegmentResult;
  back: NassauSegmentResult;
  overall: NassauSegmentResult;
}

function compareNet(a: number, b: number): -1 | 0 | 1 {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function calculateNassau(
  holes: Hole[],
  players: [Player, Player],
  scores: Record<Player['id'], (number | null)[]>,
): NassauResult {
  const [you, opponent] = players;
  const yourScores = Array.isArray(scores.you) ? scores.you : [];
  const opponentScores = Array.isArray(scores.opponent) ? scores.opponent : [];
  const youAllocation = strokesReceivedByHole(you.handicap, opponent.handicap, holes);
  const opponentAllocation = strokesReceivedByHole(opponent.handicap, you.handicap, holes);

  const empty = (segment: NassauSegment): NassauSegmentResult => ({
    segment,
    holesPlayed: 0,
    youWins: 0,
    opponentWins: 0,
    tied: 0,
    winner: null,
    margin: 0,
  });
  const result: NassauResult = { front: empty('front'), back: empty('back'), overall: empty('overall') };

  for (const hole of holes) {
    const yourGross = yourScores[hole.number];
    const opponentGross = opponentScores[hole.number];
    if (yourGross === null || opponentGross === null || yourGross === undefined || opponentGross === undefined) continue;

    const yourNet = netScore(yourGross, hole.number, youAllocation);
    const opponentNet = netScore(opponentGross, hole.number, opponentAllocation);
    const outcome = compareNet(yourNet, opponentNet);
    const segments = [result.overall, hole.number <= 9 ? result.front : result.back];
    for (const segment of segments) {
      segment.holesPlayed += 1;
      if (outcome === -1) segment.youWins += 1;
      else if (outcome === 1) segment.opponentWins += 1;
      else segment.tied += 1;
    }
  }

  for (const segment of [result.front, result.back, result.overall]) {
    segment.margin = segment.youWins - segment.opponentWins;
    segment.winner = segment.margin > 0 ? 'you' : segment.margin < 0 ? 'opponent' : null;
  }
  return result;
}

export interface SkinHoleResult {
  holeNumber: number;
  winner: Player['id'] | null;
  skinsAwarded: number;
  carryAfter: number;
  yourNet: number | null;
  opponentNet: number | null;
}

export interface SkinsResult {
  holes: SkinHoleResult[];
  youSkins: number;
  opponentSkins: number;
  carry: number;
}

export function calculateSkins(
  holes: Hole[],
  players: [Player, Player],
  scores: Record<Player['id'], (number | null)[]>,
): SkinsResult {
  const [you, opponent] = players;
  const yourScores = Array.isArray(scores.you) ? scores.you : [];
  const opponentScores = Array.isArray(scores.opponent) ? scores.opponent : [];
  const youAllocation = strokesReceivedByHole(you.handicap, opponent.handicap, holes);
  const opponentAllocation = strokesReceivedByHole(opponent.handicap, you.handicap, holes);
  const result: SkinsResult = { holes: [], youSkins: 0, opponentSkins: 0, carry: 0 };
  let carry = 0;

  for (const hole of holes) {
    const yourGross = yourScores[hole.number];
    const opponentGross = opponentScores[hole.number];
    if (yourGross === null || opponentGross === null || yourGross === undefined || opponentGross === undefined) {
      result.holes.push({
        holeNumber: hole.number,
        winner: null,
        skinsAwarded: 0,
        carryAfter: carry,
        yourNet: null,
        opponentNet: null,
      });
      continue;
    }

    const yourNet = netScore(yourGross, hole.number, youAllocation);
    const opponentNet = netScore(opponentGross, hole.number, opponentAllocation);
    let winner: Player['id'] | null = null;
    let skinsAwarded = 0;
    if (yourNet < opponentNet) {
      winner = 'you';
      skinsAwarded = carry + 1;
      result.youSkins += skinsAwarded;
      carry = 0;
    } else if (opponentNet < yourNet) {
      winner = 'opponent';
      skinsAwarded = carry + 1;
      result.opponentSkins += skinsAwarded;
      carry = 0;
    } else {
      carry += 1;
    }

    result.holes.push({
      holeNumber: hole.number,
      winner,
      skinsAwarded,
      carryAfter: carry,
      yourNet,
      opponentNet,
    });
  }

  result.carry = carry;
  return result;
}

export function formatToPar(toPar: number): string {
  if (toPar === 0) return 'E';
  return toPar > 0 ? `+${toPar}` : `${toPar}`;
}
