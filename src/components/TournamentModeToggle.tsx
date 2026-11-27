interface TournamentModeToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function TournamentModeToggle({ enabled, onChange }: TournamentModeToggleProps) {
  return (
    <button
      type="button"
      className={`tournament-toggle${enabled ? ' active' : ''}`}
      role="switch"
      aria-checked={enabled}
      aria-label="USGA tournament mode"
      onClick={() => onChange(!enabled)}
    >
      <span className="toggle-label">USGA Mode</span>
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
    </button>
  );
}
