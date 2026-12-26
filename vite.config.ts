import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

const ortVersion = JSON.parse(
  readFileSync(
    new URL("./node_modules/onnxruntime-web/package.json", import.meta.url),
    "utf8",
  ),
).version as string;
const ortCdnBase = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/`;
const ortWasmUrlRe =
  /new\s+URL\(\s*(["'])(ort-wasm[^"']*\.wasm)\1\s*,\s*import\.meta\.url\s*\)/g;

const MAX_WASM_ASSET_BYTES = 20 * 1024 * 1024;

/**
 * onnxruntime-web embeds `new URL("ort-wasm-*.wasm", import.meta.url)` inside
 * fallback/dead branches even when `wasmPaths` points to a CDN. Rewrite those
 * URLs before Vite's asset plugin runs, and drop any emitted ort-wasm or
 * >20 MiB .wasm asset in generateBundle so Cloudflare Workers' 25 MiB static
 * asset limit is never exceeded.
 */
function onnxWasmCdnPlugin(): Plugin {
  return {
    name: "onnx-wasm-cdn",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("onnxruntime-web") || !code.includes("ort-wasm"))
        return null;
      const rewritten = code.replace(ortWasmUrlRe, (_, _q, file: string) => {
        return `new URL(${JSON.stringify(ortCdnBase + file)})`;
      });
      if (rewritten === code) return null;
      return { code: rewritten, map: null };
    },
    generateBundle(_options, bundle) {
      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type !== "asset" || !fileName.endsWith(".wasm")) continue;
        const size =
          typeof output.source === "string"
            ? Buffer.byteLength(output.source)
            : output.source.byteLength;
        if (
          /(?:^|\/)ort-wasm[^/]*\.wasm$/.test(fileName) ||
          size > MAX_WASM_ASSET_BYTES
        ) {
          delete bundle[fileName];
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [
    onnxWasmCdnPlugin(),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    nitro({
      preset: "cloudflare_module",
      cloudflare: {
        deployConfig: false,
        nodeCompat: true,
      },
    }),
  ],
  worker: {
    plugins: () => [onnxWasmCdnPlugin()],
  },
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    exclude: ["@quran-lab/tajweedformer", "onnxruntime-web"],
  },
  build: {
    rollupOptions: {
      external: [/^node:/],
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
});
