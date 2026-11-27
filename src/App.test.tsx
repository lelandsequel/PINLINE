import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { PinlineProvider } from './state/PinlineContext';
import { createInitialState, pinlineReducer } from './state/pinlineReducer';
import type { PinlineState } from './state/pinlineReducer';
import { loadPersistedJson, persistJson, PINLINE_STORAGE_KEY } from './lib/storage';
import { createCustomHole } from './lib/customCourse';

function renderApp() {
  return render(
    <PinlineProvider>
      <App />
    </PinlineProvider>,
  );
}

describe('PINLINE application', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the tour yardage board with raw and adjusted yardage features', () => {
    renderApp();
    expect(screen.getByRole('heading', { name: 'PINLINE' })).toBeTruthy();
    expect(screen.getByText('Front')).toBeTruthy();
    expect(screen.getByText('Center')).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
    expect(screen.getByTestId('playslike-panel')).toBeTruthy();
    expect(screen.getByTestId('club-advice')).toBeTruthy();
  });

  it('draws the 50-yard scale bar as 50 hole-map units', () => {
    renderApp();
    expect(screen.getByTestId('scale-bar-line').getAttribute('x2')).toBe('50');
  });

  it('USGA tournament mode hides plays-like, wind, elevation advice, and club recommendations', () => {
    renderApp();
    fireEvent.click(screen.getByRole('switch', { name: /usga tournament mode/i }));
    expect(screen.getByTestId('tournament-banner')).toBeTruthy();
    expect(screen.queryByTestId('playslike-panel')).not.toBeTruthy();
    expect(screen.queryByTestId('club-advice')).not.toBeTruthy();
    expect(screen.queryByText('Wind mph')).not.toBeTruthy();
    expect(screen.queryByText(/Elevation/)).not.toBeTruthy();
  });

  it('drops a target reticle interactively and shows carry plus remaining yardage', () => {
    renderApp();
    expect(screen.queryByText('Carry to target')).not.toBeTruthy();
    const map = screen.getByRole('img', { name: /yardage book map/i });
    fireEvent.pointerDown(map, { clientX: 82, clientY: 300 });
    expect(screen.getByText('Carry to target')).toBeTruthy();
    expect(screen.getByText('Remaining to pin')).toBeTruthy();
  });

  it('switches from live GPS to sim mode when the ball is dragged', () => {
    persistJson({ ...createInitialState(null), simMode: false });
    renderApp();
    expect(screen.queryByText('Sim Position')).not.toBeTruthy();

    const map = screen.getByRole('img', { name: /yardage book map/i });
    const ballMarker = screen.getByTestId('ball-marker');
    fireEvent.pointerDown(ballMarker, { clientX: 82, clientY: 280, pointerId: 7 });
    fireEvent.pointerMove(map, { clientX: 82, clientY: 320, pointerId: 7 });

    expect(screen.getByText('Sim Position')).toBeTruthy();
  });

  it('allows clearing and editing bag carry and signed miss-bias numbers', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Bag' }));

    const row = screen.getByTestId('club-8i');
    const carryInput = within(row).getByLabelText('Carry') as HTMLInputElement;
    fireEvent.focus(carryInput);
    fireEvent.change(carryInput, { target: { value: '' } });
    expect(carryInput.value).toBe('');
    fireEvent.change(carryInput, { target: { value: '1' } });
    expect(carryInput.value).toBe('1');
    fireEvent.change(carryInput, { target: { value: '15' } });
    expect(carryInput.value).toBe('15');
    fireEvent.change(carryInput, { target: { value: '158' } });
    fireEvent.blur(carryInput);
    expect(carryInput.value).toBe('158');

    const missInput = within(row).getByLabelText('Miss bias') as HTMLInputElement;
    fireEvent.focus(missInput);
    fireEvent.change(missInput, { target: { value: '-' } });
    expect(missInput.value).toBe('-');
    fireEvent.change(missInput, { target: { value: '-6' } });
    fireEvent.blur(missInput);
    expect(missInput.value).toBe('-6');
  });

  it('starts geolocation when the course mapper opens and allows signed elevation editing', () => {
    const originalGeolocation = Object.getOwnPropertyDescriptor(window.navigator, 'geolocation');
    const watchPosition = vi.fn(() => 123);
    const clearWatch = vi.fn();
    Object.defineProperty(window.navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition,
        clearWatch,
        getCurrentPosition: vi.fn(),
      },
    });

    const view = renderApp();
    try {
      expect(watchPosition).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Map course' }));
      expect(watchPosition).toHaveBeenCalledTimes(1);

      const elevationInput = screen.getByLabelText('Elevation ft') as HTMLInputElement;
      fireEvent.focus(elevationInput);
      fireEvent.change(elevationInput, { target: { value: '' } });
      expect(elevationInput.value).toBe('');
      fireEvent.change(elevationInput, { target: { value: '-' } });
      expect(elevationInput.value).toBe('-');
      fireEvent.change(elevationInput, { target: { value: '-25' } });
      fireEvent.blur(elevationInput);
      expect(elevationInput.value).toBe('-25');
    } finally {
      view.unmount();
      if (originalGeolocation) {
        Object.defineProperty(window.navigator, 'geolocation', originalGeolocation);
      } else {
        delete (window.navigator as unknown as { geolocation?: Geolocation }).geolocation;
      }
    }
  });

  it('saves a green pin-sheet note and displays it on the play yardage panel', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Green' }));
    fireEvent.change(screen.getByLabelText(/tour caddie note/i), {
      target: { value: 'Dead long — miss short left' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save pin sheet' }));

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByTestId('pin-sheet-note').textContent).toContain('Dead long — miss short left');
  });

  it('tracks sand saves interactively and includes them in the scorecard statistics', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: /sand save saved/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Score' }));

    const sandCard = screen.getByText('Sand Save').closest('.metric-card');
    expect(sandCard?.textContent).toContain('100%');
    expect(sandCard?.textContent).toContain('1/1');
  });

  it('persists and hydrates bag edits, pin sheets, notes, round state, and custom holes', () => {
    let state = createInitialState(null);
    state = pinlineReducer(state, {
      type: 'updateClub',
      club: { ...state.bag.find((club) => club.id === '8i')!, carryYards: 158 },
    });
    state = pinlineReducer(state, {
      type: 'setPinSheet',
      holeId: 'hole-1',
      pin: {
        xFromCenterYards: 2,
        yFromCenterYards: -4,
        note: 'Dead long — miss short left',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });
    state = pinlineReducer(state, { type: 'updateHoleStats', holeNumber: 1, patch: { score: 3, gir: true, putts: 1 } });
    const customHole = createCustomHole({
      number: 1,
      par: 4,
      handicapIndex: 7,
      tee: { lat: 36.2, lon: -115.2 },
      greenCenter: { lat: 36.2035, lon: -115.2 },
      greenWidthYards: 30,
      greenDepthYards: 32,
      elevationChangeFt: 10,
      name: 'Mapped Test Hole',
    });
    state = pinlineReducer(state, { type: 'saveCustomHole', hole: customHole });
    persistJson(state);

    const hydrated = createInitialState(loadPersistedJson<PinlineState>());
    expect(hydrated.bag.find((club) => club.id === '8i')?.carryYards).toBe(158);
    expect(hydrated.pinSheets['hole-1'].note).toBe('Dead long — miss short left');
    expect(hydrated.round.holes[1].score).toBe(3);
    expect(hydrated.round.matchScores.you[1]).toBe(3);
    expect(hydrated.customHoles[0].name).toBe('Mapped Test Hole');
    expect(window.localStorage.getItem(PINLINE_STORAGE_KEY)).toBeTruthy();
  });

  it('defaults to Las Vegas Paiute Wolf, renders LiDAR green overlays, and hides slopes in USGA mode', () => {
    renderApp();
    expect(screen.getByText('Las Vegas Paiute — Wolf')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Green' }));
    expect(screen.getByTestId('lidar-overlay')).toBeTruthy();
    expect(screen.getByTestId('lidar-metrics')).toBeTruthy();

    fireEvent.click(screen.getByRole('switch', { name: /usga tournament mode/i }));
    expect(screen.queryByTestId('lidar-overlay')).not.toBeTruthy();
    expect(screen.getByTestId('usga-green-notice')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Red Rock' }));
    expect(screen.getByText('Red Rock Championship')).toBeTruthy();
  });
});
