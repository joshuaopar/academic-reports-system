import { defineConfig, mergeConfig } from "vite";
import base from "./vite.config.js";

export default mergeConfig(base, defineConfig({
  server: {
    host: true,
    port: 5173,
    proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") } },
  },
}));
