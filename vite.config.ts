import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: ['.trycloudflare.com'],
  },
  resolve: {
    // import.meta.dirname zamiast __dirname: działa w natywnym ładowaniu konfiguracji Vite (ESM).
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
});
