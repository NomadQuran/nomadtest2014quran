/**
 * Keeps the compositor's backdrop-filter pipeline warm.
 *
 * Browsers tear down the blur shader/texture when no element with
 * `backdrop-filter` is painting. On a tab switch the newly mounted page's
 * frosted cards then need a frame (or several) before the blur is applied,
 * which shows up as cards looking flat-translucent for a moment.
 *
 * This element is mounted once, above the Router, and never unmounts, so a
 * blurred layer is always alive and the pipeline never gets torn down.
 */
const BackdropWarmer = () => (
  <div
    aria-hidden
    style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '2px',
      height: '2px',
      pointerEvents: 'none',
      opacity: 0.001,
      zIndex: 0,
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      transform: 'translateZ(0)',
      contain: 'strict',
    }}
  />
);

export default BackdropWarmer;
