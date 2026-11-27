import { calculateNassau, calculateSkins, netScore, strokesReceivedByHole } from '../lib/scoring';
import type { Hole, Player } from '../types/golf';
import { NumericInput } from './NumericInput';

interface MatchTrackerProps {
  holes: Hole[];
  players: [Player, Player];
  scores: Record<Player['id'], (number | null)[]>;
  onUpdatePlayer: (player: Player) => void;
  onScoreChange: (playerId: Player['id'], holeNumber: number, score: number | null) => void;
}

function scoreInput(value: string): number | null {
  if (value === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(1, Math.min(12, Math.round(parsed)));
}

function segmentText(youName: string, opponentName: string, winner: Player['id'] | null, margin: number): string {
  if (!winner || margin === 0) return 'All square';
  const lead = Math.abs(margin);
  return `${winner === 'you' ? youName : opponentName} ${lead} up`;
}

export function MatchTracker({ holes, players, scores, onUpdatePlayer, onScoreChange }: MatchTrackerProps) {
  const [you, opponent] = players;
  const youStrokes = strokesReceivedByHole(you.handicap, opponent.handicap, holes);
  const opponentStrokes = strokesReceivedByHole(opponent.handicap, you.handicap, holes);
  const nassau = calculateNassau(holes, players, scores);
  const skins = calculateSkins(holes, players, scores);

  const playerEditor = (player: Player) => (
    <div className="player-editor" key={player.id}>
      <label className="field">
        <span>{player.id === 'you' ? 'Player one' : 'Player two'}</span>
        <input value={player.name} onChange={(event) => onUpdatePlayer({ ...player, name: event.target.value })} />
      </label>
      <label className="field">
        <span>Handicap</span>
        <NumericInput
          inputMode="numeric"
          min={0}
          max={54}
          value={player.handicap}
          onValueChange={(handicap) => onUpdatePlayer({ ...player, handicap: Math.round(handicap) })}
        />
      </label>
    </div>
  );

  return (
    <section className="panel" aria-label="Nassau and skins match tracker">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">Side games</p>
            <h2 className="panel-title">Nassau + Skins</h2>
            <p className="panel-subtitle">Net scoring with automatic handicap stroke allocation by hole index.</p>
          </div>
        </div>

        <div className="match-players">{players.map(playerEditor)}</div>

        <div className="match-result-grid" aria-label="Nassau results">
          <div className="result-card">
            <span className="metric-label">Front Nassau</span>
            <strong>{segmentText(you.name, opponent.name, nassau.front.winner, nassau.front.margin)}</strong>
          </div>
          <div className="result-card">
            <span className="metric-label">Back Nassau</span>
            <strong>{segmentText(you.name, opponent.name, nassau.back.winner, nassau.back.margin)}</strong>
          </div>
          <div className="result-card">
            <span className="metric-label">Overall Nassau</span>
            <strong>{segmentText(you.name, opponent.name, nassau.overall.winner, nassau.overall.margin)}</strong>
          </div>
        </div>

        <div className="target-math" aria-label="Skins totals">
          <div className="target-card carry">
            <span className="metric-label">{you.name} skins</span>
            <strong>{skins.youSkins}</strong>
          </div>
          <div className="target-card remaining">
            <span className="metric-label">{opponent.name} skins</span>
            <strong>{skins.opponentSkins}</strong>
          </div>
        </div>
        {skins.carry > 0 && <p className="info-note">Current skins carry: {skins.carry}</p>}

        <div className="hr" />
        <div className="scorecard-scroll">
          <table className="match-table">
            <thead>
              <tr>
                <th>Hole</th>
                <th>Par</th>
                <th>Hcp</th>
                <th>{you.name} gross</th>
                <th>{you.name} net</th>
                <th>{opponent.name} gross</th>
                <th>{opponent.name} net</th>
                <th>Hole result</th>
              </tr>
            </thead>
            <tbody>
              {holes.map((hole) => {
                const yourGross = scores.you[hole.number] ?? null;
                const opponentGross = scores.opponent[hole.number] ?? null;
                const yourNet = yourGross === null ? null : netScore(yourGross, hole.number, youStrokes);
                const opponentNet = opponentGross === null ? null : netScore(opponentGross, hole.number, opponentStrokes);
                const outcome = yourNet === null || opponentNet === null ? '—' : yourNet < opponentNet ? you.name : opponentNet < yourNet ? opponent.name : 'Tie';
                return (
                  <tr key={hole.number}>
                    <td>{hole.number}</td>
                    <td>{hole.par}</td>
                    <td>{hole.handicapIndex}</td>
                    <td>
                      <input
                        className="match-score-input"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="12"
                        value={yourGross ?? ''}
                        aria-label={`${you.name} gross score hole ${hole.number}`}
                        onChange={(event) => onScoreChange('you', hole.number, scoreInput(event.target.value))}
                      />
                      {youStrokes[hole.number] > 0 && <span className="stroke-dot">{youStrokes[hole.number]}</span>}
                    </td>
                    <td>{yourNet ?? '—'}</td>
                    <td>
                      <input
                        className="match-score-input"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="12"
                        value={opponentGross ?? ''}
                        aria-label={`${opponent.name} gross score hole ${hole.number}`}
                        onChange={(event) => onScoreChange('opponent', hole.number, scoreInput(event.target.value))}
                      />
                      {opponentStrokes[hole.number] > 0 && <span className="stroke-dot">{opponentStrokes[hole.number]}</span>}
                    </td>
                    <td>{opponentNet ?? '—'}</td>
                    <td>{outcome}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
