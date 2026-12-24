import { createFileRoute } from "@tanstack/react-router";

import { Links } from "@/lib/api-schemas/account";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLinks",
        summary: "Website pages the phone app opens in the browser.",
        public: true,
        output: Links,
        handler: ({ request }) => {
          const site = (process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin).replace(/\/$/, "");
          return { signUpUrl: `${site}/auth` };
        },
      }),
    ),
  },
});
