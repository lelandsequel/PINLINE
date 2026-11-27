import { useEffect, useState } from 'react';
import type { LatLon } from '../types/golf';
import { metersToYards } from '../lib/geo';

export interface GeolocationState {
  supported: boolean;
  position: LatLon | null;
  accuracyYards: number | null;
  error: string | null;
  permission: PermissionState | 'unsupported' | 'unknown';
  lastUpdated: number | null;
}

const initialGeoState: GeolocationState = {
  supported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
  position: null,
  accuracyYards: null,
  error: null,
  permission: 'unknown',
  lastUpdated: null,
};

function errorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) return 'Location permission denied. Sim Position is ready.';
  if (error.code === error.POSITION_UNAVAILABLE) return 'GPS position unavailable. Check sky view or use Sim Position.';
  if (error.code === error.TIMEOUT) return 'GPS timed out. Sim Position remains available.';
  return 'GPS error. Sim Position remains available.';
}

export function useGeolocation(enabled = true): GeolocationState {
  const [geo, setGeo] = useState<GeolocationState>(initialGeoState);

  useEffect(() => {
    if (!enabled) return undefined;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeo((current) => ({ ...current, supported: false, permission: 'unsupported' }));
      return undefined;
    }

    let cancelled = false;
    let watchId: number | null = null;
    let permissionStatus: PermissionStatus | null = null;
    setGeo((current) => ({ ...current, supported: true, error: null }));

    if ('permissions' in navigator && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permissionStatus = status;
          setGeo((current) => ({ ...current, permission: status.state }));
          status.onchange = () => {
            setGeo((current) => ({ ...current, permission: status.state }));
          };
        })
        .catch(() => undefined);
    }

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        setGeo({
          supported: true,
          position: { lat: position.coords.latitude, lon: position.coords.longitude },
          accuracyYards: Number.isFinite(position.coords.accuracy)
            ? metersToYards(position.coords.accuracy)
            : null,
          error: null,
          permission: 'granted',
          lastUpdated: position.timestamp,
        });
      },
      (error) => {
        setGeo((current) => ({
          ...current,
          supported: true,
          error: errorMessage(error),
          permission: error.code === error.PERMISSION_DENIED ? 'denied' : current.permission,
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1_000,
        timeout: 12_000,
      },
    );

    return () => {
      cancelled = true;
      if (permissionStatus) permissionStatus.onchange = null;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [enabled]);

  return geo;
}
