import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const SettingsPage = lazyWithReload(() => import("@/pages/SettingsPage"));

export const Route = createFileRoute("/settings")({
  component: () => (
    <PageTransition>
      <SettingsPage />
    </PageTransition>
  ),
});
