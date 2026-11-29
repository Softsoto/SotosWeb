/* ============================================================
   Sotos — recorrido de bienvenida (la primera vez que una cuenta entra, y desde Ayuda → Recorrido por Sotos)
   Resalta cada parte del escritorio con un recorte de luz y una tarjeta. Teclado: → o Enter sigue, ← vuelve, Esc salta.
   Funciona en todos los temas: cada paso busca su elemento entre varios posibles y, si no está, se muestra al centro.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import ReactDOM from "react-dom";
import { Ic } from "./ui.jsx";
import { zf } from "./a11y.js";
const { useState, useEffect, useLayoutEffect, useRef } = React;

const STEPS = [
  { title: "Te damos la bienvenida a Sotos", icon: "waving_hand", text: "Tu escritorio en la nube: tus archivos, documentos, correo, fotos y apps viven aquí y te esperan en cualquier equipo. Te mostramos lo esencial en un minuto." },
  { target: '[data-app="launchpad"], .tb-start, .rail-logo', title: "Todas tus apps", icon: "apps", text: "Desde aquí abres cualquier app: documentos, hojas de cálculo, correo, calendario, juegos y las que instales desde la Tienda." },
  { target: ".dock, .taskbar", title: "Tus apps a mano", icon: "dock_to_bottom", text: "Las apps que más usas y las que tienes abiertas. Arrastra para reordenarlas; clic derecho para fijarlas o quitarlas." },
  { target: '.dock-item[data-app="files"], .desk-icon', title: "Archivos", icon: "folder", text: "Tu disco en la nube. Arrastra archivos desde tu equipo para subirlos; Ctrl+C, Ctrl+V, F2 y Supr funcionan como siempre." },
  { target: ".menubar-search", title: "Busca lo que sea", icon: "search", text: "Con Ctrl + K encuentras apps, archivos, contactos y ajustes al instante, desde cualquier lugar." },
  { target: ".notif-wrap", title: "Notificaciones y anuncios", icon: "notifications", text: "Aquí llegan los avisos: archivos que te comparten, invitaciones, recordatorios y los anuncios del equipo." },
  { title: "Clic derecho en todas partes", icon: "mouse", text: "En el escritorio, en un archivo o en una ventana: el clic derecho te muestra lo que puedes hacer ahí. Así cambias el fondo, creas carpetas o agregas widgets." },
  { title: "Hazlo tuyo", icon: "palette", action: { label: "Abrir Accesibilidad", app: "control", props: { applet: "accesibilidad" } },
    text: "En el Panel de control eliges tema, fondo y colores. En Accesibilidad ajustas el tamaño, el contraste, el doble clic, la lectura en voz alta y más." },
  { title: "¡Listo!", icon: "check_circle", text: "Puedes volver a ver este recorrido cuando quieras en Ayuda → Recorrido por Sotos." },
];
const find = (sel) => { if (!sel) return null; for (const s of sel.split(",")) { const el = [...document.querySelectorAll(s.trim())].find(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; }); if (el) return el; } return null; };

export function Recorrido({ onDone, openApp }) {
  const [i, setI] = useState(0), [box, setBox] = useState(null), card = useRef(null), [cpos, setCpos] = useState(null);
  const steps = STEPS, s = steps[i], last = i === steps.length - 1;
  // posición del elemento resaltado (en píxeles de estilo: con «Tamaño de todo» se divide por el zoom)
  useLayoutEffect(() => {
    const place = () => { const el = find(s.target); if (!el) return setBox(null); const r = el.getBoundingClientRect(), z = zf(); setBox({ x: r.left / z - 6, y: r.top / z - 6, w: r.width / z + 12, h: r.height / z + 12 }); };
    place(); window.addEventListener("resize", place); const t = setInterval(place, 400); return () => { window.removeEventListener("resize", place); clearInterval(t); };
  }, [i]);
  useLayoutEffect(() => { // la tarjeta junto al elemento, sin salirse de la pantalla
    const c = card.current; if (!c) return; const z = zf(), W = innerWidth / z, H = innerHeight / z, cw = c.offsetWidth, ch = c.offsetHeight, m = 14;
    if (!box) return setCpos({ left: (W - cw) / 2, top: (H - ch) / 2 });
    let top = box.y + box.h + m; if (top + ch > H - m) top = box.y - ch - m; if (top < m) top = Math.min(H - ch - m, Math.max(m, box.y));
    let left = box.x + box.w / 2 - cw / 2; if (top === box.y || (top > box.y && top < box.y + box.h)) left = box.x + box.w + m > W - cw ? box.x - cw - m : box.x + box.w + m;
    setCpos({ left: Math.max(m, Math.min(W - cw - m, left)), top: Math.max(m, Math.min(H - ch - m, top)) });
  }, [box, i]);
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") { e.preventDefault(); onDone(); } else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); last ? onDone() : setI(x => x + 1); } else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); setI(x => x - 1); } };
    document.addEventListener("keydown", k, true); return () => document.removeEventListener("keydown", k, true);
  }, [i, last]);
  useEffect(() => { card.current?.querySelector(".recorrido-next")?.focus(); }, [i]);
  return ReactDOM.createPortal(<div className="recorrido" role="dialog" aria-modal="true" aria-labelledby="recorrido-titulo">
    {box ? <div className="recorrido-hueco" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} /> : <div className="recorrido-velo" />}
    <div ref={card} className="recorrido-card" style={cpos ? { left: cpos.left, top: cpos.top } : { visibility: "hidden" }}>
      <div className="recorrido-head"><span className="recorrido-ico"><Ic name={s.icon} size={22} /></span><h2 id="recorrido-titulo">{s.title}</h2></div>
      <p>{s.text}</p>
      {s.action && <button className="tb-btn" onClick={() => { onDone(); openApp(s.action.app, { ...s.action.props, nonce: Date.now() }); }}><Ic name="open_in_new" size={16} /> {s.action.label}</button>}
      <div className="recorrido-foot">
        <div className="recorrido-dots" aria-label={`Paso ${i + 1} de ${steps.length}`}>{steps.map((_, j) => <span key={j} className={j === i ? "on" : ""} />)}</div>
        {!last && <button className="tb-btn recorrido-skip" onClick={onDone}>Saltar</button>}
        {i > 0 && <button className="tb-btn" onClick={() => setI(x => x - 1)}>Atrás</button>}
        <button className="tb-btn primary recorrido-next" onClick={() => last ? onDone() : setI(x => x + 1)}>{last ? "Empezar" : i === 0 ? "Comenzar" : "Siguiente"}</button>
      </div>
    </div>
  </div>, document.getElementById("os") || document.body);
}
