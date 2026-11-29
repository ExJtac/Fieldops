import { defineConfig } from "vite";
import { version } from "./package.json";
export default defineConfig({
  plugins: [
    {
      name: "fieldops-version",
      transformIndexHtml: () => [
        {
          tag: "meta",
          attrs: { name: "fieldops-version", content: version },
          injectTo: "head",
        },
      ],
    },
  ],
  base: process.env.BASE_PATH || "/",
  server: { host: "127.0.0.1", allowedHosts: ["localhost"] },
  build: { outDir: "dist" },
});
