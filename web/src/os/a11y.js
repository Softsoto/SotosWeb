/* ============================================================
   Sotos — accesibilidad
   Se aplica al <html> (atributos data-a11y-* y variables CSS) y con unos pocos oyentes globales.
   Lo que una página web NO puede cambiar (la velocidad del mouse, la repetición de teclas del sistema) no se
   finge: aquí está lo que Sotos sí controla — doble clic, puntero, foco, teclas especiales, lectura en voz
   alta, texto, contraste, movimiento, colores, avisos y comodidad.
   © 2026 Sebastian Sotomontes
   ============================================================ */
export const A11Y_DEFAULTS = {
  // puntero
  dblclickMs: 0,          // 0 = el del sistema; si no, Sotos detecta el doble clic con este tiempo (ms)
  singleClick: false,     // abrir archivos e íconos con un solo clic
  cursorSize: "normal",   // normal | grande | enorme
  cursorColor: "negro",   // negro | blanco
  clickRing: false,       // anillo al hacer clic
  bigTargets: false,      // botones y áreas de clic más grandes
  // teclado
  focusRing: false,       // foco siempre bien visible
  stickyKeys: false,      // Ctrl, Alt y Mayús se quedan presionadas hasta la siguiente tecla
  // visión
  scale: 100,             // tamaño de todo (%)
  contrast: false,        // alto contraste
  underline: false,       // subrayar enlaces
  textSpacing: false,     // más espacio entre letras y líneas
  colorFilter: "none",    // none | grises | protan | deutan | tritan | invertir
  // movimiento y transparencias
  reduceMotion: false,
  reduceTransparency: false,
  // lectura y avisos
  speak: false,           // Ctrl+Alt+L lee en voz alta el texto seleccionado
  speakRate: 1,
  toastSecs: 0,           // 0 = lo normal; si no, los avisos duran estos segundos
  visualAlerts: false,    // destello en pantalla cuando hay un aviso de error o un sonido
  // comodidad
  nightLight: 0,          // 0..60: luz cálida para la noche
};
let cur = { ...A11Y_DEFAULTS };
export const a11y = () => cur;

/* ---------- filtros de color (matrices para daltonismo, con SVG) ---------- */
const MATRIX = {
  protan: "0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0",
  deutan: "0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0",
  tritan: "0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0",
};
function ensureSvg() {
  if (document.getElementById("sotos-a11y-svg")) return;
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.id = "sotos-a11y-svg"; s.setAttribute("aria-hidden", "true");
  s.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  s.innerHTML = Object.entries(MATRIX).map(([k, m]) => `<filter id="sotos-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${m}"/></filter>`).join("");
  document.body.appendChild(s);
}
/* ---------- punteros dibujados (SVG propio, en negro o blanco con borde) ---------- */
function cursorUrl(kind, px, color) {
  const fill = color === "blanco" ? "#fff" : "#111", edge = color === "blanco" ? "#111" : "#fff";
  const arrow = `<path d="M3 2 L3 26 L9 20 L13.5 30 L17.5 28.3 L13 18.5 L21 18.5 Z" fill="${fill}" stroke="${edge}" stroke-width="1.8" stroke-linejoin="round"/>`;
  const hand = `<path d="M11 3.5c1.4 0 2.4 1 2.4 2.4v8.3l1-.2V11c0-1.3 1-2.3 2.3-2.3s2.3 1 2.3 2.3v3.4l1-.1V12.7c0-1.3 1-2.2 2.2-2.2s2.2 1 2.2 2.2v3l.8-.1c1.3 0 2.3 1 2.3 2.3v4.6c0 4.8-3.6 8.5-8.4 8.5h-2c-2.7 0-4.5-1.1-6.1-3.2L5 21.6c-.8-1-.6-2.4.4-3.1.9-.7 2.2-.6 3 .2l.2.2V5.9c0-1.4 1-2.4 2.4-2.4z" fill="${fill}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32">${kind === "hand" ? hand : arrow}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${kind === "hand" ? Math.round(px * 0.34) : Math.round(px * 0.09)} ${Math.round(px * 0.06)}`;
}

