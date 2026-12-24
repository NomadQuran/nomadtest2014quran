import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const Index = lazyWithReload(() => import("@/pages/Index"));

export const Route = createFileRoute("/")({
  component: () => (
    <PageTransition>
      <Index />
    </PageTransition>
  ),
});
