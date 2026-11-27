import type { Hole, HoleStats } from '../types/golf';

interface HoleSelectorProps {
  holes: Hole[];
  selectedHoleNumber: number;
  stats: Record<number, HoleStats>;
  customHoleNumbers: Set<number>;
  onSelect: (holeNumber: number) => void;
}

export function HoleSelector({ holes, selectedHoleNumber, stats, customHoleNumbers, onSelect }: HoleSelectorProps) {
  return (
    <div className="hole-selector" aria-label="Select hole">
      {holes.map((hole) => {
        const scored = stats[hole.number]?.score !== null;
        return (
          <button
            key={hole.id}
            type="button"
            className={`hole-button${hole.number === selectedHoleNumber ? ' active' : ''}${scored ? ' scored' : ''}`}
            onClick={() => onSelect(hole.number)}
            aria-label={`Hole ${hole.number}, par ${hole.par}${customHoleNumbers.has(hole.number) ? ', custom mapped' : ''}`}
          >
            <span className="hole-num">{hole.number}</span>
            <span className="hole-par">P{hole.par}{customHoleNumbers.has(hole.number) ? ' C' : ''}</span>
          </button>
        );
      })}
    </div>
  );
}
