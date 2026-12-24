import { createFileRoute } from "@tanstack/react-router";
import PageTransition from "@/components/PageTransition";
import { lazyWithReload } from "@/lib/lazyWithReload";

const NooraniAudioTimingPage = lazyWithReload(() => import("@/components/noorani/NooraniAudioTimingPage"));

export const Route = createFileRoute("/admin/noorani-audio")({
  component: () => (
    <PageTransition>
      <NooraniAudioTimingPage />
    </PageTransition>
  ),
});
