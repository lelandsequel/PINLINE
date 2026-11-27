import { paiuteWolf } from './paiuteWolf';
import { redRockChampionship } from './redRockChampionship';
import type { Course, Hole } from '../types/golf';

export const courses: Course[] = [
  paiuteWolf,
  { ...redRockChampionship, shortName: 'Red Rock', altitudeFt: 2200 },
];

export const DEFAULT_COURSE_ID = paiuteWolf.id;

export function getCourseById(courseId: string): Course {
  return courses.find((course) => course.id === courseId) ?? paiuteWolf;
}

export function courseHolesWithOverrides(course: Course, customHoles: Hole[]): Hole[] {
  const byNumber = new Map(customHoles.map((hole) => [hole.number, hole]));
  return course.holes.map((hole) => byNumber.get(hole.number) ?? hole);
}
