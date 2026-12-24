import { lazy, type ComponentType } from "react";

/**
 * Lazy page loader that recovers from a stale chunk after an update: one forced
 * reload through the startup watchdog, then the error boundary's Reload button.
 * Pages load in the browser only, so their module-scope storage reads never run
 * on the server.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const lazyWithReload = <T extends ComponentType<any>>(loader: () => Promise<{ default: T }>) =>
  lazy(async () => {
    try {
      const mod = await loader();
      sessionStorage.removeItem("nomad-lazy-import-reload");
      return mod;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isChunkError =
        /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(message);
      if (
        typeof window !== "undefined" &&
        isChunkError &&
        sessionStorage.getItem("nomad-lazy-import-reload") !== "1"
      ) {
        sessionStorage.setItem("nomad-lazy-import-reload", "1");
        const w = window as unknown as { __nqRecover?: ((force: boolean) => void) | undefined };
        if (w.__nqRecover) w.__nqRecover(true);
        else window.location.reload();
        return new Promise<never>(() => undefined);
      }
      // Falls through to RootErrorBoundary, which shows a Reload button.
      throw error;
    }
  });
