# PINLINE — Tour-Grade Skilled Golfer GPS & Yardage Book

PINLINE is a mobile-first React + TypeScript + Vite PWA interface for skilled golfers who think in exact carry numbers, edge paces, dispersion, and tournament-legal yardages.

## What is included

- **Live HTML5 GPS with Sim Position fallback**
  - High-accuracy `navigator.geolocation` watch position
  - Accuracy displayed in yards
  - Graceful permission-denied and unavailable-position states
  - Sim Position mode lets the ball be tapped or dragged anywhere on the hole immediately

- **Interactive vector yardage book**
  - SVG hole map with fairway shaping, doglegs, bunkers, water, desert, trees, tee, green, flag, ball, and accuracy ring
  - Tap-to-target reticle
  - Two-segment tour caddie math: carry to target plus remaining distance to pin
  - Exact haversine Front / Center / Back / Pin yardages

- **Green zoom and pin sheet**
  - Tap today's pin position on a scaled green
  - Paces from front, back, left, and right edges
  - Per-hole tour caddie notes persisted locally

- **Plays-like physics engine**
  - Elevation delta in feet
  - Headwind, tailwind, crosswind vector decomposition
  - Crosswind aim offset in yards
  - Temperature and altitude air-density carry factor
  - Transparent pure-TypeScript constants in `src/lib/playsLike.ts`

- **USGA Tournament Mode**
  - One-tap prominent switch
  - Hides plays-like numbers, wind/elevation/density advice, and club recommendations
  - Leaves plain raw GPS yardage visible

- **My Bag and dispersion matrix**
  - Scratch-golfer stock bag from Driver through 60-degree wedge
  - Editable carry, draw/straight/fade shape, and signed miss bias
  - Primary and backup club recommendations with explicit aim instruction when not in USGA mode

- **Red Rock Championship**
  - Complete fictional championship Las Vegas desert par-72 course
  - 18 distinct holes with realistic yardages, pars, handicap indexes, bearings, elevation, green size, doglegs, bunkers, water, desert, trees, and caddie notes

- **Map My Course**
  - Use live GPS or manual coordinates for tee and green center
  - Configure par, handicap index, elevation, green width/depth, and hole name
  - Custom holes override stock holes and persist in `localStorage`

- **Shot log, scorecard, Nassau, and Skins**
  - Fast hole stats: score, fairway, GIR, putts, up-and-down, sand save, penalties
  - Scorecard drawer with front/back/total and FIR/GIR/putts/scrambling/sand-save statistics
  - Two-player Nassau and Skins tracker
  - Automatic handicap stroke allocation, including scratch versus high-handicap matches

- **Offline-friendly local state**
  - Versioned `localStorage` persistence for round, bag, pins, notes, environment, position mode, and custom holes
  - PWA manifest and maskable SVG icons

## Commands

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Engineering layout

```text
src/lib/geo.ts        Haversine, bearings, projections, F/C/B/pin, target math
src/lib/playsLike.ts  Elevation, wind, temperature, altitude adjustments
src/lib/bag.ts        Dispersion-aware club recommendation
src/lib/scoring.ts    Round statistics, handicap strokes, Nassau, Skins
src/lib/storage.ts    Versioned localStorage persistence
src/data/             Championship course and scratch bag data
src/state/            Reducer, hydration, React context
src/components/       Mobile-first tour yardage book UI
```

## Verification

The Vitest suite covers known-coordinate haversine and bearing fixtures, destination round trips, local projection inversion, exact green yardages, pin-sheet paces, two-segment target math, plays-like physics, club recommendations, round statistics, sand-save tracking, exact handicap allocation, Nassau, Skins, tournament-mode advice suppression, persistence hydration, and interactive UI behavior for map targeting, simulated ball placement, numeric editing, mapper GPS activation, pin notes, and scorecard statistics.

Run:

```bash
npm test
npm run build
```

Both are expected to pass cleanly.
