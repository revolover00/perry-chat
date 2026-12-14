// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

// Inside Lovable sandbox: nitro preset is forced to cloudflare-module (preview/publish on .lovable.app).
// Outside Lovable (e.g. Vercel CI building the cloned repo): nitro runs with the `vercel` preset below,
// producing a Vercel-compatible build (.vercel/output) with full SSR + server functions.
export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  nitro: {
    preset: "vercel",
  },
  vite: {
    plugins: [mcpPlugin()],
    // mcp-js lazily imports "cloudflare:workers" inside a try/catch; on Vercel it must stay unresolved.
    build: { rollupOptions: { external: ["cloudflare:workers"] } },
    // Allow the Arena/e2b preview host through Vite's dev-server host check
    // (production on Vercel is unaffected; this only gates `vite dev` requests).
    server: { allowedHosts: [".e2b.app"] },
  },
});
