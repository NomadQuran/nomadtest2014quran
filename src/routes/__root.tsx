import { Suspense, lazy, useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Link,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import {
  PREVIEW_SW_KILL_SWITCH,
  STARTUP_WATCHDOG,
  STRUCTURED_DATA,
  THEME_BOOTSTRAP,
} from "@/lib/head-scripts";
import appCss from "../styles.css?url";

// The providers, global chrome and every page read browser storage, audio and
// service-worker state as they load, so the whole app frame is browser-only.
const AppShell = lazy(() => import("@/AppShell"));
const NotFound = lazyWithReload(() => import("@/pages/NotFound"));

const TITLE = "Nomad Quran - Learn and Memorize the Noble Quran";
const DESCRIPTION =
  "Nomad Quran - Beautiful Quran memorization app with audio recitation, word-by-word translation, tajweed, and gamified learning to help you memorize the Quran.";
const SOCIAL_DESCRIPTION =
  "Nomad Quran - Beautiful Quran memorization app with audio playback, translations, and gamified learning.";
const SOCIAL_IMAGE =
  "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/774fb8d3-2f93-47ba-98a3-5344732f00fe/id-preview-68305b1b--5d990ba6-166f-491a-bd1b-b635584e3b15.lovable.app-1773254636972.png";
const OUTFIT_CSS = "https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap";
const PAPER_CSS =
  "https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500&family=Source+Sans+3:wght@300;400;600&display=swap";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // The document shell and head render on the server; the app frame renders in the browser.
  ssr: false,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no",
      },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "author", content: "Nomad Quran" },
      { name: "google-site-verification", content: "qzvOKnt-Mxa_1wuFyfhZGws6T9nENj-wdMBuPesSEyQ" },
      {
        name: "keywords",
        content:
          "Quran, memorize Quran, Quran app, Islamic learning, Quran recitation, tajweed, hifz, Quran translation, learn Arabic, Muslim app",
      },
      { name: "theme-color", content: "#166534" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "NomadQuran" },
      { property: "og:url", content: "https://nomadquran.com/" },
      { property: "og:site_name", content: "Nomad Quran" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: SOCIAL_DESCRIPTION },
      { property: "og:image", content: SOCIAL_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: SOCIAL_DESCRIPTION },
      { name: "twitter:image", content: SOCIAL_IMAGE },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/pwa-192x192.png" },
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/favicon.png" },
      { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
      { rel: "canonical", href: "https://nomadquran.com/" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: OUTFIT_CSS },
      { rel: "stylesheet", href: PAPER_CSS },
      {
        rel: "preload",
        href: "https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "apple-touch-icon", href: "/pwa-192x192.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [
      { children: PREVIEW_SW_KILL_SWITCH },
      { children: THEME_BOOTSTRAP },
      { children: STARTUP_WATCHDOG },
      { type: "application/ld+json", children: STRUCTURED_DATA },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  pendingComponent: Splash,
  notFoundComponent: () => (
    <PageTransition>
      <NotFound />
    </PageTransition>
  ),
  errorComponent: RootError,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body style={{ backgroundColor: "#0f1715", color: "#f4efe6" }}>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** The logo shown while the app loads; the startup watchdog waits for it to be replaced. */
function Splash() {
  return (
    <div
      id="nq-splash"
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0f1715",
      }}
    >
      <style>{"@keyframes nqp{0%,100%{opacity:.5}50%{opacity:1}}"}</style>
      <img
        src="/pwa-192x192.png"
        alt=""
        width={72}
        height={72}
        style={{ borderRadius: 18, opacity: 0.85, animation: "nqp 1.6s ease-in-out infinite" }}
      />
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={<Splash />}>
        <AppShell />
      </Suspense>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // Let the startup watchdog know something rendered, so it does not reload over this screen.
    document.documentElement.dataset["nqMounted"] = "1";
  }, [error]);

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
      <h1 className="text-lg font-semibold">This page didn't load</h1>
      <p className="text-sm text-muted-foreground">Something went wrong on our side. You can try again.</p>
      <div className="flex gap-3">
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground"
        >
          Try again
        </button>
        <Link to="/" className="rounded-xl border border-border px-6 py-3 font-semibold">
          Go home
        </Link>
      </div>
    </div>
  );
}
