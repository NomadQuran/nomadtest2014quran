/**
 * Route chunk prefetching.
 *
 * Every top-level tab is a lazy chunk, so the first visit to a tab pays for a
 * network round-trip before anything renders (this is why the Friends tab —
 * one of the largest chunks — always felt like it "loaded late").
 *
 * We warm those chunks after the app is idle, and again on pointerdown over a
 * tab so the module is usually already in the registry by the time the route
 * changes. `import()` results are cached by the module registry, so calling
 * these repeatedly is free.
 */
const loaders: Record<string, () => Promise<unknown>> = {
  '/': () => import('@/pages/Index'),
  '/learn': () => import('@/pages/LearnPage'),
  '/friends': () => import('@/pages/FriendsPage'),
  '/progress': () => import('@/pages/ProgressPage'),
  '/settings': () => import('@/pages/SettingsPage'),
};

const started = new Set<string>();

export const prefetchRoute = (path: string) => {
  const loader = loaders[path];
  if (!loader || started.has(path)) return;
  started.add(path);
  loader().catch(() => started.delete(path));
};

/** Warm all tab chunks once the browser is idle (heaviest first). */
export const prefetchTabRoutes = () => {
  const run = () => {
    ['/friends', '/learn', '/progress', '/settings'].forEach(prefetchRoute);
  };
  const idle = (window as unknown as { requestIdleCallback?: ((cb: () => void, o?: { timeout: number }) => void) | undefined })
    .requestIdleCallback;
  if (idle) idle(run, { timeout: 3000 });
  else window.setTimeout(run, 1500);
};
