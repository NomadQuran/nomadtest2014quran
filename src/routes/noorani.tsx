import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const NooraniPage = lazyWithReload(() => import("@/pages/NooraniPage"));

export const Route = createFileRoute("/noorani")({
  component: () => (
    <PageTransition>
      <NooraniPage />
    </PageTransition>
  ),
});
