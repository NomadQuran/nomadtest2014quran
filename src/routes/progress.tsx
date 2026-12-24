import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const ProgressPage = lazyWithReload(() => import("@/pages/ProgressPage"));

export const Route = createFileRoute("/progress")({
  component: () => (
    <PageTransition>
      <ProgressPage />
    </PageTransition>
  ),
});
