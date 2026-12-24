import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const FriendsPage = lazyWithReload(() => import("@/pages/FriendsPage"));

export const Route = createFileRoute("/friends")({
  component: () => (
    <PageTransition>
      <FriendsPage />
    </PageTransition>
  ),
});
