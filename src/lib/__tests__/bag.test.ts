import { describe, expect, it } from 'vitest';
import { recommendClub } from '../bag';
import { defaultBag } from '../../data/defaultBag';
import type { Club } from '../../types/golf';

describe('bag and dispersion-aware club recommendation', () => {
  it('recommends the stock 8 iron nearest 162 yards with left aim for a right miss', () => {
    const recommendation = recommendClub(160, defaultBag);
    expect(recommendation).not.toBeNull();
    expect(recommendation?.primary.id).toBe('8i');
    expect(recommendation?.backup).toBeTruthy();
    expect(recommendation?.aimX).toBeCloseTo(-4, 9);
    expect(recommendation?.aimInstruction).toBe('Stock 8 Iron · aim 4 yds left of pin for fade');
  });

  it('combines miss compensation with wind aim offset', () => {
    const recommendation = recommendClub(160, defaultBag, 2);
    expect(recommendation?.aimX).toBeCloseTo(-2, 9);
    expect(recommendation?.aimInstruction).toBe('Stock 8 Iron · aim 2 yds left of pin for fade and wind');
  });

  it('attributes straight-club aim correction to wind instead of a straight shot shape', () => {
    const straightBag: Club[] = [
      { id: '6i', name: '6 Iron', carryYards: 186, shape: 'straight', missBiasYards: 0 },
      { id: '7i', name: '7 Iron', carryYards: 174, shape: 'straight', missBiasYards: 0 },
    ];
    const recommendation = recommendClub(174, straightBag, -3);
    expect(recommendation?.aimInstruction).toBe('Stock 7 Iron · aim 3 yds left of pin for wind');
    expect(recommendation?.aimInstruction).not.toContain('for straight');
  });

  it('returns null for an empty playable bag', () => {
    expect(recommendClub(150, [])).toBeNull();
  });
});
