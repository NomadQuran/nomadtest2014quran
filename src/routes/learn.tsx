import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const LearnPage = lazyWithReload(() => import("@/pages/LearnPage"));

export const Route = createFileRoute("/learn")({
  component: () => (
    <PageTransition>
      <LearnPage />
    </PageTransition>
  ),
});
