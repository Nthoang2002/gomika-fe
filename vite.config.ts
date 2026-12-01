import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api to the backend so the browser talks to one origin:
// the SESSION cookie and CSRF token work without CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.GOMIKA_API_URL ?? "http://localhost:8083",
        changeOrigin: false,
      },
    },
  },
});
