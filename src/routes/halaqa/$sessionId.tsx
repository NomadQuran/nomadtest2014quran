import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const HalaqaPage = lazyWithReload(() => import("@/pages/HalaqaPage"));

export const Route = createFileRoute("/halaqa/$sessionId")({
  component: () => (
    <PageTransition>
      <HalaqaPage />
    </PageTransition>
  ),
});
