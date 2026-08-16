# Smooth tab transitions: subtle crossfade only

Replace the current slide/hold transition system with a single short opacity fade so tab switching feels instant and never flashes.

## What changes for you

- Switching tabs fades the new page in over ~120ms — no sliding, no direction, no blank frame.
- The "hold" frames (page held invisible for two frames before animating) are removed, which is what made switches feel like a pop-out/pop-in.
- Heavy pages (Quran/Surah, Learn) get the same fade as every other tab, so the behavior is consistent instead of special-cased.
- Swipe navigation and bottom-nav taps keep working exactly as they do now; only the visual transition changes.

## Technical details

`src/components/PageTransition.tsx`
- Drop the `hold` / `run` / `done` phase machine, the `requestAnimationFrame` chain, the 600ms fallback timer and the `heavy` route special case.
- Keep the component as a thin wrapper: on `location.pathname` change, apply a single `page-fade` class keyed to the path, remove it on `animationend`.
- Ignore `location.state.swipeDir` for styling (directional slides are gone); leave the state itself in place so nav code needs no change.

`src/index.css`
- Remove `.page-anim`, `.page-anim::before` (the background repaint), `.page-anim-hold`, `.page-anim-forward`, `.page-anim-back`, `.page-anim-fade`, and the `page-slide-forward` / `page-slide-back` / `page-fade-up` keyframes.
- Add one rule: `.page-fade { animation: page-fade 120ms linear both; }` with `@keyframes page-fade { from { opacity: 0 } to { opacity: 1 } }`, plus `animation: none` under `prefers-reduced-motion`.
- No `transform`, no `will-change: transform`, no `min-height`, so the wrapper does not create a transform/backdrop root — frosted cards blur against the real global background from the first frame and the background repaint hack is no longer needed.

Not touched: `BackgroundLayer`, `BackdropWarmer`, `BottomNav`, `useTabSwipeNavigation`, route prefetching.
