import { buildHole } from '../data/redRockChampionship';
import type { Hole, LatLon } from '../types/golf';
import { bearingDegrees, haversineYards } from './geo';

export interface CustomHoleInput {
  number: number;
  par: 3 | 4 | 5;
  handicapIndex: number;
  tee: LatLon;
  greenCenter: LatLon;
  greenWidthYards: number;
  greenDepthYards: number;
  elevationChangeFt: number;
  name?: string;
}

function validCoordinate(point: LatLon): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lon) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lon) <= 180
  );
}

export function validateCustomHoleInput(input: CustomHoleInput): string | null {
  if (!validCoordinate(input.tee)) return 'Enter a valid tee coordinate.';
  if (!validCoordinate(input.greenCenter)) return 'Enter a valid green coordinate.';
  if (!Number.isInteger(input.number) || input.number < 1 || input.number > 18) return 'Choose a hole number from 1 through 18.';
  if (!Number.isInteger(input.handicapIndex) || input.handicapIndex < 1 || input.handicapIndex > 18) return 'Handicap index must be between 1 and 18.';
  if (!Number.isFinite(input.elevationChangeFt) || Math.abs(input.elevationChangeFt) > 500) return 'Elevation change must be between -500 and 500 feet.';
  const length = haversineYards(input.tee, input.greenCenter);
  if (length < 70) return 'The tee and green are too close together to form a hole.';
  if (length > 720) return 'The tee and green are more than 720 yards apart.';
  if (!Number.isFinite(input.greenWidthYards) || input.greenWidthYards < 12 || input.greenWidthYards > 60) return 'Green width must be between 12 and 60 yards.';
  if (!Number.isFinite(input.greenDepthYards) || input.greenDepthYards < 12 || input.greenDepthYards > 60) return 'Green depth must be between 12 and 60 yards.';
  return null;
}

/** Builds a playable custom hole from two real GPS points. */
export function createCustomHole(input: CustomHoleInput): Hole {
  const error = validateCustomHoleInput(input);
  if (error) throw new Error(error);
  const lengthYards = Math.round(haversineYards(input.tee, input.greenCenter));
  const bearingDeg = bearingDegrees(input.tee, input.greenCenter);
  const hole = buildHole({
    number: input.number,
    name: input.name?.trim() || `Custom Hole ${input.number}`,
    par: input.par,
    handicapIndex: input.handicapIndex,
    lengthYards,
    bearingDeg,
    elevationChangeFt: input.elevationChangeFt,
    fairwayWidthYards: input.par === 3 ? 24 : 32,
    tee: input.tee,
    greenWidthYards: input.greenWidthYards,
    greenDepthYards: input.greenDepthYards,
    hazards: [],
    caddieNote: 'Custom mapped hole. Verify hazards and carries on site.',
  });
  return {
    ...hole,
    id: `custom-hole-${input.number}`,
  };
}
