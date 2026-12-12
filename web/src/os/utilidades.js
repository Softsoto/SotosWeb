/* ============================================================
   Sotos — cálculos de la Prueba de velocidad y la Grabadora (sin React, para poder probarlos en Node)
   © 2026 Sebastian Sotomontes
   ============================================================ */

/* ---------- Prueba de velocidad ---------- */
/** Mbit/s a partir de bytes y milisegundos */
export const mbps = (bytes, ms) => ms > 0 ? (bytes * 8) / (ms / 1000) / 1e6 : 0;
export const fmtMbps = (v) => v == null ? "—" : v >= 100 ? Math.round(v) + "" : v >= 10 ? v.toFixed(1) : v.toFixed(2);
/** mediana (la latencia tiene picos sueltos que no deben mandar) */
export const mediana = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** traduce los números a algo útil */
export function consejo(r) {
  const min = (v) => { const m = 8 * 1024 / v / 60; return m < 0.75 ? "menos de un minuto" : m < 1.5 ? "más o menos un minuto" : m < 90 ? `unos ${Math.round(m)} minutos` : `unas ${(m / 60).toFixed(1).replace(".0", "")} horas`; }; // 1 GB
  const lento = Math.min(r.bajada, r.subida) < 20 ? " Si estás en wifi, prueba cerca del router o con cable: suele ser lo que más frena." : "";
  return `Subir 1 GB a tu nube tarda ${min(r.subida)} y bajarlo ${min(r.bajada)}.` + (r.ping > 80 ? " La latencia es alta: estás lejos del servidor o la red está cargada; los documentos en vivo pueden sentirse lentos." : "") + lento;
}

/* ---------- Grabadora ---------- */
const soporta = (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t);
/** el mejor formato que sabe grabar este navegador (Chrome/Edge/Firefox: Opus en WebM u Ogg; Safari: AAC en MP4).
    .weba y no .webm: en Sotos .webm es video, y una grabación de voz debe abrirse como audio */
export function formatoGrabacion(isSupported = soporta) {
  for (const [mime, ext] of [["audio/webm;codecs=opus", "weba"], ["audio/ogg;codecs=opus", "ogg"], ["audio/mp4", "m4a"], ["audio/webm", "weba"]]) if (isSupported(mime)) return { mime, ext };
  return null;
}
export const reloj = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const p2 = (n) => String(n).padStart(2, "0");
export const nombrePorDefecto = (d = new Date()) => `Grabación ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}.${p2(d.getMinutes())}`;
/** nombre de archivo seguro a partir de lo que escribió la persona */
export const nombreArchivo = (s, ext) => `${(String(s || "").trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/^\.+/, "").slice(0, 120) || nombrePorDefecto())}.${ext}`;
