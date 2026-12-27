import { defineConfig } from "vite";
export default defineConfig({
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@babylonjs/core")) return "babylon";
          if (id.includes("@babylonjs/loaders")) return "gltf";
        },
      },
    },
  },
  server: { host: "127.0.0.1" },
  optimizeDeps: { exclude: ["@babylonjs/havok"] },
});
