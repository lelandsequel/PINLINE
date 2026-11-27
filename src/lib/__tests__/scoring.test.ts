import { describe, expect, it } from 'vitest';
import {
  blankHoleStats,
  calculateNassau,
  calculateSkins,
  formatToPar,
  netScore,
  normalizeHoleStats,
  strokesReceivedByHole,
  summarizeRound,
} from '../scoring';
import { buildHole } from '../../data/redRockChampionship';
import type { Hole, HoleStats, Player } from '../../types/golf';

function fixtureHoles(): Hole[] {
  return Array.from({ length: 18 }, (_, index) =>
    buildHole({
      number: index + 1,
      name: `Fixture ${index + 1}`,
      par: 4,
      handicapIndex: index + 1,
      lengthYards: 400,
      bearingDeg: 90,
      elevationChangeFt: 0,
      fairwayWidthYards: 30,
      tee: { lat: 0, lon: index * 0.01 },
      greenWidthYards: 30,
      greenDepthYards: 30,
      hazards: [],
      caddieNote: '',
    }),
  );
}

function blankStatsRecord(): Record<number, HoleStats> {
  const record: Record<number, HoleStats> = {};
  for (let hole = 1; hole <= 18; hole += 1) record[hole] = blankHoleStats();
  return record;
}

describe('round scoring statistics', () => {
  it('matches hand-calculated FIR, GIR, putts, scrambling, sand-save, and to-par statistics', () => {
    const holes = fixtureHoles().map((hole, index) => ({
      ...hole,
      par: (index === 1 ? 5 : index === 2 ? 3 : 4) as 3 | 4 | 5,
    }));
    const stats = blankStatsRecord();
    stats[1] = { ...blankHoleStats(), score: 4, fairway: 'hit', gir: true, putts: 2 };
    stats[2] = { ...blankHoleStats(), score: 5, fairway: 'right', gir: false, putts: 2, upAndDown: 'converted' };
    stats[3] = { ...blankHoleStats(), score: 3, fairway: 'left', gir: true, putts: 1 };
    stats[4] = { ...blankHoleStats(), sandSave: 'converted' };
    stats[5] = { ...blankHoleStats(), sandSave: 'opportunity' };

    const summary = summarizeRound(stats, holes);
    expect(summary.holesPlayed).toBe(3);
    expect(summary.total).toBe(12);
    expect(summary.totalPar).toBe(12);
    expect(summary.toPar).toBe(0);
    expect(summary.fairwaysHit).toBe(1);
    expect(summary.fairwayOpportunities).toBe(2);
    expect(summary.firPercent).toBeCloseTo(50, 9);
    expect(summary.girPercent).toBeCloseTo((2 / 3) * 100, 9);
    expect(summary.putts).toBe(5);
    expect(summary.scramblingConverted).toBe(2);
    expect(summary.scramblingOpportunities).toBe(3);
    expect(summary.scramblingPercent).toBeCloseTo((2 / 3) * 100, 9);
    expect(summary.sandSavesConverted).toBe(1);
    expect(summary.sandSaveOpportunities).toBe(2);
    expect(summary.sandSavePercent).toBeCloseTo(50, 9);
    expect(formatToPar(summary.toPar)).toBe('E');
  });

  it('counts one scrambling opportunity when up-and-down and sand save are both marked on a hole', () => {
    const holes = fixtureHoles();
    const stats = blankStatsRecord();
    stats[1] = { ...blankHoleStats(), upAndDown: 'converted', sandSave: 'converted' };
    stats[2] = { ...blankHoleStats(), upAndDown: 'opportunity', sandSave: 'opportunity' };

    const summary = summarizeRound(stats, holes);
    expect(summary.scramblingOpportunities).toBe(2);
    expect(summary.scramblingConverted).toBe(1);
    expect(summary.scramblingPercent).toBeCloseTo(50, 9);
    expect(summary.sandSaveOpportunities).toBe(2);
    expect(summary.sandSavesConverted).toBe(1);
  });

  it('normalizes undefined hydrated hole-stat fields instead of producing NaN statistics', () => {
    const holes = fixtureHoles();
    const stats = blankStatsRecord();
    stats[1] = {
      score: 4,
      fairway: undefined,
      gir: undefined,
      putts: undefined,
      upAndDown: undefined,
      sandSave: undefined,
      penalties: undefined,
    } as unknown as HoleStats;

    const summary = summarizeRound(stats, holes);
    expect(summary.holesPlayed).toBe(1);
    expect(summary.total).toBe(4);
    expect(summary.putts).toBe(0);
    expect(summary.penalties).toBe(0);
    expect(summary.scramblingOpportunities).toBe(0);
    expect(summary.sandSaveOpportunities).toBe(0);
    expect(Number.isNaN(summary.firPercent)).toBe(false);
    expect(Number.isNaN(summary.girPercent)).toBe(false);
    expect(Number.isNaN(summary.scramblingPercent)).toBe(false);
    expect(normalizeHoleStats(stats[1])).toEqual({ ...blankHoleStats(), score: 4 });
  });
});

