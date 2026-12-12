/* ============================================================
   Sotos — íconos de la personalidad Moderno
   Cuadro de color vivo y plano con un glifo blanco a dos tonos
   (blanco + un tinte claro del mismo color). Arte propio, dibujado en SVG.
   Solo se ven con data-skin="moderno" (Moderno y Studio con base Moderno).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";

// w = blanco · t = tinte claro del color · d = tono oscuro · sw/st = trazos blanco / tinte
const W = "w", T = "t", D = "d";
const globe = <>
  <circle className={W} cx="24" cy="24" r="13" />
  <g className="st" strokeWidth="2.4"><ellipse cx="24" cy="24" rx="5.6" ry="13" /><path d="M11.5 20h25M11.5 28h25M24 11v26" /></g>
</>;
const ICONS = {
  launchpad: ["#232a3a", <g className={W}>{[16, 24, 32].flatMap(y => [16, 24, 32].map(x => <circle key={x + "-" + y} cx={x} cy={y} r="2.7" />))}</g>],
  files: ["#f0a51a", <>
    <path className={T} d="M10 15a3 3 0 0 1 3-3h7.2l3 3H35a3 3 0 0 1 3 3v3H10z" />
    <path className={W} d="M10 20h28v13a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" />
  </>],
  docs: ["#2f7cf6", <>
    <rect className={W} x="13" y="9.5" width="22" height="29" rx="3" />
    <g className={T}><rect x="17" y="16" width="14" height="2.6" rx="1.3" /><rect x="17" y="21.5" width="14" height="2.6" rx="1.3" /><rect x="17" y="27" width="9" height="2.6" rx="1.3" /></g>
  </>],
  sheets: ["#1d9f5f", <>
    <rect className={W} x="11" y="11" width="26" height="26" rx="3" />
    <path className={T} d="M14 11h20a3 3 0 0 1 3 3v4H11v-4a3 3 0 0 1 3-3z" />
    <g className={T}><rect x="21" y="18" width="2.4" height="19" /><rect x="11" y="25" width="26" height="2.4" /><rect x="11" y="31" width="26" height="2.2" /></g>
  </>],
  slides: ["#f0642e", <>
    <rect className={W} x="9.5" y="11" width="29" height="20" rx="2.6" />
    <g className={T}><rect x="15.5" y="21" width="3.4" height="6" rx="1" /><rect x="21" y="17.5" width="3.4" height="9.5" rx="1" /><rect x="26.5" y="15" width="3.4" height="12" rx="1" /></g>
    <rect className={W} x="22.8" y="31" width="2.4" height="5" /><rect className={W} x="17" y="35.5" width="14" height="2.6" rx="1.3" />
  </>],
  editor: ["#f2b20f", <>
    <rect className={W} x="12.5" y="11" width="23" height="27" rx="3" />
    <g className={T}><rect x="16.5" y="18" width="15" height="2.4" rx="1.2" /><rect x="16.5" y="23" width="15" height="2.4" rx="1.2" /><rect x="16.5" y="28" width="10" height="2.4" rx="1.2" /></g>
    <g className={D}><rect x="16" y="8.5" width="2.6" height="6" rx="1.3" /><rect x="22.7" y="8.5" width="2.6" height="6" rx="1.3" /><rect x="29.4" y="8.5" width="2.6" height="6" rx="1.3" /></g>
  </>],
  gallery: ["#e4477b", <>
    <rect className={W} x="10" y="12" width="28" height="24" rx="3" />
    <path className={T} d="M13 33l7.6-8.6 5 5.6 3.6-3.6L35 33z" /><circle className={T} cx="30.5" cy="19" r="3" />
  </>],
  fotos: ["#f08a24", <>
    <rect className={T} x="9" y="11" width="23" height="21" rx="3" transform="rotate(-8 20 21)" />
    <rect className={W} x="15" y="15" width="24" height="21" rx="3" />
    <path className={T} d="M18 33l6-7 4 4.6 3-3 5 5.4z" /><circle className={T} cx="32" cy="20.5" r="2.4" />
  </>],
  music: ["#eb4a5a", <>
    <path className={T} d="M21 15.5l16-4v5l-16 4z" />
    <rect className={W} x="21" y="15" width="3" height="17" /><rect className={W} x="34" y="12" width="3" height="17" />
    <circle className={W} cx="18" cy="32.5" r="5" /><circle className={W} cx="31" cy="29.5" r="5" />
  </>],
  video: ["#7457ee", <>
    <rect className={W} x="9" y="15" width="22" height="18" rx="3.4" />
    <path className={T} d="M32.5 21.2l6.5-3.8v13.2l-6.5-3.8z" /><circle className={T} cx="16" cy="21" r="2.4" />
  </>],
  cine: ["#b0378e", <>
    <rect className={W} x="9" y="12" width="30" height="21" rx="3" />
    <path className={T} d="M21 17.5l9 5-9 5z" />
    <rect className={W} x="17" y="35" width="14" height="2.6" rx="1.3" />
  </>],
  pdf: ["#e0413a", <>
    <path className={W} d="M15 9.5h13l7.5 7.5v18.5a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3v-23a3 3 0 0 1 3-3z" />
    <path className={T} d="M28 9.5V17h7.5z" />
    <rect className={T} x="15.5" y="25" width="17" height="7" rx="1.6" />
  </>],
  mail: ["#2b8bef", <>
    <rect className={W} x="9.5" y="13.5" width="29" height="21" rx="3" />
    <path className={T} d="M10.6 15.6L24 25.6l13.4-10 .8 2.4L24 28.6 9.8 18z" />
  </>],
  calendar: ["#2e6ef0", <>
    <rect className={W} x="10.5" y="12.5" width="27" height="25" rx="3" />
    <path className={T} d="M13.5 12.5h21a3 3 0 0 1 3 3v4h-27v-4a3 3 0 0 1 3-3z" />
    <g className={W}><rect x="16.5" y="9" width="2.6" height="7" rx="1.3" /><rect x="28.9" y="9" width="2.6" height="7" rx="1.3" /></g>
    <g className={T}>{[24.5, 30.5].flatMap(y => [16.5, 22.5, 28.5].map(x => <rect key={x + "-" + y} x={x} y={y} width="3.4" height="3.4" rx="1" />))}</g>
    <circle className={D} cx="31.6" cy="32.2" r="2.4" />
  </>],
  tasks: ["#1fa06a", <>
    <circle className={W} cx="24" cy="24" r="13.5" />
    <path className="st" strokeWidth="3.6" d="M17.6 24.4l4.4 4.4 8.6-9.4" />
  </>],
  worlds: ["#ef6236", <>
    <circle className={T} cx="14" cy="20.5" r="3.6" /><circle className={T} cx="34" cy="20.5" r="3.6" />
    <path className={T} d="M7.5 33a6.5 6.5 0 0 1 11-4.7V33zM40.5 33a6.5 6.5 0 0 0-11-4.7V33z" />
    <circle className={W} cx="24" cy="18" r="5.2" /><path className={W} d="M15 35a9 9 0 0 1 18 0z" />
  </>],
  contacts: ["#3a84f0", <>
    <rect className={W} x="12.5" y="10" width="23" height="28" rx="3" />
    <circle className={T} cx="24" cy="21" r="4.6" /><path className={T} d="M16.8 32.5a7.2 7.2 0 0 1 14.4 0z" />
  </>],
  chat: ["#10a2a0", <>
    <path className={W} d="M12 13h24a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H21.5l-6.5 5.2V32h-3a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3z" />
    <g className={T}><circle cx="17.5" cy="22.5" r="2.2" /><circle cx="24" cy="22.5" r="2.2" /><circle cx="30.5" cy="22.5" r="2.2" /></g>
  </>],
  whatsapp: ["#1f9b78", <>
    <path className={W} d="M13 11h22a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H22l-7 5.5V33h-2a4 4 0 0 1-4-4V15a4 4 0 0 1 4-4z" />
    <path className={T} transform="translate(-0.5 -1)" d="M19.5 17.5c1-.9 2.3-.7 2.8.4l1 2.2c.3.7.1 1.5-.5 2l-.8.6c.8 1.7 2 3 3.6 3.8l.6-.8c.5-.6 1.3-.8 2-.5l2.2 1c1.1.5 1.3 1.8.4 2.8-1.3 1.4-3.4 1.6-5.2.7-3-1.5-5.4-3.9-6.8-6.9-.9-1.8-.7-3.9.7-5.3z" />
  </>],
  terminal: ["#262b36", <>
    <path className="sw" strokeWidth="3.6" d="M14.5 17l7 7-7 7" /><rect className={T} x="24.5" y="29" width="10" height="3.4" rx="1.7" />
  </>],
  vault: ["#3b4354", <>
    <path className="sw" strokeWidth="3.6" d="M18 22v-4a6 6 0 0 1 12 0v4" />
    <rect className={W} x="13.5" y="21" width="21" height="16" rx="3.4" />
    <circle className={T} cx="24" cy="28" r="2.6" /><rect className={T} x="22.9" y="29" width="2.2" height="4.4" rx="1.1" />
  </>],
  comprimidos: ["#b8862b", <>
    <path className={T} d="M10 15a3 3 0 0 1 3-3h7.2l3 3H35a3 3 0 0 1 3 3v3H10z" />
    <path className={W} d="M10 20h28v13a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" />
    <g className={T}><rect x="22" y="20" width="4" height="3" /><rect x="22" y="25" width="4" height="3" /><rect x="21" y="29.5" width="6" height="5" rx="1.2" /></g>
  </>],
  dns: ["#f0782a", globe],
  web: ["#1d9bb8", globe],
  descargas: ["#2f7cf6", <>
    <path className={W} d="M15.5 33a7 7 0 0 1-.6-14 9.5 9.5 0 0 1 18.2-1.6A7.8 7.8 0 0 1 33 33z" />
    <path className="st" strokeWidth="3.2" d="M24 20.5v9.5M19.8 26l4.2 4.2 4.2-4.2" />
  </>],
  anuncios: ["#e65d3a", <>
    <path className={W} d="M11.5 20h5.5l13-7v22l-13-7h-5.5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z" />
    <path className={T} d="M16.5 28.5l2.5 8h4.6l-2.6-8z" />
    <path className="st" strokeWidth="2.6" d="M34.5 19.5a6 6 0 0 1 0 9" />
  </>],
  paint: ["#9a4cd6", <>
    <path className={W} d="M24 10.5c7.7 0 13.5 5.3 13.5 11.6 0 4-3 5.6-6 5.6h-2.6c-1.6 0-2.5 1.7-1.7 3.1l.4.7c1.2 2.2-.4 5-3 5C16.8 36.5 10.5 30.6 10.5 23S16.6 10.5 24 10.5z" />
    <g className={T}><circle cx="17.5" cy="23" r="2.4" /><circle cx="20.5" cy="17" r="2.4" /><circle cx="27.5" cy="16.2" r="2.4" /></g>
    <circle className={D} cx="32" cy="21.4" r="2.4" />
  </>],
  diagrams: ["#2697d4", <>
    <path className="st" strokeWidth="2.6" d="M24 18v6M15 30v-6h18v6" />
    <g className={W}><rect x="18.5" y="10" width="11" height="8" rx="2" /><rect x="9.5" y="30" width="11" height="8" rx="2" /><rect x="27.5" y="30" width="11" height="8" rx="2" /></g>
  </>],
  whiteboard: ["#6658ee", <>
    <rect className={W} x="9.5" y="11" width="29" height="21" rx="2.6" />
    <path className="st" strokeWidth="2.6" d="M14.5 25.5c3-6 5.6 3.4 8.6-2s5.6 3 9.4-4.5" />
    <g className={W}><rect x="15" y="32" width="2.6" height="6" rx="1.3" transform="rotate(14 16 32)" /><rect x="30.4" y="32" width="2.6" height="6" rx="1.3" transform="rotate(-14 32 32)" /></g>
  </>],
  code: ["#0e9887", <>
    <path className="sw" strokeWidth="3.6" d="M18 16.5L10.5 24l7.5 7.5M30 16.5l7.5 7.5-7.5 7.5" />
    <path className="st" strokeWidth="3.2" d="M27 13.5l-6 21" />
  </>],
  nas: ["#4a5568", <>
    {[10.5, 20, 29.5].map(y => <rect key={y} className={W} x="11.5" y={y} width="25" height="8" rx="2" />)}
    <g className={T}>{[14.5, 24, 33.5].map(y => <circle key={y} cx="16.5" cy={y} r="1.6" />)}{[14.5, 24, 33.5].map(y => <rect key={"r" + y} x="22" y={y - 1.1} width="10" height="2.2" rx="1.1" />)}</g>
  </>],
  donar: ["#e2466a", <>
    <path className={W} d="M24 36.5S11.5 29 11.5 20.8A6.6 6.6 0 0 1 24 17.4a6.6 6.6 0 0 1 12.5 3.4C36.5 29 24 36.5 24 36.5z" />
    <path className={T} d="M17.5 19.5a3 3 0 0 1 3.2-1.6" />
    <circle className={T} cx="18" cy="20.6" r="1.6" />
  </>],
  control: ["#3a6ef0", <>
    <g className="st" strokeWidth="3"><path d="M11.5 16h25M11.5 24h25M11.5 32h25" /></g>
    <g className={W}><circle cx="20" cy="16" r="4" /><circle cx="30" cy="24" r="4" /><circle cx="17" cy="32" r="4" /></g>
  </>],
  admin: ["#4a5568", <>
    <path className={W} d="M24 9.5l12 4.2v9.4c0 7-5 12.2-12 15.4-7-3.2-12-8.4-12-15.4v-9.4z" />
    <circle className={T} cx="24" cy="20.6" r="3.8" /><path className={T} d="M17.6 30a6.4 6.4 0 0 1 12.8 0z" />
  </>],
  settings: ["#6b7484", <>
    <g className={W}>{Array.from({ length: 8 }, (_, i) => <rect key={i} x="21.4" y="8.6" width="5.2" height="8" rx="1.6" transform={`rotate(${i * 45} 24 24)`} />)}<circle cx="24" cy="24" r="11" /></g>
    <circle className={T} cx="24" cy="24" r="4.6" />
  </>],
  store: ["#8a4bdf", <>
    <path className="st" strokeWidth="3" d="M19 19v-2.5a5 5 0 0 1 10 0V19" />
    <path className={W} d="M13 18.5h22l-1.4 16.8a3 3 0 0 1-3 2.7H17.4a3 3 0 0 1-3-2.7z" />
    <circle className={T} cx="19" cy="24" r="1.8" /><circle className={T} cx="29" cy="24" r="1.8" />
  </>],
  trash: ["#76808f", <>
    <rect className={T} x="20" y="9.5" width="8" height="3.4" rx="1.7" /><rect className={W} x="11.5" y="12.8" width="25" height="3.8" rx="1.9" />
    <path className={W} d="M14.5 18.5h19l-1.6 16.8a3 3 0 0 1-3 2.7h-9.8a3 3 0 0 1-3-2.7z" />
    <g className={T}><rect x="19.4" y="22" width="2.4" height="11" rx="1.2" /><rect x="26.2" y="22" width="2.4" height="11" rx="1.2" /></g>
  </>],
  almacen: ["#3d6fb0", <>
    <rect className={W} x="9.5" y="12" width="29" height="10.5" rx="3" /><rect className={W} x="9.5" y="25.5" width="29" height="10.5" rx="3" />
    <g className={D}><circle cx="32.5" cy="17.25" r="1.9" /><circle cx="32.5" cy="30.75" r="1.9" /></g>
    <g className={T}><rect x="14" y="16" width="11" height="2.5" rx="1.25" /><rect x="14" y="29.5" width="11" height="2.5" rx="1.25" /></g>
  </>],
  games: ["#e2662a", <>
    <path className={W} d="M16.5 16.5h15a7 7 0 0 1 6.8 8.6l-1.3 5.8a3.4 3.4 0 0 1-5.8 1.6L27.6 29h-7.2l-3.6 3.5a3.4 3.4 0 0 1-5.8-1.6l-1.3-5.8a7 7 0 0 1 6.8-8.6z" />
    <g className={T}><rect x="15" y="21.6" width="7" height="2.4" rx="1.2" /><rect x="17.3" y="19.3" width="2.4" height="7" rx="1.2" /><circle cx="29.5" cy="20.8" r="1.8" /><circle cx="32.6" cy="24.4" r="1.8" /></g>
  </>],
  // contenedores: tres cajas apiladas
  contenedores: ["#2f74b5", <>
    <rect className={W} x="10" y="24.5" width="13" height="11" rx="2" /><rect className={W} x="25" y="24.5" width="13" height="11" rx="2" /><rect className={W} x="17.5" y="11.5" width="13" height="11" rx="2" />
    <g className={T}><rect x="14" y="28.6" width="5" height="2.4" rx="1.2" /><rect x="29" y="28.6" width="5" height="2.4" rx="1.2" /><rect x="21.5" y="15.6" width="5" height="2.4" rx="1.2" /></g>
  </>],
  // convertidor: dos flechas en círculo
  convertidor: ["#7a55c8", <>
    <path className="sw" strokeWidth="3.4" d="M14 21.5a10.5 10.5 0 0 1 18.6-4.6M34 26.5a10.5 10.5 0 0 1-18.6 4.6" />
    <path className={W} d="M34.6 11.5v8.4h-8.4zM13.4 36.5v-8.4h8.4z" />
  </>],
  // velocidad: medidor con aguja
  velocidad: ["#1f9a82", <>
    <path className={W} d="M10.5 31a13.5 13.5 0 1 1 27 0z" />
    <g className={T}><rect x="13.2" y="25.6" width="3.4" height="2.2" rx="1.1" /><rect x="31.4" y="25.6" width="3.4" height="2.2" rx="1.1" /><rect x="22.9" y="16" width="2.2" height="3.4" rx="1.1" /></g>
    <path className={D} d="M23 30.4l7.2-9.4 1.6 1.2-6.2 10z" /><circle className={D} cx="24" cy="31" r="2.6" />
  </>],
  // grabadora: micrófono
  grabadora: ["#d4493f", <>
    <rect className={W} x="18.5" y="9.5" width="11" height="18" rx="5.5" />
    <g className={T}><rect x="21" y="14" width="6" height="2" rx="1" /><rect x="21" y="18" width="6" height="2" rx="1" /></g>
    <path className="sw" strokeWidth="2.8" d="M14.5 23.5a9.5 9.5 0 0 0 19 0M24 33v4.5M19 38h10" />
  </>],
  // DNS dinámico: casa con una señal hacia afuera
  ddns: ["#2f8a5c", <>
    <path className={W} d="M10.5 25L22 15l11.5 10v11a2 2 0 0 1-2 2h-19a2 2 0 0 1-2-2z" />
    <rect className={T} x="18.5" y="28" width="7" height="10" rx="1.4" />
    <path className="sw" strokeWidth="2.6" d="M31 12.5a8 8 0 0 1 5.5 5.5M30.6 7.6a13 13 0 0 1 10.8 10.8" />
  </>],
  // autenticador: escudo con reloj
  autenticador: ["#2f7a62", <>
    <path className={W} d="M24 9.5l12 4.2v9.4c0 7-5 12.2-12 15.4-7-3.2-12-8.4-12-15.4v-9.4z" />
    <circle className={T} cx="24" cy="23" r="6.5" /><path className={D} d="M23 19h2v4.2l2.8 1.7-1 1.7-3.8-2.3z" />
  </>],
};

export const hasModernIcon = (app) => !!ICONS[app];
export function ModernIcon({ app }) {
  const uid = React.useId().replace(/:/g, "");
  const def = ICONS[app]; if (!def) return null;
  const [c, glyph] = def;
  const top = `color-mix(in srgb, ${c} 78%, #fff)`, low = `color-mix(in srgb, ${c} 84%, #000)`;
  // fondo con volumen: más claro arriba, más hondo abajo, una luz suave en la esquina y un filo fino;
  // el glifo un poco más grande y con sombra de su mismo color para que se despegue del cuadro
  return (
    <svg className="tile-modern" viewBox="0 0 48 48" aria-hidden="true"
      style={{ "--t": `color-mix(in srgb, ${c} 30%, #fff)`, "--d": `color-mix(in srgb, ${c} 70%, #000)` }}>
      <defs>
        <linearGradient id={"g" + uid} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stopColor={top} /><stop offset=".55" stopColor={c} /><stop offset="1" stopColor={low} /></linearGradient>
        <radialGradient id={"l" + uid} cx=".22" cy=".08" r=".75"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <filter id={"s" + uid} x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.1" stdDeviation="1.1" floodColor={low} floodOpacity=".55" /></filter>
      </defs>
      <rect width="48" height="48" fill={`url(#g${uid})`} />
      <rect width="48" height="48" fill={`url(#l${uid})`} />
      <g filter={`url(#s${uid})`} transform="translate(24 24.4) scale(1.07) translate(-24 -24)">{glyph}</g>
      <rect x=".5" y=".5" width="47" height="47" rx="13" fill="none" stroke="#fff" strokeOpacity=".16" className="tile-edge" />
    </svg>
  );
}
