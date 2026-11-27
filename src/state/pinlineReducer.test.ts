import { describe, expect, it } from 'vitest';
import { createCustomHole } from '../lib/customCourse';
import { blankHoleStats } from '../lib/scoring';
import { createInitialState, pinlineReducer } from './pinlineReducer';
import type { HoleStats } from '../types/golf';
import type { PinlineState } from './pinlineReducer';

const position = { lat: 36.1028, lon: -115.3492 };
const target = { lat: 36.103, lon: -115.349 };

function customHoleFixture() {
  return createCustomHole({
    number: 1,
    par: 4,
    handicapIndex: 7,
    tee: { lat: 36.2, lon: -115.2 },
    greenCenter: { lat: 36.2035, lon: -115.2 },
    greenWidthYards: 30,
    greenDepthYards: 32,
    elevationChangeFt: 10,
    name: 'Mapped Test Hole',
  });
}

describe('pinline reducer position lifecycle', () => {
  it('switches to sim mode whenever a ball is manually placed', () => {
    const liveState = { ...createInitialState(null), simMode: false };
    const next = pinlineReducer(liveState, { type: 'setBallPosition', position });
    expect(next.simMode).toBe(true);
    expect(next.ballPosition).toEqual(position);
  });

  it('does not switch to sim mode when only a target is placed', () => {
    const liveState = { ...createInitialState(null), simMode: false };
    const next = pinlineReducer(liveState, { type: 'setTargetPosition', position: target });
    expect(next.simMode).toBe(false);
    expect(next.targetPosition).toEqual(target);
  });

  it('resets ball and target positions after saving a custom hole', () => {
    const positioned = {
      ...createInitialState(null),
      ballPosition: position,
      targetPosition: target,
    };
    const next = pinlineReducer(positioned, { type: 'saveCustomHole', hole: customHoleFixture() });
    expect(next.ballPosition).toBeNull();
    expect(next.targetPosition).toBeNull();
  });

  it('resets ball and target positions after deleting a custom hole', () => {
    const hole = customHoleFixture();
    const positioned = {
      ...createInitialState(null),
      customHoles: [hole],
      ballPosition: position,
      targetPosition: target,
    };
    const next = pinlineReducer(positioned, { type: 'deleteCustomHole', holeNumber: hole.number });
    expect(next.ballPosition).toBeNull();
    expect(next.targetPosition).toBeNull();
  });
});

describe('pinline state hydration guards', () => {
  it('fills undefined hydrated round, environment, bag, and pin-sheet fields with safe values', () => {
    const persisted = {
      selectedHoleNumber: undefined,
      environment: {
        windSpeedMph: undefined,
        windFromDeg: undefined,
        temperatureF: undefined,
        altitudeFt: undefined,
      },
      bag: [
        {
          id: '8i',
          name: '8 Iron',
          carryYards: undefined,
          shape: undefined,
          missBiasYards: undefined,
        },
      ],
      pinSheets: {
        'hole-1': {
          xFromCenterYards: undefined,
          yFromCenterYards: undefined,
          note: undefined,
          updatedAt: undefined,
        },
      },
      round: {
        holes: {
          1: {
            score: 3,
            fairway: undefined,
            gir: undefined,
            putts: undefined,
            upAndDown: undefined,
            sandSave: undefined,
            penalties: undefined,
          },
        },
        players: [
          { id: 'you', name: 'Scratch', handicap: undefined },
          { id: 'opponent', name: undefined, handicap: 20 },
        ],
        matchScores: {
          you: undefined,
          opponent: undefined,
        },
      },
      customHoles: [customHoleFixture()],
    } as unknown as Partial<PinlineState>;

    const state = createInitialState(persisted);
    expect(state.selectedHoleNumber).toBe(1);
    expect(state.environment).toEqual({ windSpeedMph: 8, windFromDeg: 225, temperatureF: 86, altitudeFt: 2200 });
    expect(state.bag.find((club) => club.id === '8i')).toMatchObject({ carryYards: 162, shape: 'fade', missBiasYards: 4 });
    expect(state.pinSheets['hole-1']).toMatchObject({ xFromCenterYards: 0, yFromCenterYards: 0, note: '' });
    expect(state.round.holes[1]).toEqual({ ...blankHoleStats(), score: 3 });
    expect(state.round.players[0]).toMatchObject({ name: 'Scratch', handicap: 0 });
    expect(state.round.players[1]).toMatchObject({ name: 'Opponent', handicap: 20 });
    expect(state.round.matchScores.you).toHaveLength(19);
    expect(state.round.matchScores.you.every((score) => score === null)).toBe(true);
    expect(state.customHoles[0].name).toBe('Mapped Test Hole');
  });

  it('does not erase existing hole statistics when a malformed update contains undefined fields', () => {
    const state = createInitialState(null);
    const withStats = pinlineReducer(state, {
      type: 'updateHoleStats',
      holeNumber: 1,
      patch: { upAndDown: 'converted', penalties: 1 },
    });
    const next = pinlineReducer(withStats, {
      type: 'updateHoleStats',
      holeNumber: 1,
      patch: { upAndDown: undefined, penalties: undefined } as unknown as Partial<HoleStats>,
    });

    expect(next.round.holes[1].upAndDown).toBe('converted');
    expect(next.round.holes[1].penalties).toBe(1);
  });
});
