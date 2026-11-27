import type { ClubRecommendation } from '../lib/bag';
import { dispersionWindow } from '../lib/bag';
import type { Club, ShotShape } from '../types/golf';
import { NumericInput } from './NumericInput';

interface BagPanelProps {
  bag: Club[];
  recommendation: ClubRecommendation | null;
  tournamentMode: boolean;
  onUpdateClub: (club: Club) => void;
  onResetBag: () => void;
}

export function BagPanel({ bag, recommendation, tournamentMode, onUpdateClub, onResetBag }: BagPanelProps) {
  return (
    <section className="panel" aria-label="My bag and dispersion matrix">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">My bag</p>
            <h2 className="panel-title">Dispersion Matrix</h2>
            <p className="panel-subtitle">Edit stock carries, shot shape, and signed lateral miss. Positive miss bias is right.</p>
          </div>
          <button type="button" className="ghost-button" onClick={onResetBag}>
            Reset bag
          </button>
        </div>

        {tournamentMode ? (
          <div className="tournament-banner">USGA mode is on · club recommendations hidden</div>
        ) : recommendation ? (
          <div className="club-advice">
            <strong>{recommendation.aimInstruction}</strong>
            <span>
              Primary {recommendation.primary.carryYards}y · backup {recommendation.backup.name} {recommendation.backup.carryYards}y
            </span>
          </div>
        ) : null}

        <div className="hr" />
        <div className="bag-list">
          {bag.map((club) => (
            <div
              className={`club-row${!tournamentMode && recommendation?.primary.id === club.id ? ' recommended' : ''}`}
              key={club.id}
              data-testid={`club-${club.id}`}
            >
              <div className="club-name">
                {club.name}
                <div className="small-text">{dispersionWindow(club)}</div>
              </div>
              <label className="field">
                <span>Carry</span>
                <NumericInput
                  inputMode="numeric"
                  min={20}
                  max={340}
                  value={club.carryYards}
                  onValueChange={(carryYards) => onUpdateClub({ ...club, carryYards })}
                />
              </label>
              <label className="field">
                <span>Shape</span>
                <select
                  value={club.shape}
                  onChange={(event) => onUpdateClub({ ...club, shape: event.target.value as ShotShape })}
                >
                  <option value="draw">Draw</option>
                  <option value="straight">Straight</option>
                  <option value="fade">Fade</option>
                </select>
              </label>
              <label className="field">
                <span>Miss bias</span>
                <NumericInput
                  inputMode="numeric"
                  min={-20}
                  max={20}
                  value={club.missBiasYards}
                  onValueChange={(missBiasYards) => onUpdateClub({ ...club, missBiasYards })}
                />
              </label>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
