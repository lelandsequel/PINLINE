import { formatToPar } from '../lib/scoring';
import type { RoundSummary } from '../lib/scoring';
import type { Hole, HoleStats } from '../types/golf';

interface ScorecardDrawerProps {
  holes: Hole[];
  stats: Record<number, HoleStats>;
  summary: RoundSummary;
  onClose: () => void;
  onReset: () => void;
}

export function ScorecardDrawer({ holes, stats, summary, onClose, onReset }: ScorecardDrawerProps) {
  const renderNine = (nine: Hole[], label: string, total: number) => (
    <>
      <tr>
        <th>{label}</th>
        {nine.map((hole) => (
          <th key={hole.number}>{hole.number}</th>
        ))}
        <th>Total</th>
      </tr>
      <tr>
        <td>Par</td>
        {nine.map((hole) => (
          <td key={hole.number}>{hole.par}</td>
        ))}
        <td>{nine.reduce((sum, hole) => sum + hole.par, 0)}</td>
      </tr>
      <tr>
        <td>Score</td>
        {nine.map((hole) => {
          const score = stats[hole.number]?.score ?? null;
          const relation = score === null ? 0 : score - hole.par;
          return (
            <td key={hole.number} style={{ color: relation < 0 ? '#34d399' : relation > 0 ? '#ef4444' : undefined }}>
              {score ?? '—'}
            </td>
          );
        })}
        <td>{total || '—'}</td>
      </tr>
    </>
  );

  const front = holes.slice(0, 9);
  const back = holes.slice(9);

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <section className="drawer" role="dialog" aria-modal="true" aria-label="18 hole scorecard" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-inner">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Round scorecard</p>
              <h2 className="panel-title">Scoring Drawer</h2>
              <p className="panel-subtitle">Live skilled-golfer statistics with front, back, and total scoring.</p>
            </div>
            <div className="control-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  if (window.confirm('Reset the full round, statistics, and match scores?')) onReset();
                }}
              >
                Reset
              </button>
              <button type="button" className="ghost-button" onClick={onClose}>
                Close
              </button>
            </div>
          </div>

          <div className="scorecard-scroll">
            <table className="scorecard-table">
              <tbody>
                {renderNine(front, 'Front', summary.front9)}
                {renderNine(back, 'Back', summary.back9)}
                <tr>
                  <th>Round</th>
                  <td colSpan={9}>Total score</td>
                  <td>{summary.total || '—'}</td>
                </tr>
                <tr>
                  <th>To par</th>
                  <td colSpan={9}>{summary.holesPlayed} holes recorded</td>
                  <td>{summary.holesPlayed ? formatToPar(summary.toPar) : '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="stats-cards">
            <div className="metric-card">
              <span className="metric-label">FIR</span>
              <strong>{summary.firPercent.toFixed(0)}%</strong>
              <div className="small-text">{summary.fairwaysHit}/{summary.fairwayOpportunities} fairways</div>
            </div>
            <div className="metric-card">
              <span className="metric-label">GIR</span>
              <strong>{summary.girPercent.toFixed(0)}%</strong>
              <div className="small-text">{summary.greensInRegulation}/{summary.girOpportunities} greens</div>
            </div>
            <div className="metric-card">
              <span className="metric-label">Putts</span>
              <strong>{summary.putts}</strong>
              <div className="small-text">round total</div>
            </div>
            <div className="metric-card">
              <span className="metric-label">Scrambling</span>
              <strong>{summary.scramblingPercent.toFixed(0)}%</strong>
              <div className="small-text">{summary.scramblingConverted}/{summary.scramblingOpportunities} converted</div>
            </div>
            <div className="metric-card">
              <span className="metric-label">Sand Save</span>
              <strong>{summary.sandSavePercent.toFixed(0)}%</strong>
              <div className="small-text">{summary.sandSavesConverted}/{summary.sandSaveOpportunities} converted</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
