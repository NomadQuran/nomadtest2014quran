import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const SharedRecitationSessionPage = lazyWithReload(() => import("@/pages/SharedRecitationSessionPage"));

export const Route = createFileRoute("/recitation/$id")({
  component: () => (
    <PageTransition>
      <SharedRecitationSessionPage />
    </PageTransition>
  ),
});
