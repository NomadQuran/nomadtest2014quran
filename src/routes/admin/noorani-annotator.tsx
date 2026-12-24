import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const NooraniAnnotatorPage = lazyWithReload(() => import("@/pages/NooraniAnnotatorPage"));

export const Route = createFileRoute("/admin/noorani-annotator")({
  component: () => (
    <PageTransition>
      <NooraniAnnotatorPage />
    </PageTransition>
  ),
});
