import React from 'react';

/**
 * Shared fixed background + overlay rendered once at app root.
 *
 * Uses fixed `100vw × 100lvh` (largest viewport height) anchored to top:0/left:0.
 * `inset: 0` follows the *dynamic* viewport, which shrinks/grows as the mobile
 * browser's address bar shows or hides between navigations — that caused
 * `background-size: cover` to rescale the image (visible zoom-in/zoom-out
 * during tab switches). `100lvh` is constant (always the largest viewport),
 * so the background image dimensions never change and the layer stays still.
 */
const FIXED_LAYER: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100vw',
  height: '100lvh',
  zIndex: -10,
  pointerEvents: 'none',
  // Isolate from page content so navigation repaints never invalidate this layer.
  contain: 'strict',
  // translate3d + will-change keeps this on its own compositor layer, so iOS
  // Safari never re-rasterises the photo while translucent cards scroll over it.
  transform: 'translate3d(0,0,0)',
  willChange: 'transform',
  isolation: 'isolate',
  backfaceVisibility: 'hidden',
};



const BackgroundLayer: React.FC = () => (
  <div
    className="bg-center"
    style={{
      ...FIXED_LAYER,
      // Veil is painted in the SAME layer as the image (gradient stacked on
      // top of the url()) so the dimming can never arrive a frame/paint late
      // — a separate overlay div used to flash bright before it composited.
      backgroundImage:
        'linear-gradient(hsl(var(--custom-background) / var(--app-background-overlay, 0)), hsl(var(--custom-background) / var(--app-background-overlay, 0))), var(--app-background-image)',
      backgroundColor: 'hsl(var(--custom-background))',
      backgroundSize: 'cover, var(--app-background-size, cover)',
      backgroundRepeat: 'no-repeat, var(--app-background-repeat, no-repeat)',
      backgroundPosition: 'center, center',
    }}
  />
);


export default React.memo(BackgroundLayer);