/** aplica los ajustes (se llama al arrancar y cada vez que cambian) */
export function applyA11y(raw) {
  cur = { ...A11Y_DEFAULTS, ...(raw || {}) };
  const r = document.documentElement, set = (k, on) => on ? r.setAttribute("data-a11y-" + k, typeof on === "string" ? on : "1") : r.removeAttribute("data-a11y-" + k);
  set("contrast", cur.contrast); set("underline", cur.underline); set("spacing", cur.textSpacing); set("motion", cur.reduceMotion && "off");
  set("solid", cur.reduceTransparency); set("focus", cur.focusRing); set("big", cur.bigTargets);
  // tamaño de todo: zoom del escritorio
  const z = Math.max(80, Math.min(175, Number(cur.scale) || 100));
  if (z === 100) r.style.removeProperty("zoom"); else r.style.setProperty("zoom", String(z / 100));
  // filtros de color
  let filter = "";
  if (cur.colorFilter === "grises") filter = "grayscale(1)"; else if (cur.colorFilter === "invertir") filter = "invert(1) hue-rotate(180deg)";
  else if (MATRIX[cur.colorFilter]) { ensureSvg(); filter = `url(#sotos-${cur.colorFilter})`; }
  if (filter) r.style.setProperty("filter", filter); else r.style.removeProperty("filter");
  // puntero
  if (cur.cursorSize !== "normal" || cur.cursorColor === "blanco") {
    const px = cur.cursorSize === "enorme" ? 64 : cur.cursorSize === "grande" ? 44 : 30;
    r.style.setProperty("--a11y-cursor", cursorUrl("arrow", px, cur.cursorColor) + ", default");
    r.style.setProperty("--a11y-cursor-hand", cursorUrl("hand", px, cur.cursorColor) + ", pointer");
    set("cursor", true);
  } else { set("cursor", false); r.style.removeProperty("--a11y-cursor"); r.style.removeProperty("--a11y-cursor-hand"); }
  // luz nocturna
  let night = document.getElementById("sotos-a11y-night");
  if (cur.nightLight > 0) {
    if (!night) { night = document.createElement("div"); night.id = "sotos-a11y-night"; night.setAttribute("aria-hidden", "true"); document.body.appendChild(night); }
    night.style.opacity = String(Math.min(60, cur.nightLight) / 100);
  } else night?.remove();
  installListeners();
}

