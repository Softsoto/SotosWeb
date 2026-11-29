/* Sotos OS — configuración de despliegue. © 2026 Sebastian Sotomontes */

// Origen del proxy del Navegador. Debe ser un origen DISTINTO al del escritorio
// para que las páginas proxificadas no puedan leer la sesión de Sotos.
// 1) el servidor lo inyecta en la página (window.__SOTOS__), así una sola compilación
//    sirve para "este equipo", hosting y Docker;
// 2) si no, VITE_PX_ORIGIN al compilar; 3) en desarrollo, el puerto 8787.
const injected = typeof window !== "undefined" && window.__SOTOS__ && window.__SOTOS__.pxOrigin;
export const PX_ORIGIN = (injected || import.meta.env.VITE_PX_ORIGIN
  || `${location.protocol}//${location.hostname}:8787`).replace(/\/$/, "");

// el proxy solo abre páginas con un pase firmado que el escritorio pide con la sesión iniciada
let pxPass = "";
export const setPxTicket = (t) => { pxPass = t || ""; };
export const hasPxTicket = () => !!pxPass;
export const pxUrl = (url) => PX_ORIGIN + (pxPass ? "/px/__t/" + pxPass + "/" : "/px/") + url;
export async function loadPxTicket() {
  try { const r = await fetch("/api/px/ticket", { method: "POST", headers: { "x-sotos": "1" } }); if (!r.ok) return false; setPxTicket((await r.json()).ticket); return true; } catch { return false; }
}

// Demo público (sitio estático, sin servidor): solo modo invitado y sin proxy del navegador.
// Se compila con VITE_DEMO=1 (npm run build:demo).
export const DEMO = import.meta.env.VITE_DEMO === "1";
export const SHOWCASE_URL = "https://sotomontes.com/sotos-web/"; // página del proyecto (con precios, descarga y demo)
