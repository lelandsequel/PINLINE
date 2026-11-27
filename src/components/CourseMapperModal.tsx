import { useEffect, useState } from 'react';
import { createCustomHole, validateCustomHoleInput } from '../lib/customCourse';
import type { Hole, LatLon } from '../types/golf';
import { NumericInput } from './NumericInput';

interface CourseMapperModalProps {
  holes: Hole[];
  initialHoleNumber: number;
  customHoles: Hole[];
  livePosition: LatLon | null;
  onClose: () => void;
  onSave: (hole: Hole) => void;
  onDelete: (holeNumber: number) => void;
}

function fixedCoordinate(value: number): string {
  return value.toFixed(6);
}

export function CourseMapperModal({
  holes,
  initialHoleNumber,
  customHoles,
  livePosition,
  onClose,
  onSave,
  onDelete,
}: CourseMapperModalProps) {
  const [holeNumber, setHoleNumber] = useState(initialHoleNumber);
  const [par, setPar] = useState<3 | 4 | 5>(4);
  const [handicapIndex, setHandicapIndex] = useState(9);
  const [teeLat, setTeeLat] = useState('');
  const [teeLon, setTeeLon] = useState('');
  const [greenLat, setGreenLat] = useState('');
  const [greenLon, setGreenLon] = useState('');
  const [greenWidth, setGreenWidth] = useState(30);
  const [greenDepth, setGreenDepth] = useState(32);
  const [elevation, setElevation] = useState(0);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const existing = customHoles.find((hole) => hole.number === holeNumber);
    const source = existing ?? holes.find((hole) => hole.number === holeNumber) ?? holes[0];
    if (!source) return;
    setPar(source.par);
    setHandicapIndex(source.handicapIndex);
    setTeeLat(fixedCoordinate(source.tee.lat));
    setTeeLon(fixedCoordinate(source.tee.lon));
    setGreenLat(fixedCoordinate(source.green.center.lat));
    setGreenLon(fixedCoordinate(source.green.center.lon));
    setGreenWidth(source.green.widthYards);
    setGreenDepth(source.green.depthYards);
    setElevation(source.elevationChangeFt);
    setName(existing?.name ?? '');
    setError(null);
  }, [holeNumber, customHoles, holes]);

  const useLivePosition = (target: 'tee' | 'green') => {
    if (!livePosition) {
      setError('No live GPS position is available yet. Wait for a fix or enter coordinates manually.');
      return;
    }
    if (target === 'tee') {
      setTeeLat(fixedCoordinate(livePosition.lat));
      setTeeLon(fixedCoordinate(livePosition.lon));
    } else {
      setGreenLat(fixedCoordinate(livePosition.lat));
      setGreenLon(fixedCoordinate(livePosition.lon));
    }
    setError(null);
  };

  const input = {
    number: holeNumber,
    par,
    handicapIndex,
    tee: { lat: Number(teeLat), lon: Number(teeLon) },
    greenCenter: { lat: Number(greenLat), lon: Number(greenLon) },
    greenWidthYards: greenWidth,
    greenDepthYards: greenDepth,
    elevationChangeFt: elevation,
    name,
  };
  const hasBlankCoordinate = [teeLat, teeLon, greenLat, greenLon].some((value) => value.trim() === '');
  const validationError = hasBlankCoordinate ? 'Enter both tee and green coordinates.' : validateCustomHoleInput(input);
  const existingCustom = customHoles.some((hole) => hole.number === holeNumber);

  const save = () => {
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      onSave(createCustomHole(input));
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save custom hole.');
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-label="Map my course" onClick={(event) => event.stopPropagation()}>
        <div className="modal-inner">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Course walk</p>
              <h2 className="panel-title">Map My Course</h2>
              <p className="panel-subtitle">Drop live GPS points at the tee and green center, or enter exact coordinates manually.</p>
            </div>
            <button type="button" className="ghost-button" onClick={onClose}>
              Close
            </button>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Hole</span>
              <select value={holeNumber} onChange={(event) => setHoleNumber(Number(event.target.value))}>
                {holes.map((hole) => (
                  <option key={hole.number} value={hole.number}>Hole {hole.number}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Par</span>
              <select value={par} onChange={(event) => setPar(Number(event.target.value) as 3 | 4 | 5)}>
                <option value={3}>Par 3</option>
                <option value={4}>Par 4</option>
                <option value={5}>Par 5</option>
              </select>
            </label>
            <label className="field wide">
              <span>Hole name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder={`Custom Hole ${holeNumber}`} />
            </label>
            <label className="field">
              <span>Handicap index</span>
              <NumericInput inputMode="numeric" min={1} max={18} value={handicapIndex} onValueChange={setHandicapIndex} />
            </label>
            <label className="field">
              <span>Elevation ft</span>
              <NumericInput inputMode="numeric" min={-500} max={500} value={elevation} onValueChange={setElevation} />
            </label>

            <label className="field">
              <span>Tee latitude</span>
              <input inputMode="decimal" value={teeLat} onChange={(event) => setTeeLat(event.target.value)} />
            </label>
            <label className="field">
              <span>Tee longitude</span>
              <input inputMode="decimal" value={teeLon} onChange={(event) => setTeeLon(event.target.value)} />
            </label>
            <div className="wide control-row" style={{ marginTop: 0 }}>
              <button type="button" className="ghost-button" onClick={() => useLivePosition('tee')}>Use live GPS for tee</button>
            </div>

            <label className="field">
              <span>Green latitude</span>
              <input inputMode="decimal" value={greenLat} onChange={(event) => setGreenLat(event.target.value)} />
            </label>
            <label className="field">
              <span>Green longitude</span>
              <input inputMode="decimal" value={greenLon} onChange={(event) => setGreenLon(event.target.value)} />
            </label>
            <div className="wide control-row" style={{ marginTop: 0 }}>
              <button type="button" className="ghost-button" onClick={() => useLivePosition('green')}>Use live GPS for green</button>
            </div>

            <label className="field">
              <span>Green width yds</span>
              <NumericInput inputMode="numeric" min={12} max={60} value={greenWidth} onValueChange={setGreenWidth} />
            </label>
            <label className="field">
              <span>Green depth yds</span>
              <NumericInput inputMode="numeric" min={12} max={60} value={greenDepth} onValueChange={setGreenDepth} />
            </label>
          </div>

          {(error || validationError) && <div className="form-error">{error ?? validationError}</div>}

          <div className="control-row">
            <button type="button" className="gold-button" onClick={save} disabled={Boolean(validationError)}>
              Save custom hole
            </button>
            {existingCustom && (
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  if (window.confirm(`Remove the custom mapping for hole ${holeNumber} and restore Red Rock geometry?`)) {
                    onDelete(holeNumber);
                    onClose();
                  }
                }}
              >
                Remove override
              </button>
            )}
          </div>
          <p className="small-text">
            Custom holes override the stock hole locally in this browser. Hazard geometry should be verified on site; tee, green, par, elevation, and green size are fully mapped.
          </p>
        </div>
      </section>
    </div>
  );
}
