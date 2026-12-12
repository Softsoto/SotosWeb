/* ============================================================
   Sotos — página de pruebas de la mascota (/mascota-pruebas.html)
   Controles a mano y parámetros en la dirección para capturas:
   ?congelar=1&ojos=closed&izq=6&der=-6&fle=0.6&inclinar=4&tam=1024&fondo=cuadros
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import SotoMascotPortrait, { type ControlMascota, type Interaccion } from "./SotoMascotPortrait";
import type { Fotograma } from "./capas";

const q = new URLSearchParams(location.search);
const num = (k: string, d = 0) => (q.has(k) ? Number(q.get(k)) : d);
const congelado = q.get("congelar") === "1";

declare global { interface Window { __mascota?: ControlMascota } }

function Pruebas() {
  const control = useRef<ControlMascota>(null);
  const [parpadeo, setParpadeo] = useState(!congelado);
  const [cabello, setCabello] = useState(true);
  const [inclinar, setInclinar] = useState(num("inclinar"));
  const [inter, setInter] = useState<Interaccion>("idle");
  const [estado, setEstado] = useState<Record<string, unknown>>({});
  const tam = num("tam", 420);

  useEffect(() => {
    /* siempre la versión más reciente del control (cambia cuando terminan de cargar las imágenes) */
    window.__mascota = {
      parpadear: d => control.current?.parpadear(d),
      empujar: (l, g) => control.current?.empujar(l, g),
      saludar: () => control.current?.saludar(),
      estado: () => control.current?.estado() ?? {},
    };
    if (congelado) return;
    const t = setInterval(() => control.current && setEstado(control.current.estado()), 250);
    return () => clearInterval(t);
  }, []);

  const congelar = congelado ? { coletaIzq: num("izq"), coletaDer: num("der"), flequillo: num("fle") } : null;
  const ojos = (q.get("ojos") as Fotograma | null) || null;
  const fondo = q.get("fondo") || "claro";

  const retrato = (
    <SotoMascotPortrait ref={control} tamano={tam} parpadeo={parpadeo} cabello={cabello} headTilt={inclinar}
      interaccion={inter} congelarCabello={congelar} forzarOjos={ojos} />
  );
  if (congelado) return <div className={"mp-solo mp-" + fondo}>{retrato}</div>;

  const fmt = (v: unknown) => typeof v === "number" ? v.toFixed(2) : JSON.stringify(v);
  return (
    <main className="mp">
      <section className={"mp-escena mp-" + fondo}>{retrato}</section>
      <section className="mp-panel">
        <h1>Mascota de Sotos</h1>
        <p>Animación 1 (parpadeo) y 2 (cabello).</p>
        <label><input type="checkbox" checked={parpadeo} onChange={e => setParpadeo(e.target.checked)} /> Parpadeo</label>
        <label><input type="checkbox" checked={cabello} onChange={e => setCabello(e.target.checked)} /> Cabello</label>
        <label>Inclinar cabeza: {inclinar}°
          <input type="range" min={-6} max={6} step={0.5} value={inclinar} onChange={e => setInclinar(Number(e.target.value))} /></label>
        <div className="mp-fila">
          <button onClick={() => setInclinar(-6)}>Inclinar a la izquierda</button>
          <button onClick={() => setInclinar(0)}>Centro</button>
          <button onClick={() => setInclinar(6)}>Inclinar a la derecha</button>
        </div>
        <div className="mp-fila">
          <button onClick={() => control.current?.parpadear(false)}>Parpadear</button>
          <button onClick={() => control.current?.parpadear(true)}>Parpadeo doble</button>
          <button onClick={() => control.current?.saludar()}>Saludar</button>
        </div>
        <div className="mp-fila">
          <button onClick={() => control.current?.empujar("izq", 40)}>Empujar coleta izquierda</button>
          <button onClick={() => control.current?.empujar("der", 40)}>Empujar coleta derecha</button>
        </div>
        <label>Estado
          <select value={inter} onChange={e => setInter(e.target.value as Interaccion)}>
            <option value="idle">Normal</option><option value="attentive">Atenta</option><option value="sleepy">Somnolienta</option>
          </select></label>
        <dl className="mp-estado">
          {Object.entries(estado).map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></React.Fragment>)}
        </dl>
        <p className="mp-nota">Para probar el movimiento reducido, actívalo en el sistema (Windows: Configuración → Accesibilidad → Efectos visuales → Efectos de animación).</p>
      </section>
    </main>
  );
}

const estilos = document.createElement("style");
estilos.textContent = `
:root { --fondo: #eef2f9; --tinta: #152036; --suave: #5b6880; --raya: #d6dce8; --acento: #4c8dff; }
* { box-sizing: border-box; }
html, body { margin: 0; overflow-x: clip; }
body { background: var(--fondo); color: var(--tinta); font: 15px/1.45 "Segoe UI", Inter, sans-serif; }
.mp { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px; padding: 24px; min-height: 100vh; }
.mp-escena { display: grid; place-items: center; border-radius: 16px; border: 1px solid var(--raya); }
.mp-claro { background: #fff; }
.mp-oscuro { background: #0f1626; }
.mp-cuadros { background: repeating-conic-gradient(#d9dee7 0 25%, #fff 0 50%) 0 0 / 32px 32px; }
.mp-panel { display: grid; align-content: start; gap: 12px; }
.mp-panel h1 { margin: 0; font-size: 22px; }
.mp-panel p { margin: 0; color: var(--suave); }
.mp-panel label { display: grid; gap: 4px; }
.mp-panel label:has(input[type=checkbox]) { display: flex; align-items: center; gap: 8px; }
.mp-fila { display: flex; flex-wrap: wrap; gap: 8px; }
.mp-panel button, .mp-panel select { font: inherit; padding: 7px 12px; border-radius: 8px; border: 1px solid var(--raya); background: #fff; color: var(--tinta); cursor: pointer; }
.mp-panel button:hover { border-color: var(--acento); }
.mp-panel :focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
.mp-estado { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin: 0; font: 13px Consolas, monospace; }
.mp-estado dt { color: var(--suave); }
.mp-estado dd { margin: 0; }
.mp-nota { font-size: 13px; }
.mp-solo { display: inline-block; line-height: 0; }
@media (max-width: 800px) { .mp { grid-template-columns: minmax(0, 1fr); } }
`;
document.head.appendChild(estilos);
createRoot(document.getElementById("raiz")!).render(<Pruebas />);
