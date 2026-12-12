/* ============================================================
   Sotos — tres personalidades
     Clásico: los temas de siempre (Sotos, Grafito y las épocas).
     Moderno: azul noche, dock flotante, lanzador por categorías y ajustes rápidos.
     Studio:  el tema propio de cada persona (colores, fondo, dock, íconos y sonidos).
   Todo es código y arte propios de Sotos.
   © 2026 Sebastian Sotomontes
   ============================================================ */

export const PERSONALITIES = [
  { v: "clasico", label: "Clásico", icon: "history_edu", desc: "Sotos, Grafito y los temas de época" },
  { v: "moderno", label: "Moderno", icon: "dashboard", desc: "Azul noche, dock flotante, lanzador por categorías y ajustes rápidos" },
  { v: "studio", label: "Studio", icon: "palette", desc: "Tu propio tema: colores, fondo, dock, íconos y sonidos" },
];
export const personalityOf = (skin) => skin === "moderno" ? "moderno" : skin === "studio" ? "studio" : "clasico";
export const MODERN_ACCENT = "#4c8dff";
export const MODERN_WALL = "foto-valle-andino"; // foto 4K (CC0); el vidrio toma su color

/* ---------- categorías del lanzador Moderno ---------- */
export const CATEGORIES = [
  ["todas", "Todas", "apps"],
  ["oficina", "Oficina", "work"],
  ["comunicacion", "Comunicación", "forum"],
  ["multimedia", "Multimedia", "play_circle"],
  ["creatividad", "Creatividad", "brush"],
  ["utilidades", "Utilidades", "construction"],
  ["juegos", "Juegos", "sports_esports"],
  ["sistema", "Sistema", "settings"],
];
const CAT_OF = {
  docs: "oficina", sheets: "oficina", slides: "oficina", editor: "oficina", pdf: "oficina", tasks: "oficina", calendar: "oficina", contacts: "oficina", files: "oficina", anuncios: "oficina",
  mail: "comunicacion", chat: "comunicacion", whatsapp: "comunicacion", worlds: "comunicacion",
  gallery: "multimedia", music: "multimedia", video: "multimedia", cine: "multimedia", fotos: "multimedia",
  paint: "creatividad", diagrams: "creatividad", whiteboard: "creatividad", code: "creatividad",
  comprimidos: "utilidades", dns: "utilidades", convertidor: "utilidades", velocidad: "utilidades", grabadora: "utilidades", contenedores: "sistema", ddns: "sistema", descargas: "utilidades", vault: "utilidades", terminal: "utilidades", nas: "utilidades", donar: "utilidades",
  games: "juegos",
  settings: "sistema", control: "sistema", admin: "sistema", almacen: "sistema", store: "sistema", trash: "sistema",
};
export const categoryOf = (id) => CAT_OF[id] || "utilidades";

/* ---------- Studio ---------- */
export const STUDIO_DEFAULT = {
  name: "Mi tema", base: "moderno", accent: "#4c8dff", bar: "#14203a", panel: "#1b2944", text: "#e8eefb",
  wallpaper: "cielo-ciudad", dock: "float", icons: "squircle", sound: "moderno", font: "Onest", radius: 12,
};
export const STUDIO_DOCKS = [["float", "Flotante", "dock_to_bottom"], ["bar", "Barra abajo", "call_to_action"], ["rail", "Riel lateral", "dock_to_right"]];
export const STUDIO_ICONS = [["squircle", "Redondeados"], ["round", "Círculos"], ["square", "Cuadrados"]];
const HEX = /^#[0-9a-f]{6}$/i;
/** tema de Studio válido (lo que venga de un archivo importado se limpia) */
export function cleanStudio(s) {
  const d = STUDIO_DEFAULT, o = s && typeof s === "object" ? s : {};
  const pick = (k, ok) => (ok(o[k]) ? o[k] : d[k]);
  return {
    name: String(o.name || d.name).slice(0, 40),
    base: pick("base", v => v === "moderno" || v === "sotos"),
    accent: pick("accent", v => HEX.test(v)), bar: pick("bar", v => HEX.test(v)), panel: pick("panel", v => HEX.test(v)), text: pick("text", v => HEX.test(v)),
    wallpaper: typeof o.wallpaper === "string" && o.wallpaper.length < 80 ? o.wallpaper : d.wallpaper,
    dock: pick("dock", v => STUDIO_DOCKS.some(x => x[0] === v)), icons: pick("icons", v => STUDIO_ICONS.some(x => x[0] === v)),
    sound: typeof o.sound === "string" ? o.sound.slice(0, 20) : d.sound,
    font: pick("font", v => typeof v === "string" && /^[\w -]{2,40}$/.test(v)),
    radius: Math.max(0, Math.min(20, Number.isFinite(+o.radius) ? Math.round(+o.radius) : d.radius)),
  };
}
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** contraste WCAG entre dos colores (para avisar si el texto no se lee) */
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => { const p = (h) => [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16)); const [A, B] = [p(a), p(b)]; return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
/** variables CSS del tema de Studio: barra, dock y paneles del escritorio (las apps siguen con su claro u oscuro) */
export function studioVars(s) {
  return {
    "--st-bar": s.bar, "--st-panel": s.panel, "--st-text": s.text,
    "--st-line": mix(s.panel, s.text, 0.16), "--st-hover": mix(s.panel, s.text, 0.1),
    "--win-radius": s.radius + "px", "--accent": s.accent,
  };
}
