## Goal

Bring iMessage/Instagram-grade motion to the app: tactile press feedback, smooth route transitions, polished sheet/dialog entrances, snappy list staggers, and gentle icon micro-interactions — all consistent, GPU-friendly, and respecting `prefers-reduced-motion`.

## Design principles (the "feel")

- **Spring-like easing**, never linear. Standard curve `cubic-bezier(0.2, 0.8, 0.2, 1)` (already used by `hover-lift`).
- **Fast in, slower out**: 150–250 ms for entrances, 120–180 ms for exits, 80–120 ms for taps.
- **Press = scale down to 0.97**, not bounce-up. iMessage/IG style.
- **Opacity + small Y/scale**, never large translate/blur (avoids jank on mobile).
- **Stagger list items** at 20–30 ms intervals, cap total at ~300 ms.
- **One motion per surface at a time** — don't animate parent + child together.
- **Honor reduced motion** globally (one media query, not per-component).

## Phase 1 — Centralize motion tokens

Add a single source of truth in `src/index.css` so future components stay consistent:

```css
:root {
  --ease-out-soft: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-out-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
  --ease-in-out-soft: cubic-bezier(0.4, 0, 0.2, 1);
  --dur-fast: 120ms;
  --dur-base: 200ms;
  --dur-slow: 320ms;
}
```

Expose as Tailwind utilities via `tailwind.config.ts` (`transitionTimingFunction`, `transitionDuration`).

## Phase 2 — Global press + hover utilities

Augment `src/index.css` with reusable classes (works on touch + mouse):

- `.press` — `transition: transform var(--dur-fast) var(--ease-out-soft); active:scale-[0.97]`. Apply to every `<button>`, `<Link>` card, nav item, list row.
- `.press-sm` — `active:scale-[0.94]` for icon buttons (bookmark, like, play).
- Keep existing `.hover-lift` for cards on desktop only.
- Add `.tap-highlight-none` mixin (already inlined in `SurahCard`; promote to utility).

Wire `.press` into:
- `BottomNav` Links (currently only color transition).
- `SurahCard` (combine with `hover-lift`).
- `AyahCard`, `LeagueCard`, `LeaderboardCard`, `DailyChallengeCard`, NomadMenu tiles, Settings rows, Friends rows.
- All `Button` variants — patch `src/components/ui/button.tsx` once with `active:scale-[0.97] transition-transform duration-100`.

## Phase 3 — Route transitions (iOS-style)

Wrap `<Routes>` in `App.tsx` with a lightweight cross-fade + 4 px slide using `AnimatePresence` (framer-motion) OR a CSS-only approach via `key={location.pathname}` and `animate-fade-in-up` on each page's root.

Recommendation: **CSS-only**, no new dependency. Add a `PageTransition` wrapper:

```tsx
<div key={pathname} className="animate-page-enter">{children}</div>
```

Where `page-enter` = opacity 0→1 + translateY(6px)→0 over 220 ms `--ease-out-soft`. Cheap, no exit animation needed (matches IG feed → profile feel).

Special-case: `/surah/:n` ↔ `/` — keep current behavior (cards fade-in stagger on Index already exists). Don't double-animate.

## Phase 4 — List staggers (Instagram feed pattern)

Reusable hook + component (no library):

- Generalize the inline pattern from `Index.tsx` into `<StaggerItem index={i} />` in `src/components/ui/StaggerItem.tsx`.
- Apply to: Surah list (already), Friends list, Leaderboard rows, NomadMenu bookmarks, Settings sections, Learn course tiles, AyahReview review queue.
- Cap delay at 300 ms total; only animate items in the initial viewport — items past index 12 render with no delay (avoids long stagger on scroll-in).

## Phase 5 — Sheets, dialogs, NomadMenu

Currently `animate-slide-in-up` (400 ms) and `animate-scale-in` (200 ms). Polish:

- Add **backdrop fade** (150 ms) separately from sheet motion.
- Bottom sheets: slide-up 280 ms `--ease-out-spring` + opacity, exit 180 ms ease-in.
- Center dialogs: scale 0.96→1 + fade, 200 ms.
- NomadMenu overlay: stagger inner tiles at 25 ms after backdrop fades in.
- `QuizModeSelectionDialog`, `StartHalaqaDialog`, `PlaybackControlSheet`, `ShareAyahDialog`, `ShareThemeDialog` — all switched to the same tokens.

## Phase 6 — Micro-interactions (iMessage polish)

- **Bookmark / heart toggle**: scale punch 1→1.25→1 (180 ms `--ease-out-spring`) + color crossfade. Replace current `transition-all duration-300`.
- **Bottom nav active icon**: subtle scale 1→1.08 + color when route changes.
- **Audio play/pause button**: icon crossfade with 150 ms scale.
- **XP / streak / level-up popups**: keep existing celebrations but unify entrance to `--ease-out-spring` and exit to fade-down (160 ms).
- **Toast**: ensure Sonner config uses 200 ms slide-in / 160 ms slide-out.
- **Tab switching** (Progress page, Leaderboard tabs): 150 ms cross-fade content via key-based remount.
- **Skeleton → content** swap: 200 ms fade instead of pop.

## Phase 7 — Scroll & gesture polish

- **Momentum scroll already enabled** (`-webkit-overflow-scrolling: touch`). Keep.
- Add `scroll-behavior: smooth` only to in-page anchor jumps (e.g. ayah deep-link), not global (would conflict with scroll restoration).
- **Pull on bottom sheet to dismiss**: out of scope unless requested — flag as optional follow-up.
- **Long-press feedback** on Ayah cards (NOMAD menu trigger): 80 ms scale to 0.98 to acknowledge touch.

## Phase 8 — Accessibility & perf guardrails

Single global block in `src/index.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Audit `will-change` usage — only on `.hover-lift` and active sheets, never blanket.

## What we explicitly do NOT add

- No fade-on-scroll (you removed it, stays removed).
- No parallax, no blur transitions, no large translate distances.
- No new animation library (framer-motion) unless a later phase needs orchestrated exit animations — can revisit.
- No animation on Quranic Arabic text (preserves readability).

## Files touched (estimate)

- **New**: `src/components/ui/StaggerItem.tsx`, `src/components/ui/PageTransition.tsx`.
- **Edit**: `src/index.css` (tokens + utilities + reduced-motion block), `tailwind.config.ts` (duration/easing tokens), `src/App.tsx` (PageTransition wrap), `src/components/ui/button.tsx` (press scale), `BottomNav`, `SurahCard`, `AyahCard`, `NomadMenu`, sheets/dialogs (~8 files), celebration components (3).
- **No DB / no backend changes.**

## Rollout order

1. Phase 1 + 2 + 8 — foundation (tokens, press utility, reduced-motion). Instantly improves every button.
2. Phase 3 — route transitions.
3. Phase 4 — list staggers via shared component.
4. Phase 5 — sheets/dialogs pass.
5. Phase 6 — micro-interactions polish.
6. Phase 7 — scroll niceties.

Ready to implement on approval.