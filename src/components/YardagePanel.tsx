import type { ClubRecommendation } from '../lib/bag';
import { formatYards } from '../lib/geo';
import { signedYards, windLabel } from '../lib/playsLike';
import type { PlaysLikeResult } from '../lib/playsLike';
import type { Environment, Hole, PinSheet, TargetMath, Yardages } from '../types/golf';
import { NumericInput } from './NumericInput';

interface YardagePanelProps {
  hole: Hole;
  pinSheet: PinSheet | null;
  yardages: Yardages;
  targetMath: TargetMath | null;
  playsLike: PlaysLikeResult;
  remainingElevationDeltaFt: number;
  recommendation: ClubRecommendation | null;
  tournamentMode: boolean;
  environment: Environment;
  simMode: boolean;
  gpsAccuracyYards: number | null;
  gpsError: string | null;
  gpsAvailable: boolean;
  usingLiveGps: boolean;
  onSimModeChange: (enabled: boolean) => void;
  onEnvironmentChange: (patch: Partial<Environment>) => void;
}

export function YardagePanel({
  hole,
  pinSheet,
  yardages,
  targetMath,
  playsLike,
  remainingElevationDeltaFt,
  recommendation,
  tournamentMode,
  environment,
  simMode,
  gpsAccuracyYards,
  gpsError,
  gpsAvailable,
  usingLiveGps,
  onSimModeChange,
  onEnvironmentChange,
}: YardagePanelProps) {
  const gpsLabel = usingLiveGps
    ? `Live GPS ±${gpsAccuracyYards === null ? '--' : Math.max(1, Math.round(gpsAccuracyYards))}y`
    : simMode
      ? 'Sim Position'
      : gpsError || 'GPS standby';

  return (
    <aside className="panel yardage-panel" aria-label="Yardages and caddie advice">
      <div className="panel-inner">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">Exact yardage</p>
            <h2 className="panel-title">Caddie Board</h2>
          </div>
          <span className={`status-chip${usingLiveGps ? ' good' : gpsError ? ' warn' : ''}`}>{gpsLabel}</span>
        </div>

        <div className="yardage-hero">
          <div className="pin-yardage-card">
            <span className="pin-yardage-label">Pin</span>
            <span className="pin-yardage-value">{formatYards(yardages.pin)}</span>
            <span className="pin-yardage-unit">yards</span>
          </div>

          <div className="fcb-grid" aria-label="Front center back green yardages">
            <div className="fcb-cell">
              <span className="metric-label">Front</span>
              <span className="fcb-value">{formatYards(yardages.front)}</span>
            </div>
            <div className="fcb-cell">
              <span className="metric-label">Center</span>
              <span className="fcb-value">{formatYards(yardages.center)}</span>
            </div>
            <div className="fcb-cell">
              <span className="metric-label">Back</span>
              <span className="fcb-value">{formatYards(yardages.back)}</span>
            </div>
          </div>

          {targetMath ? (
            <div className="target-math" aria-label="Target carry and remaining yardage">
              <div className="target-card carry">
                <span className="metric-label">Carry to target</span>
                <strong>{formatYards(targetMath.carry)}</strong>
              </div>
              <div className="target-card remaining">
                <span className="metric-label">Remaining to pin</span>
                <strong>{formatYards(targetMath.remaining)}</strong>
              </div>
            </div>
          ) : (
            <p className="empty-note">Tap any bunker lip, water carry, layup window, or fairway position for two-segment tour caddie math.</p>
          )}
        </div>

        <div className="gps-row">
          <span className="gps-pill">{gpsAvailable ? 'HTML5 geolocation ready' : 'Geolocation unavailable'}</span>
          <div className="segmented" aria-label="Position source">
            <button type="button" className={simMode ? 'active' : ''} onClick={() => onSimModeChange(true)}>
              Sim
            </button>
            <button type="button" className={!simMode ? 'active' : ''} onClick={() => onSimModeChange(false)}>
              Live GPS
            </button>
          </div>
        </div>
        {gpsError && <p className="small-text">{gpsError}</p>}

        {tournamentMode ? (
          <div className="tournament-banner" data-testid="tournament-banner">
            USGA tournament mode · raw GPS yardage only · advice hidden
          </div>
        ) : (
          <>
            <div className="playslike-box" data-testid="playslike-panel">
              <div className="playslike-top">
                <div>
                  <span className="metric-label">Plays like</span>
                  <div className="playslike-number">{formatYards(playsLike.adjustedDistanceYards)}</div>
                </div>
                <div>
                  <span className="metric-label">Adjustment</span>
                  <div className="playslike-number" style={{ fontSize: '2rem' }}>
                    {signedYards(playsLike.adjustedDistanceYards - playsLike.rawDistanceYards)}
                  </div>
                </div>
              </div>
              <div className="adjustment-grid">
                <div className="adjustment-item">
                  <span>Elevation {remainingElevationDeltaFt >= 0 ? '+' : ''}{remainingElevationDeltaFt.toFixed(0)} ft</span>
                  <strong>{signedYards(playsLike.elevationAdjustmentYards)}y</strong>
                </div>
                <div className="adjustment-item">
                  <span>Wind</span>
                  <strong>{signedYards(playsLike.windAdjustmentYards)}y</strong>
                </div>
                <div className="adjustment-item">
                  <span>Density</span>
                  <strong>{signedYards(playsLike.densityAdjustmentYards)}y</strong>
                </div>
              </div>
              <p className="small-text" style={{ marginBottom: 0 }}>
                {windLabel(playsLike)} · crosswind aim {signedYards(playsLike.aimOffsetYards)}y
              </p>
            </div>

            <div className="env-grid" aria-label="Weather and altitude inputs">
              <label className="field">
                <span>Wind mph</span>
                <NumericInput
                  inputMode="decimal"
                  min={0}
                  max={60}
                  value={environment.windSpeedMph}
                  onValueChange={(windSpeedMph) => onEnvironmentChange({ windSpeedMph })}
                />
              </label>
              <label className="field">
                <span>Wind from deg</span>
                <NumericInput
                  inputMode="numeric"
                  min={0}
                  value={environment.windFromDeg}
                  onValueChange={(windFromDeg) => onEnvironmentChange({ windFromDeg: ((windFromDeg % 360) + 360) % 360 })}
                />
              </label>
              <label className="field">
                <span>Temp F</span>
                <NumericInput
                  inputMode="decimal"
                  value={environment.temperatureF}
                  onValueChange={(temperatureF) => onEnvironmentChange({ temperatureF })}
                />
              </label>
              <label className="field">
                <span>Altitude ft</span>
                <NumericInput
                  inputMode="numeric"
                  value={environment.altitudeFt}
                  onValueChange={(altitudeFt) => onEnvironmentChange({ altitudeFt })}
                />
              </label>
            </div>

            {recommendation && (
              <div className="club-advice" data-testid="club-advice">
                <strong>{recommendation.aimInstruction}</strong>
                <span>
                  Backup {recommendation.backup.name} {recommendation.backup.carryYards}y · stock delta {signedYards(recommendation.distanceDeltaYards)}y
                </span>
              </div>
            )}
          </>
        )}

        {pinSheet?.note.trim() && (
          <div className="info-note" data-testid="pin-sheet-note">
            <strong>Pin sheet note:</strong> {pinSheet.note}
          </div>
        )}

        <div className="info-note">
          <strong>Caddie note:</strong> {hole.caddieNote}
        </div>
      </div>
    </aside>
  );
}
