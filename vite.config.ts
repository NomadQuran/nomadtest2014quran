// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import { fileURLToPath } from "node:url";

import { apiContractPlugin } from "./scripts/api-contract";

// onnxruntime-web's default entries embed `new URL("ort-wasm-*.wasm", import.meta.url)`, which makes
// the build emit a 15-30 MB .wasm asset (over the 25 MiB per-file limit of static hosts). These
// entries are the package's own "extern wasm" builds: the runtime is fetched from the CDN folder
// set in `ort.env.wasm.wasmPaths` instead, so keep that set wherever onnxruntime-web is used.
const ortDist = (file: string) =>
  fileURLToPath(new URL(`./node_modules/onnxruntime-web/dist/${file}`, import.meta.url));

export default defineConfig({
  vite: {
    plugins: [apiContractPlugin()],
    resolve: {
      alias: [
        { find: /^onnxruntime-web$/, replacement: ortDist("ort.min.mjs") },
        { find: /^onnxruntime-web\/all$/, replacement: ortDist("ort.all.min.mjs") },
      ],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
