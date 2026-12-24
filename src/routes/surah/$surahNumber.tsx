import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const SurahPage = lazyWithReload(() => import("@/pages/SurahPage"));

export const Route = createFileRoute("/surah/$surahNumber")({
  component: () => (
    <PageTransition>
      <SurahPage />
    </PageTransition>
  ),
});
