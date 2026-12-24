import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const LessonPlanSessionPage = lazyWithReload(() => import("@/pages/LessonPlanSessionPage"));

export const Route = createFileRoute("/plan/$surahNumber/day/$day")({
  component: () => (
    <PageTransition>
      <LessonPlanSessionPage />
    </PageTransition>
  ),
});
