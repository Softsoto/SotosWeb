import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Sotos OS — © 2026 Sebastian Sotomontes
export default defineConfig({
  plugins: [react()],
  base: "./",
  // además del escritorio, se compila la página de pruebas de la mascota (/mascota-pruebas.html)
  build: { rollupOptions: { input: { main: "index.html", "mascota-pruebas": "mascota-pruebas.html" } } },
  server: {
    port: 5173,
    // el backend (proxy, cuentas, archivos) corre en :8787 durante el desarrollo
    proxy: { "/api": "http://localhost:8787", "/dav": "http://localhost:8787", "/cal": "http://localhost:8787", "/ext-apps": "http://localhost:8787", "/sdk": "http://localhost:8787", "/.well-known/caldav": "http://localhost:8787", "/.well-known/carddav": "http://localhost:8787","/instalar": "http://localhost:8787", "/jellyfin": { target: "http://localhost:8787", ws: true } },
  },
});
