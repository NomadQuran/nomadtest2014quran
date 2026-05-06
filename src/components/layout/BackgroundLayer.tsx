import React from 'react';

/**
 * Shared fixed background + overlay rendered once at app root.
 *
 * Uses `inset: 0` (anchored to all 4 viewport edges) instead of explicit
 * `height: 100lvh / 100vh`. Viewport-unit heights recompute when the mobile
 * address bar shows/hides on navigation, which made `background-size: cover`
 * rescale the image visibly between tab switches. With `inset: 0` the layer
 * tracks the visual viewport without re-measuring, so the background stays
 * perfectly stable across navigations.
 */
const BackgroundLayer: React.FC = () => (
  <>
    <div
      className="fixed inset-0 -z-10 bg-center"
      style={{
        backgroundImage: 'var(--app-background-image)',
        backgroundColor: 'hsl(var(--custom-background))',
        backgroundSize: 'var(--app-background-size, cover)',
        backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
      }}
    />
    <div
      className="fixed inset-0 -z-10"
      style={{
        backgroundColor: 'hsl(var(--custom-background) / var(--app-background-overlay, 0))',
      }}
    />
  </>
);

export default React.memo(BackgroundLayer);
