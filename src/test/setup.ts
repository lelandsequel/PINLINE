// Shared Vitest setup hook. PINLINE interactive SVG tests need minimal jsdom geometry polyfills.
if (typeof window !== 'undefined' && 'SVGSVGElement' in window) {
  Object.defineProperty(window.SVGSVGElement.prototype, 'createSVGPoint', {
    configurable: true,
    value: () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform: () => ({ x: point.x, y: point.y }),
      };
      return point;
    },
  });

  Object.defineProperty(window.SVGSVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => ({
      inverse: () => ({}),
    }),
  });
}

export {};
