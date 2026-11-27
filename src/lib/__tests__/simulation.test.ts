import { describe, expect, it } from 'vitest';
import { redRockChampionship } from '../../data/redRockChampionship';
import { createInitialState, pinlineReducer } from '../../state/pinlineReducer';
import { greenYardages, localPointToLatLon, pinLatLon, twoSegmentTargetMath } from '../geo';

describe('simulated position updates', () => {
  it('recomputes F/C/B, pin, carry, and remaining yardages immediately from reducer state', () => {
    const hole = redRockChampionship.holes[4];
    let state = createInitialState(null);

    const firstBall = localPointToLatLon({ x: 0, y: hole.lengthYards - 200 }, hole);
    state = pinlineReducer(state, { type: 'setBallPosition', position: firstBall });
    const firstYardages = greenYardages(state.ballPosition!, hole, null);
    expect(firstYardages.center).toBeCloseTo(200, 2);
    expect(firstYardages.pin).toBeCloseTo(200, 2);

    const secondBall = localPointToLatLon({ x: 0, y: hole.lengthYards - 150 }, hole);
    state = pinlineReducer(state, { type: 'setBallPosition', position: secondBall });
    const secondYardages = greenYardages(state.ballPosition!, hole, null);
    expect(secondYardages.center).toBeCloseTo(150, 2);
    expect(secondYardages.front).toBeCloseTo(150 - hole.green.depthYards / 2, 2);
    expect(secondYardages.back).toBeCloseTo(150 + hole.green.depthYards / 2, 2);

    const target = localPointToLatLon({ x: 0, y: hole.lengthYards - 92 }, hole);
    state = pinlineReducer(state, { type: 'setTargetPosition', position: target });
    const targetMath = twoSegmentTargetMath(state.ballPosition!, state.targetPosition!, pinLatLon(hole, null));
    expect(targetMath.carry).toBeCloseTo(58, 2);
    expect(targetMath.remaining).toBeCloseTo(92, 2);
  });
});
