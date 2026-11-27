import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { loadPersistedJson, persistJson } from '../lib/storage';
import { createInitialState, pinlineReducer } from './pinlineReducer';
import type { PinlineAction, PinlineState } from './pinlineReducer';

interface PinlineContextValue {
  state: PinlineState;
  dispatch: Dispatch<PinlineAction>;
}

const PinlineContext = createContext<PinlineContextValue | null>(null);

export function PinlineProvider({ children }: { children: ReactNode }) {
  const [initialState] = useState(() => createInitialState(loadPersistedJson<PinlineState>()));
  const [state, dispatch] = useReducer(pinlineReducer, initialState);

  useEffect(() => {
    persistJson(state);
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <PinlineContext.Provider value={value}>{children}</PinlineContext.Provider>;
}

export function usePinline(): PinlineContextValue {
  const context = useContext(PinlineContext);
  if (!context) throw new Error('usePinline must be used inside PinlineProvider');
  return context;
}
