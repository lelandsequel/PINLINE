import type { Club } from '../types/golf';

export interface ClubRecommendation {
  primary: Club;
  backup: Club;
  /** Signed aim correction in yards. Positive means aim right, negative means aim left. */
  aimX: number;
  aimInstruction: string;
  distanceDeltaYards: number;
}

function shapeLabel(shape: Club['shape']): string {
  return shape.charAt(0).toUpperCase() + shape.slice(1);
}

/**
 * Recommends the nearest stock-carry club and the next-best backup.
 * Lateral aim compensates for the player's typical signed miss and optional wind aim.
 */
export function recommendClub(
  distanceYards: number,
  bag: Club[],
  windAimOffsetYards = 0,
): ClubRecommendation | null {
  const playable = bag.filter((club) => club.carryYards > 0);
  if (!playable.length) return null;

  const ranked = [...playable].sort(
    (a, b) => Math.abs(a.carryYards - distanceYards) - Math.abs(b.carryYards - distanceYards),
  );
  const primary = ranked[0];
  const backup = ranked[1] ?? ranked[0];
  const biasCompensation = -primary.missBiasYards;
  const aimX = biasCompensation + windAimOffsetYards;
  const direction = aimX < 0 ? 'left' : 'right';
  const magnitude = Math.abs(aimX);
  const hasBiasCompensation = Math.abs(biasCompensation) >= 0.5;
  const hasWindCompensation = Math.abs(windAimOffsetYards) >= 0.5;
  const dispersionReason = primary.shape === 'straight' ? 'dispersion' : primary.shape;
  const aimReason = hasBiasCompensation && hasWindCompensation
    ? `${dispersionReason} and wind`
    : hasBiasCompensation
      ? dispersionReason
      : hasWindCompensation
        ? 'wind'
        : 'dispersion and wind';
  const aimInstruction =
    magnitude < 0.5
      ? `Stock ${primary.name} · aim at pin`
      : `Stock ${primary.name} · aim ${magnitude.toFixed(0)} yds ${direction} of pin for ${aimReason}`;

  return {
    primary,
    backup,
    aimX,
    aimInstruction,
    distanceDeltaYards: primary.carryYards - distanceYards,
  };
}

export function dispersionWindow(club: Club): string {
  const side = club.missBiasYards >= 0 ? 'R' : 'L';
  return `${shapeLabel(club.shape)} · bias ${Math.abs(club.missBiasYards).toFixed(0)}y ${side}`;
}