describe('handicap allocation, Nassau, and Skins', () => {
  it('allocates twenty strokes with extras on handicap index one and two', () => {
    const allocation = strokesReceivedByHole(20, 0, fixtureHoles());
    expect(allocation[1]).toBe(2);
    expect(allocation[2]).toBe(2);
    expect(allocation[3]).toBe(1);
    expect(allocation[18]).toBe(1);
    expect(netScore(6, 1, allocation)).toBe(4);
    expect(strokesReceivedByHole(0, 20, fixtureHoles())[1]).toBe(0);
  });

  it('allocates exactly the handicap difference when custom holes duplicate an index', () => {
    const holes = fixtureHoles();
    holes[1] = { ...holes[1], handicapIndex: 1 };

    const oneStroke = strokesReceivedByHole(1, 0, holes);
    expect(oneStroke[1]).toBe(1);
    expect(oneStroke[2]).toBe(0);
    expect(Object.values(oneStroke).reduce((sum, strokes) => sum + strokes, 0)).toBe(1);

    const twentyStrokes = strokesReceivedByHole(20, 0, holes);
    expect(twentyStrokes[1]).toBe(2);
    expect(twentyStrokes[2]).toBe(2);
    expect(twentyStrokes[3]).toBe(1);
    expect(Object.values(twentyStrokes).reduce((sum, strokes) => sum + strokes, 0)).toBe(20);
  });

  it('matches hand-calculated Nassau hole wins and segment winners', () => {
    const holes = fixtureHoles();
    const players: [Player, Player] = [
      { id: 'you', name: 'Scratch', handicap: 0 },
      { id: 'opponent', name: 'Twenty', handicap: 20 },
    ];
    const scores = {
      you: Array.from({ length: 19 }, () => null) as (number | null)[],
      opponent: Array.from({ length: 19 }, () => null) as (number | null)[],
    };
    scores.you[1] = 4;
    scores.opponent[1] = 6; // tie after two strokes
    scores.you[2] = 4;
    scores.opponent[2] = 6; // tie after two strokes
    scores.you[3] = 4;
    scores.opponent[3] = 6; // scratch wins after one stroke

    const nassau = calculateNassau(holes, players, scores);
    expect(nassau.front.holesPlayed).toBe(3);
    expect(nassau.front.tied).toBe(2);
    expect(nassau.front.youWins).toBe(1);
    expect(nassau.front.opponentWins).toBe(0);
    expect(nassau.front.winner).toBe('you');
    expect(nassau.front.margin).toBe(1);
    expect(nassau.back.holesPlayed).toBe(0);
    expect(nassau.overall.winner).toBe('you');
  });

  it('matches hand-calculated skins carryover and payout', () => {
    const holes = fixtureHoles();
    const players: [Player, Player] = [
      { id: 'you', name: 'Scratch', handicap: 0 },
      { id: 'opponent', name: 'Twenty', handicap: 20 },
    ];
    const scores = {
      you: Array.from({ length: 19 }, () => null) as (number | null)[],
      opponent: Array.from({ length: 19 }, () => null) as (number | null)[],
    };
    scores.you[1] = 4;
    scores.opponent[1] = 6; // tie, carry 1
    scores.you[2] = 4;
    scores.opponent[2] = 6; // tie, carry 2
    scores.you[3] = 4;
    scores.opponent[3] = 6; // scratch wins 3 skins
    scores.you[4] = 5;
    scores.opponent[4] = 5; // twenty net 4 wins 1 skin

    const skins = calculateSkins(holes, players, scores);
    expect(skins.holes[0].winner).toBeNull();
    expect(skins.holes[1].carryAfter).toBe(2);
    expect(skins.holes[2].winner).toBe('you');
    expect(skins.holes[2].skinsAwarded).toBe(3);
    expect(skins.holes[3].winner).toBe('opponent');
    expect(skins.holes[3].skinsAwarded).toBe(1);
    expect(skins.youSkins).toBe(3);
    expect(skins.opponentSkins).toBe(1);
  });
});
