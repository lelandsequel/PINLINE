import { useMemo } from 'react';
import { BagPanel } from './components/BagPanel';
import { CourseMapperModal } from './components/CourseMapperModal';
import { GreenZoom } from './components/GreenZoom';
import { HoleMap } from './components/HoleMap';
import { HoleSelector } from './components/HoleSelector';
import { MatchTracker } from './components/MatchTracker';
import { ScorecardDrawer } from './components/ScorecardDrawer';
import { ShotLogPanel } from './components/ShotLogPanel';
import { TournamentModeToggle } from './components/TournamentModeToggle';
import { YardagePanel } from './components/YardagePanel';
import { courseHolesWithOverrides, courses, getCourseById } from './data/courses';
import { useGeolocation } from './hooks/useGeolocation';
import { recommendClub } from './lib/bag';
import { bearingDegrees, greenYardages, haversineYards, localPointToLatLon, pinLatLon, playingHoleGeometry, twoSegmentTargetMath } from './lib/geo';
import { calculatePlaysLike } from './lib/playsLike';
import { summarizeRound } from './lib/scoring';
import { usePinline } from './state/PinlineContext';
import type { AppView, Hole, LatLon } from './types/golf';

function defaultBallPosition(hole: Hole): LatLon {
  if (hole.par === 3) return hole.tee;
  const distanceFromGreen = hole.par === 5 ? 245 : 205;
  if (hole.centerline && hole.centerline.length >= 2) {
    // Walk backwards along the actual OSM hole centerline from the green
    let remaining = distanceFromGreen;
    for (let i = hole.centerline.length - 1; i > 0; i -= 1) {
      const [bx, by] = hole.centerline[i];
      const [ax, ay] = hole.centerline[i - 1];
      const segLen = Math.hypot(bx - ax, by - ay);
      if (segLen >= remaining && segLen > 0) {
        const t = remaining / segLen;
        return localPointToLatLon({ x: bx + (ax - bx) * t, y: by + (ay - by) * t }, hole);
      }
      remaining -= segLen;
    }
    return hole.tee;
  }
  const geometry = playingHoleGeometry(hole);
  return localPointToLatLon(
    {
      x: geometry.greenX - Math.sin(geometry.approachAngleRad) * distanceFromGreen,
      y: Math.max(0, geometry.greenY - Math.cos(geometry.approachAngleRad) * distanceFromGreen),
    },
    hole,
  );
}

const views: { id: AppView; label: string }[] = [
  { id: 'play', label: 'Play' },
  { id: 'green', label: 'Green' },
  { id: 'bag', label: 'Bag' },
  { id: 'score', label: 'Score' },
  { id: 'match', label: 'Match' },
];

