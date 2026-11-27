import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGeolocation } from './useGeolocation';

function Harness({ enabled }: { enabled: boolean }) {
  useGeolocation(enabled);
  return null;
}

function installNavigatorMocks(permissionStatus: PermissionStatus) {
  const originalGeolocation = Object.getOwnPropertyDescriptor(window.navigator, 'geolocation');
  const originalPermissions = Object.getOwnPropertyDescriptor(window.navigator, 'permissions');
  const clearWatch = vi.fn();
  Object.defineProperty(window.navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: vi.fn(() => 99),
      clearWatch,
      getCurrentPosition: vi.fn(),
    },
  });
  Object.defineProperty(window.navigator, 'permissions', {
    configurable: true,
    value: {
      query: vi.fn(() => Promise.resolve(permissionStatus)),
    },
  });

  return {
    clearWatch,
    restore: () => {
      if (originalGeolocation) {
        Object.defineProperty(window.navigator, 'geolocation', originalGeolocation);
      } else {
        delete (window.navigator as unknown as { geolocation?: Geolocation }).geolocation;
      }
      if (originalPermissions) {
        Object.defineProperty(window.navigator, 'permissions', originalPermissions);
      } else {
        delete (window.navigator as unknown as { permissions?: Permissions }).permissions;
      }
    },
  };
}

function permissionStatusFixture(): PermissionStatus {
  return {
    state: 'prompt',
    onchange: null,
  } as unknown as PermissionStatus;
}

describe('useGeolocation permission listener lifecycle', () => {
  let restoreNavigator: (() => void) | null = null;

  afterEach(() => {
    restoreNavigator?.();
    restoreNavigator = null;
  });

  it('clears permissionStatus.onchange when the hook unmounts', async () => {
    const permissionStatus = permissionStatusFixture();
    const mocks = installNavigatorMocks(permissionStatus);
    restoreNavigator = mocks.restore;

    const view = render(<Harness enabled />);
    await waitFor(() => expect(typeof permissionStatus.onchange).toBe('function'));

    view.unmount();
    expect(permissionStatus.onchange).toBeNull();
    expect(mocks.clearWatch).toHaveBeenCalledWith(99);
  });

  it('clears permissionStatus.onchange when geolocation is toggled off', async () => {
    const permissionStatus = permissionStatusFixture();
    const mocks = installNavigatorMocks(permissionStatus);
    restoreNavigator = mocks.restore;

    const view = render(<Harness enabled />);
    await waitFor(() => expect(typeof permissionStatus.onchange).toBe('function'));

    view.rerender(<Harness enabled={false} />);
    expect(permissionStatus.onchange).toBeNull();
    expect(mocks.clearWatch).toHaveBeenCalledWith(99);
    view.unmount();
  });
});
