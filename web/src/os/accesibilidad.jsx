/* ============================================================
   Sotos — Panel de control → Accesibilidad
   Puntero, teclado, visión, lectura y avisos, y comodidad. Cada opción se aplica al instante
   (a11y.js) y se guarda con los demás ajustes de la cuenta.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import { Row, Segmented } from "./apps4.jsx";
import { A11Y_DEFAULTS, speak, stopSpeaking } from "./a11y.js";
const { useState, useRef } = React;

const YN = [{ v: "n", label: "No" }, { v: "y", label: "Sí" }];
const Head = ({ icon, title, sub }) => <div className="a11y-head"><Ic name={icon} size={22} /><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div></div>;
const SHORTCUTS = [
  ["Ctrl + K  /  Ctrl + Espacio", "Buscar apps y archivos"], ["Ctrl + C, Ctrl + X, Ctrl + V", "Copiar, cortar y pegar archivos"],
  ["Supr  /  F2  /  Enter", "Papelera, renombrar, abrir"], ["Ctrl + A", "Seleccionar todo"], ["Ctrl + S", "Guardar ya (en los editores)"],
  ["Tab  /  Mayús + Tab", "Pasar de un control al siguiente o al anterior"], ["Ctrl + Alt + L", "Leer en voz alta lo seleccionado (si lo activas abajo)"],
  ["Esc", "Cerrar menús y diálogos"],
];

export function Accesibilidad({ settings, update }) {
  const a = { ...A11Y_DEFAULTS, ...(settings.a11y || {}) };
  const latest = useRef(a); latest.current = a; // dos cambios seguidos no se pisan
  const set = (k, v) => { const n = { ...latest.current, [k]: v }; latest.current = n; update("a11y", n); };
  const yn = (k) => <Segmented value={a[k] ? "y" : "n"} onChange={v => set(k, v === "y")} options={YN} />;
  const [probe, setProbe] = useState(null), [t0, setT0] = useState(0);
  const tryDouble = () => { const now = performance.now(); if (now - t0 < (a.dblclickMs || 500)) { setProbe("ok"); setT0(0); setTimeout(() => setProbe(null), 1500); } else setT0(now); };
  const changed = Object.keys(A11Y_DEFAULTS).some(k => JSON.stringify(a[k]) !== JSON.stringify(A11Y_DEFAULTS[k]));
  return <div className="a11y">
    <h2 className="cp-h">Accesibilidad</h2>
    <p className="cp-sub-h">Haz que Sotos se adapte a ti: el puntero, el teclado, lo que ves y cómo te avisa. Todo se aplica al instante y se guarda con tu cuenta.</p>

    <Head icon="mouse" title="Puntero" sub="La velocidad del mouse la decide tu sistema operativo; aquí ajustas cómo responde Sotos." />
    <Row label="Velocidad del doble clic" desc="Cuánto tiempo puede pasar entre los dos clics para abrir un archivo o un ícono">
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Segmented value={String(a.dblclickMs)} onChange={v => set("dblclickMs", Number(v))} options={[{ v: "0", label: "La del sistema" }, { v: "350", label: "Rápida" }, { v: "600", label: "Media" }, { v: "900", label: "Lenta" }]} />
        <button className={"a11y-probe" + (probe ? " ok" : "")} onClick={tryDouble} title="Haz doble clic aquí para probar"><Ic name={probe ? "folder_open" : "folder"} size={26} /><span>{probe ? "¡Abierta!" : "Prueba aquí"}</span></button>
      </div>
    </Row>
    <Row label="Abrir con un solo clic" desc="Archivos, carpetas e íconos del escritorio se abren con un clic (Ctrl o Mayús + clic siguen seleccionando)">{yn("singleClick")}</Row>
    <Row label="Tamaño del puntero"><Segmented value={a.cursorSize} onChange={v => set("cursorSize", v)} options={[{ v: "normal", label: "Normal" }, { v: "grande", label: "Grande" }, { v: "enorme", label: "Muy grande" }]} /></Row>
    <Row label="Color del puntero"><Segmented value={a.cursorColor} onChange={v => set("cursorColor", v)} options={[{ v: "negro", label: "Negro" }, { v: "blanco", label: "Blanco" }]} /></Row>
    <Row label="Mostrar dónde haces clic" desc="Un anillo aparece en cada clic o toque">{yn("clickRing")}</Row>
    <Row label="Botones más grandes" desc="Más fáciles de acertar con el puntero o con el dedo">{yn("bigTargets")}</Row>

    <Head icon="keyboard" title="Teclado" />
    <Row label="Resaltar siempre el foco" desc="Un borde grueso en el botón o campo donde estás al usar Tab">{yn("focusRing")}</Row>
    <Row label="Teclas especiales" desc="Pulsa Ctrl, Alt o Mayús una vez y queda presionada para la tecla siguiente: así los atajos se hacen con una sola mano">{yn("stickyKeys")}</Row>
    <div className="a11y-keys">{SHORTCUTS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}</div>

    <Head icon="visibility" title="Visión" />
    <Row label="Tamaño de todo" desc="Texto, ventanas e íconos a la vez">
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <input type="range" min="80" max="175" step="5" value={a.scale} onChange={e => set("scale", Number(e.target.value))} aria-label="Tamaño de todo" style={{ width: 200 }} />
        <b style={{ minWidth: 46 }}>{a.scale} %</b>{a.scale !== 100 && <button className="tb-btn" onClick={() => set("scale", 100)}>100 %</button>}
      </div>
    </Row>
    <Row label="Alto contraste" desc="Fondos sólidos, texto puro y bordes marcados (en tema claro u oscuro)">{yn("contrast")}</Row>
    <Row label="Filtro de color" desc="Para distinguir mejor los colores">
      <select className="sc-input" value={a.colorFilter} onChange={e => set("colorFilter", e.target.value)} style={{ margin: 0, width: 260 }}>
        <option value="none">Ninguno</option><option value="protan">Rojo débil (protanopía)</option><option value="deutan">Verde débil (deuteranopía)</option>
        <option value="tritan">Azul débil (tritanopía)</option><option value="grises">Escala de grises</option><option value="invertir">Invertir colores</option>
      </select>
    </Row>
    <Row label="Subrayar los enlaces">{yn("underline")}</Row>
    <Row label="Más espacio entre letras" desc="Ayuda a leer, por ejemplo con dislexia">{yn("textSpacing")}</Row>
    <Row label="Reducir el movimiento" desc="Sin animaciones al abrir, cerrar o minimizar ventanas">{yn("reduceMotion")}</Row>
    <Row label="Quitar transparencias" desc="Barras y menús sólidos, sin desenfoque">{yn("reduceTransparency")}</Row>

    <Head icon="record_voice_over" title="Lectura y avisos" />
    <Row label="Leer en voz alta" desc="Selecciona un texto y pulsa Ctrl + Alt + L. Usa la voz de tu navegador">
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{yn("speak")}
        <Segmented value={String(a.speakRate)} onChange={v => set("speakRate", Number(v))} options={[{ v: "0.8", label: "Despacio" }, { v: "1", label: "Normal" }, { v: "1.3", label: "Rápido" }]} />
        <button className="tb-btn" onClick={() => { if (!speak("Hola. Así suena la lectura en voz alta de Sotos.")) toast("Este navegador no puede leer en voz alta", { error: true }); }}><Ic name="volume_up" size={16} /> Probar</button>
        <button className="tb-btn" onClick={stopSpeaking}><Ic name="stop" size={16} /> Parar</button></div>
    </Row>
    <Row label="Duración de los avisos" desc="Cuánto tiempo quedan en pantalla los mensajes de Sotos">
      <Segmented value={String(a.toastSecs)} onChange={v => set("toastSecs", Number(v))} options={[{ v: "0", label: "Normal" }, { v: "8", label: "8 s" }, { v: "15", label: "15 s" }, { v: "30", label: "30 s" }]} />
    </Row>
    <Row label="Avisos visuales" desc="Un destello en el borde de la pantalla cuando Sotos avisa de un error (por si no oyes el sonido)">{yn("visualAlerts")}</Row>

    <Head icon="nightlight" title="Comodidad" />
    <Row label="Luz nocturna" desc="Colores más cálidos para descansar la vista de noche">
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <input type="range" min="0" max="60" step="5" value={a.nightLight} onChange={e => set("nightLight", Number(e.target.value))} aria-label="Luz nocturna" style={{ width: 200 }} />
        <b style={{ minWidth: 70 }}>{a.nightLight ? a.nightLight + " %" : "Apagada"}</b></div>
    </Row>

    <div style={{ marginTop: 18, display: "flex", gap: 8, flexWrap: "wrap" }}><button className="tb-btn" onClick={() => window.dispatchEvent(new Event("sotos-tour"))}><Ic name="help" size={16} /> Ver el recorrido de bienvenida</button><button className="tb-btn" disabled={!changed} onClick={() => { update("a11y", { ...A11Y_DEFAULTS }); toast("Accesibilidad como al principio", { icon: "restart_alt" }); }}><Ic name="restart_alt" size={16} /> Volver a lo de siempre</button></div>
  </div>;
}