export default function App() {
  const { state, dispatch } = usePinline();
  const geo = useGeolocation(!state.simMode || state.mapperOpen);

  const course = useMemo(() => getCourseById(state.courseId), [state.courseId]);
  const holes = useMemo(() => courseHolesWithOverrides(course, state.customHoles), [course, state.customHoles]);
  const hole = holes.find((candidate) => candidate.number === state.selectedHoleNumber) ?? holes[0];
  const pinSheet = state.pinSheets[hole.id] ?? null;
  const pin = useMemo(() => pinLatLon(hole, pinSheet), [hole, pinSheet]);
  const fallbackBall = useMemo(() => defaultBallPosition(hole), [hole]);
  const usingLiveGps = !state.simMode && geo.position !== null;
  const ball: LatLon = !state.simMode && geo.position ? geo.position : state.ballPosition ?? fallbackBall;
  const yardages = useMemo(() => greenYardages(ball, hole, pinSheet), [ball, hole, pinSheet]);
  const targetMath = state.targetPosition ? twoSegmentTargetMath(ball, state.targetPosition, pin) : null;
  const shotBearing = bearingDegrees(ball, pin);
  const teeToPinYards = Math.max(1, haversineYards(hole.tee, pin));
  const remainingElevationDeltaFt = hole.elevationChangeFt * Math.min(1, yardages.pin / teeToPinYards);
  const playsLike = useMemo(
    () =>
      calculatePlaysLike({
        rawDistanceYards: yardages.pin,
        elevationDeltaFt: remainingElevationDeltaFt,
        windSpeedMph: state.environment.windSpeedMph,
        windFromDeg: state.environment.windFromDeg,
        shotBearingDeg: shotBearing,
        temperatureF: state.environment.temperatureF,
        altitudeFt: state.environment.altitudeFt,
      }),
    [yardages.pin, remainingElevationDeltaFt, state.environment, shotBearing],
  );
  const recommendation = recommendClub(playsLike.adjustedDistanceYards, state.bag, playsLike.aimOffsetYards);
  const summary = useMemo(() => summarizeRound(state.round.holes, holes), [state.round.holes, holes]);
  const customHoleNumbers = useMemo(() => new Set(state.customHoles.map((customHole) => customHole.number)), [state.customHoles]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">P</div>
          <div className="brand-copy">
            <h1 className="brand-title">PINLINE</h1>
            <p className="brand-subtitle">Tour yardage book</p>
          </div>
        </div>
        <div className="topbar-actions">
          {customHoleNumbers.has(hole.number) && <span className="mode-chip custom">Custom</span>}
          <TournamentModeToggle enabled={state.tournamentMode} onChange={(enabled) => dispatch({ type: 'setTournamentMode', enabled })} />
        </div>
      </header>

      <section className="course-strip" aria-label="Course and hole selection">
        <div className="course-head">
          <div>
            <div className="course-switcher" role="tablist" aria-label="Select golf course">
              {courses.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  role="tab"
                  aria-selected={candidate.id === course.id}
                  className={`course-pill ${candidate.id === course.id ? 'active' : ''}`}
                  onClick={() => dispatch({ type: 'selectCourse', courseId: candidate.id })}
                >
                  {candidate.shortName ?? candidate.name}
                </button>
              ))}
            </div>
            <h2 className="course-name">{course.name}</h2>
            <p className="course-meta">
              {course.location} · Par {course.par} · {course.rating}/{course.slope}
            </p>
          </div>
          <button type="button" className="map-course-button" onClick={() => dispatch({ type: 'setMapperOpen', open: true })}>
            Map course
          </button>
        </div>
        <HoleSelector
          holes={holes}
          selectedHoleNumber={state.selectedHoleNumber}
          stats={state.round.holes}
          customHoleNumbers={customHoleNumbers}
          onSelect={(holeNumber) => dispatch({ type: 'selectHole', holeNumber })}
        />
      </section>

      <main className="main-content">
        {state.activeView === 'play' && (
          <>
            <div className="play-grid">
              <HoleMap
                courseName={course.name}
                hole={hole}
                ball={ball}
                target={state.targetPosition}
                pinSheet={pinSheet}
                accuracyYards={geo.accuracyYards}
                simMode={state.simMode}
                onBallChange={(position) => dispatch({ type: 'setBallPosition', position })}
                onTargetChange={(position) => dispatch({ type: 'setTargetPosition', position })}
              />
              <YardagePanel
                hole={hole}
                pinSheet={pinSheet}
                yardages={yardages}
                targetMath={targetMath}
                playsLike={playsLike}
                remainingElevationDeltaFt={remainingElevationDeltaFt}
                recommendation={recommendation}
                tournamentMode={state.tournamentMode}
                environment={state.environment}
                simMode={state.simMode}
                gpsAccuracyYards={geo.accuracyYards}
                gpsError={geo.error}
                gpsAvailable={geo.supported}
                usingLiveGps={usingLiveGps}
                onSimModeChange={(enabled) => dispatch({ type: 'setSimMode', enabled })}
                onEnvironmentChange={(patch) => dispatch({ type: 'setEnvironment', patch })}
              />
            </div>
            <ShotLogPanel
              hole={hole}
              stats={state.round.holes[hole.number]}
              summary={summary}
              onUpdate={(patch) => dispatch({ type: 'updateHoleStats', holeNumber: hole.number, patch })}
            />
          </>
        )}

        {state.activeView === 'green' && (
          <GreenZoom
            hole={hole}
            pinSheet={pinSheet}
            tournamentMode={state.tournamentMode}
            onSave={(pin) => dispatch({ type: 'setPinSheet', holeId: hole.id, pin })}
          />
        )}

        {state.activeView === 'bag' && (
          <BagPanel
            bag={state.bag}
            recommendation={recommendation}
            tournamentMode={state.tournamentMode}
            onUpdateClub={(club) => dispatch({ type: 'updateClub', club })}
            onResetBag={() => dispatch({ type: 'resetBag' })}
          />
        )}

        {state.activeView === 'match' && (
          <MatchTracker
            holes={holes}
            players={state.round.players}
            scores={state.round.matchScores}
            onUpdatePlayer={(player) => dispatch({ type: 'updatePlayer', player })}
            onScoreChange={(playerId, holeNumber, score) => dispatch({ type: 'setMatchScore', playerId, holeNumber, score })}
          />
        )}
      </main>

      {state.activeView === 'score' && (
        <ScorecardDrawer
          holes={holes}
          stats={state.round.holes}
          summary={summary}
          onClose={() => dispatch({ type: 'setView', view: 'play' })}
          onReset={() => dispatch({ type: 'resetRound' })}
        />
      )}

      {state.mapperOpen && (
        <CourseMapperModal
          holes={holes}
          initialHoleNumber={hole.number}
          customHoles={state.customHoles}
          livePosition={geo.position}
          onClose={() => dispatch({ type: 'setMapperOpen', open: false })}
          onSave={(customHole) => dispatch({ type: 'saveCustomHole', hole: customHole })}
          onDelete={(holeNumber) => dispatch({ type: 'deleteCustomHole', holeNumber })}
        />
      )}

      <nav className="bottom-nav" aria-label="Primary navigation">
        {views.map((view) => (
          <button
            key={view.id}
            type="button"
            className={state.activeView === view.id ? 'active' : ''}
            onClick={() => dispatch({ type: 'setView', view: view.id })}
          >
            {view.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
