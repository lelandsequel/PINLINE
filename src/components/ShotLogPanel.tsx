import { formatToPar } from '../lib/scoring';
import type { RoundSummary } from '../lib/scoring';
import type { FairwayResult, Hole, HoleStats, SandSaveResult, UpAndDownResult } from '../types/golf';

interface ShotLogPanelProps {
  hole: Hole;
  stats: HoleStats;
  summary: RoundSummary;
  onUpdate: (patch: Partial<HoleStats>) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function ShotLogPanel({ hole, stats, summary, onUpdate }: ShotLogPanelProps) {
  const score = stats.score ?? hole.par;
  const putts = stats.putts ?? 2;
  const fairwayOptions: { value: FairwayResult; label: string }[] = [
    { value: 'left', label: 'Left' },
    { value: 'hit', label: 'Hit' },
    { value: 'right', label: 'Right' },
  ];
  const upDownOptions: { value: UpAndDownResult; label: string }[] = [
    { value: 'none', label: 'N/A' },
    { value: 'opportunity', label: 'Missed' },
    { value: 'converted', label: 'Saved' },
  ];
  const sandOptions: { value: SandSaveResult; label: string }[] = [
    { value: 'none', label: 'N/A' },
    { value: 'opportunity', label: 'Missed' },
    { value: 'converted', label: 'Saved' },
  ];

  return (
    <section className="panel" aria-label="Shot log and hole statistics">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">Shot log</p>
            <h2 className="panel-title">Hole {hole.number} Stats</h2>
          </div>
          <span className={`to-par-badge${summary.toPar > 0 ? ' over' : ''}`} aria-label="Round score to par">
            {formatToPar(summary.toPar)}
          </span>
        </div>

        <div className="stat-grid">
          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Score</span>
              <span className="small-text">Par {hole.par}</span>
            </div>
            <div className="stepper">
              <button type="button" aria-label="Decrease score" onClick={() => onUpdate({ score: clamp(score - 1, 1, 12) })}>−</button>
              <output>{stats.score ?? '—'}</output>
              <button type="button" aria-label="Increase score" onClick={() => onUpdate({ score: clamp(score + 1, 1, 12) })}>+</button>
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Fairway</span>
              {hole.par === 3 && <span className="small-text">Not tracked on par 3</span>}
            </div>
            <div className="segmented">
              {fairwayOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={stats.fairway === option.value ? 'active' : ''}
                  onClick={() => onUpdate({ fairway: stats.fairway === option.value ? null : option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Green in regulation</span>
            </div>
            <div className="segmented">
              <button type="button" className={stats.gir === true ? 'active' : ''} onClick={() => onUpdate({ gir: stats.gir === true ? null : true })}>
                GIR
              </button>
              <button type="button" className={stats.gir === false ? 'active' : ''} onClick={() => onUpdate({ gir: stats.gir === false ? null : false })}>
                Miss
              </button>
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Putts</span>
            </div>
            <div className="stepper">
              <button type="button" aria-label="Decrease putts" onClick={() => onUpdate({ putts: clamp(putts - 1, 0, 6) })}>−</button>
              <output>{stats.putts ?? '—'}</output>
              <button type="button" aria-label="Increase putts" onClick={() => onUpdate({ putts: clamp(putts + 1, 0, 6) })}>+</button>
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Up and down</span>
            </div>
            <div className="segmented">
              {upDownOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-label={`Up and down ${option.label}`}
                  className={stats.upAndDown === option.value ? 'active' : ''}
                  onClick={() => onUpdate({ upAndDown: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Sand save</span>
            </div>
            <div className="segmented">
              {sandOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-label={`Sand save ${option.label}`}
                  className={stats.sandSave === option.value ? 'active' : ''}
                  onClick={() => onUpdate({ sandSave: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stat-control">
            <div className="stat-control-header">
              <span className="form-label">Penalties</span>
            </div>
            <div className="stepper">
              <button type="button" aria-label="Decrease penalties" onClick={() => onUpdate({ penalties: clamp(stats.penalties - 1, 0, 6) })}>−</button>
              <output>{stats.penalties}</output>
              <button type="button" aria-label="Increase penalties" onClick={() => onUpdate({ penalties: clamp(stats.penalties + 1, 0, 6) })}>+</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
