import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const AuthPage = lazyWithReload(() => import("@/pages/AuthPage"));

export const Route = createFileRoute("/auth")({
  component: () => (
    <PageTransition>
      <AuthPage />
    </PageTransition>
  ),
});
