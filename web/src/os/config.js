/* Sotos OS — configuración de despliegue. © 2026 Sebastian Sotomontes */

// Demo público (sitio estático, sin servidor): solo modo invitado.
// Se compila con VITE_DEMO=1 (npm run build:demo).
export const DEMO = import.meta.env.VITE_DEMO === "1";
export const SHOWCASE_URL = "https://sotomontes.com/sotos-web/"; // página del proyecto (con precios, descarga y demo)

/** Sotos no trae navegador propio: las páginas web se abren en una pestaña nueva del navegador de la persona */
export function openExternal(url) {
  let u = String(url || "").trim(); if (!u) return;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try { if (!/^https?:$/.test(new URL(u).protocol)) return; } catch { return; }
  window.open(u, "_blank", "noopener,noreferrer");
}
