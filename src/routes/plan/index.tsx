import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const LessonPlanPage = lazyWithReload(() => import("@/pages/LessonPlanPage"));

export const Route = createFileRoute("/plan/")({
  component: () => (
    <PageTransition>
      <LessonPlanPage />
    </PageTransition>
  ),
});