/* ---------- oyentes globales (se instalan una sola vez y consultan los ajustes vigentes) ---------- */
const OPENABLE = ".file-cell, .file-row, .desk-icon";
let installed = false, lastClick = { t: 0, el: null }, latched = { ctrlKey: false, altKey: false, shiftKey: false };
function installListeners() {
  if (installed) return; installed = true;
  // doble clic con el tiempo elegido / abrir con un clic
  document.addEventListener("dblclick", (e) => {
    if (!e.isTrusted || !(cur.dblclickMs > 0 || cur.singleClick)) return;
    if (e.target.closest?.(OPENABLE)) { e.stopPropagation(); e.preventDefault(); } // el de Sotos manda: no abrir dos veces
  }, true);
  document.addEventListener("click", (e) => {
    if (e.button !== 0) return;
    const item = e.target.closest?.(OPENABLE);
    if (cur.clickRing) ring(e.clientX, e.clientY);
    if (!item || e.target.closest("input, textarea, [contenteditable='true']")) return;
    if (cur.singleClick && !e.ctrlKey && !e.shiftKey && !e.metaKey) { fireOpen(item, e); return; }
    if (cur.dblclickMs > 0) {
      const now = performance.now();
      if (lastClick.el === item && now - lastClick.t <= cur.dblclickMs) { lastClick = { t: 0, el: null }; fireOpen(item, e); }
      else lastClick = { t: now, el: item };
    }
  }, true);
  document.addEventListener("pointerdown", (e) => { if (cur.clickRing && e.pointerType !== "mouse") ring(e.clientX, e.clientY); }, true);
  // teclas especiales: una pulsación sola de Ctrl/Alt/Mayús queda «presionada» para la siguiente tecla (atajos de Sotos)
  document.addEventListener("keydown", (e) => {
    if (cur.speak && e.ctrlKey && e.altKey && (e.key === "l" || e.key === "L")) { e.preventDefault(); speakSelection(); return; }
    if (!cur.stickyKeys || !e.isTrusted) return;
    const mod = { Control: "ctrlKey", Alt: "altKey", Shift: "shiftKey" }[e.key];
    if (mod) { latched[mod] = !latched[mod]; badge(); return; }
    if (latched.ctrlKey || latched.altKey || latched.shiftKey) {
      const extra = { ...latched }; latched = { ctrlKey: false, altKey: false, shiftKey: false }; badge();
      if ((extra.ctrlKey && !e.ctrlKey) || (extra.altKey && !e.altKey) || (extra.shiftKey && !e.shiftKey)) {
        e.preventDefault(); e.stopImmediatePropagation();
        const ev = new KeyboardEvent("keydown", { key: e.key, code: e.code, bubbles: true, cancelable: true, ctrlKey: e.ctrlKey || extra.ctrlKey, altKey: e.altKey || extra.altKey, shiftKey: e.shiftKey || extra.shiftKey, metaKey: e.metaKey });
        (document.activeElement || document.body).dispatchEvent(ev);
      }
    }
  }, true);
}
function fireOpen(item, e) { item.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, view: window })); }
function ring(x, y) {
  const d = document.createElement("div"); d.className = "a11y-ring"; d.style.left = x + "px"; d.style.top = y + "px";
  document.body.appendChild(d); setTimeout(() => d.remove(), 600);
}
function badge() {
  let b = document.getElementById("sotos-a11y-keys"); const on = Object.entries(latched).filter(([, v]) => v).map(([k]) => ({ ctrlKey: "Ctrl", altKey: "Alt", shiftKey: "Mayús" })[k]);
  if (!on.length) { b?.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "sotos-a11y-keys"; b.setAttribute("role", "status"); document.body.appendChild(b); }
  b.textContent = on.join(" + ") + " + …";
}
/* ---------- lectura en voz alta ---------- */
export function speak(text) {
  try {
    if (!("speechSynthesis" in window) || !text) return false;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text).slice(0, 4000));
    const lang = document.documentElement.lang || "es"; u.lang = lang.startsWith("en") ? "en-US" : "es-ES"; u.rate = Number(cur.speakRate) || 1;
    const v = speechSynthesis.getVoices().find(x => x.lang?.toLowerCase().startsWith(u.lang.slice(0, 2))); if (v) u.voice = v;
    speechSynthesis.speak(u); return true;
  } catch { return false; }
}
export const speakSelection = () => speak(String(getSelection?.() || "").trim() || document.activeElement?.getAttribute?.("aria-label") || "No hay texto seleccionado");
export const stopSpeaking = () => { try { speechSynthesis.cancel(); } catch {} };
/* ---------- avisos ---------- */
export const toastMs = (error) => cur.toastSecs > 0 ? cur.toastSecs * 1000 : (error ? 6000 : 3200);
export function flash() {
  if (!cur.visualAlerts) return;
  const d = document.createElement("div"); d.className = "a11y-flash"; d.setAttribute("aria-hidden", "true"); document.body.appendChild(d); setTimeout(() => d.remove(), 500);
}
export const motionReduced = () => cur.reduceMotion;
/** factor de «Tamaño de todo»: el puntero y getBoundingClientRect van en píxeles de pantalla; left/top/width de los estilos,
   en píxeles ampliados. Lo que lleva el puntero a un estilo se divide por esto. */
export const zf = () => Math.max(0.8, Math.min(1.75, (Number(cur.scale) || 100) / 100));
