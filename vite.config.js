import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  optimizeDeps: {
    exclude: ["eecircuit-engine"],
  },
  build: {
    target: "esnext",
    chunkSizeWarningLimit: 10000,
  },
});
