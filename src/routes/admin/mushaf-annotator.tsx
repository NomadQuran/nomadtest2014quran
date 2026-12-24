import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const MushafAnnotatorPage = lazyWithReload(() => import("@/pages/MushafAnnotatorPage"));

export const Route = createFileRoute("/admin/mushaf-annotator")({
  component: () => (
    <PageTransition>
      <MushafAnnotatorPage />
    </PageTransition>
  ),
});
