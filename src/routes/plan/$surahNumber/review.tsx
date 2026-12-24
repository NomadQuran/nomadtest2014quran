import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const LessonPlanReviewPage = lazyWithReload(() => import("@/pages/LessonPlanReviewPage"));

export const Route = createFileRoute("/plan/$surahNumber/review")({
  component: () => (
    <PageTransition>
      <LessonPlanReviewPage />
    </PageTransition>
  ),
});
