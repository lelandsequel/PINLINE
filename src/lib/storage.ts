export const PINLINE_STORAGE_KEY = 'pinline:v1';

export function loadPersistedJson<T>(key: string = PINLINE_STORAGE_KEY): Partial<T> | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; state?: Partial<T> };
    if (parsed.version !== 1 || !parsed.state || typeof parsed.state !== 'object') return null;
    return parsed.state;
  } catch {
    return null;
  }
}

export function persistJson<T>(state: T, key: string = PINLINE_STORAGE_KEY): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ version: 1, state }));
  } catch {
    // Storage can fail in private browsing or when full; the app remains usable in memory.
  }
}
