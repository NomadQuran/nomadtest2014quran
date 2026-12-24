import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const AdminPage = lazyWithReload(() => import("@/pages/AdminPage"));

export const Route = createFileRoute("/admin/")({
  component: () => (
    <PageTransition>
      <AdminPage />
    </PageTransition>
  ),
});
