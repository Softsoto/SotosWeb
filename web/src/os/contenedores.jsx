/* ============================================================
   Sotos — Contenedores: los contenedores de Docker de este servidor (solo administradores)
   Se ven todos; solo se pueden encender, apagar, reiniciar y leer los que instaló Sotos
   (documentos, diagramas, Jellyfin, Immich). Los demás son de otros programas del equipo
   (o el propio Sotos) y se dejan quietos a propósito: un clic aquí no debe tumbar nada ajeno.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast, Modal } from "./ui.jsx";
import { api } from "./api.js";
import "./utilidades.css";
const { useState, useEffect, useRef } = React;

const ESTADOS = { running: ["Encendido", "ok"], exited: ["Apagado", ""], created: ["Creado", ""], paused: ["En pausa", "warn"], restarting: ["Reiniciando", "warn"], dead: ["Con fallas", "bad"], removing: ["Quitándose", "warn"] };
const SERVICIO = [[/-docs$/, "Documentos (ONLYOFFICE)"], [/-drawio$/, "Diagramas (draw.io)"], [/-jellyfin$/, "Cine (Jellyfin)"], [/^immich_/, "Fotos (Immich)"]];
export const servicioDe = (name) => SERVICIO.find(([re]) => re.test(name))?.[1] || null;

export function ContenedoresApp() {
  const [d, setD] = useState(null), [err, setErr] = useState(null), [busy, setBusy] = useState({}), [logs, setLogs] = useState(null);
  const [verAjenos, setVerAjenos] = useState(true), [pide, setPide] = useState(null);
  const confirmar = (title, text) => new Promise(ok => setPide({ title, text, ok: (v) => { setPide(null); ok(v); } }));
  const timer = useRef(0);
  const load = () => api("GET", "contenedores").then(x => { setD(x); setErr(null); }).catch(e => setErr(e.message));
  useEffect(() => { load(); timer.current = setInterval(() => { if (!document.hidden) load(); }, 10000); return () => clearInterval(timer.current); }, []);
  const accion = async (c, a) => {
    const txt = { start: "encender", stop: "apagar", restart: "reiniciar" }[a];
    if (a !== "start" && !(await confirmar(`¿${txt[0].toUpperCase() + txt.slice(1)} «${c.name}»?`, `${servicioDe(c.name) || "Este servicio"} dejará de responder ${a === "stop" ? "hasta que lo vuelvas a encender" : "unos segundos"} para todas las personas.`))) return;
    setBusy(b => ({ ...b, [c.name]: a }));
    try { await api("POST", `contenedores/${encodeURIComponent(c.name)}/${a}`); toast(`«${c.name}»: listo`, { icon: "deployed_code" }); await load(); }
    catch (e) { toast(e.message, { error: true }); }
    setBusy(b => { const n = { ...b }; delete n[c.name]; return n; });
  };
  const verRegistro = async (c) => {
    setLogs({ name: c.name, lines: null });
    try { const r = await api("GET", `contenedores/${encodeURIComponent(c.name)}/registro?lineas=300`); setLogs({ name: c.name, lines: r.lines }); }
    catch (e) { setLogs({ name: c.name, error: e.message }); }
  };

  if (err && !d) return <div className="ut-app"><div className="ut-empty"><Ic name="error" size={40} /><b>No se pudo consultar</b><p>{err}</p><button className="tb-btn" onClick={load}>Reintentar</button></div></div>;
  if (!d) return <div className="ut-app"><div className="ut-empty"><p>Consultando Docker…</p></div></div>;
  if (d.mode === "cerrado") return <div className="ut-app"><div className="ut-empty"><Ic name="lock" size={40} /><b>Docker está cerrado para Sotos</b><p>Este servidor está configurado para que Sotos no use Docker (SOTOS_DOCKER=off). Así se deja a propósito en equipos compartidos.</p></div></div>;
  if (d.mode === "mal-configurado") return <div className="ut-app"><div className="ut-empty"><Ic name="warning" size={40} /><b>La configuración de Docker no es válida</b><p>{d.error}</p></div></div>;
  if (d.error) return <div className="ut-app"><div className="ut-empty"><Ic name="deployed_code" size={40} /><b>{d.error}</b><p>Los servicios opcionales (documentos, diagramas, Jellyfin, Immich) se instalan con Docker desde Ajustes › Servicios.</p><button className="tb-btn" onClick={load}>Reintentar</button></div></div>;
  const propios = d.items.filter(c => c.managed), ajenos = d.items.filter(c => !c.managed);
  const fila = (c) => {
    const [et, cls] = ESTADOS[c.state] || [c.state, ""], b = busy[c.name], on = c.state === "running";
    return <div key={c.id || c.name} className="ut-ctr">
      <div className="ut-grow"><div className="ut-ctr-h"><b>{c.name}</b><span className={"ut-pill " + cls}>{b ? "…" : et}</span></div>
        <small>{servicioDe(c.name) ? servicioDe(c.name) + " · " : ""}{c.image}</small>
        <small className="ut-dim">{c.status}{on && c.cpu ? ` · CPU ${c.cpu} · memoria ${c.mem}` : ""}</small></div>
      {c.managed ? <div className="ut-ctr-act">
        {on ? <><button className="tb-btn" disabled={!!b} onClick={() => accion(c, "restart")} title="Reiniciar"><Ic name="restart_alt" size={18} /><span className="ut-lbl">Reiniciar</span></button>
          <button className="tb-btn" disabled={!!b} onClick={() => accion(c, "stop")} title="Apagar"><Ic name="stop" size={18} /><span className="ut-lbl">Apagar</span></button></>
          : <button className="tb-btn" disabled={!!b} onClick={() => accion(c, "start")} title="Encender"><Ic name="play_arrow" size={18} /><span className="ut-lbl">Encender</span></button>}
        <button className="tb-btn" onClick={() => verRegistro(c)} title="Registro"><Ic name="article" size={18} /><span className="ut-lbl">Registro</span></button>
      </div> : <span className="ut-dim ut-lbl" title="No lo instaló Sotos: se puede ver, pero no se maneja desde aquí">Solo lectura</span>}
    </div>;
  };
  return <div className="ut-app"><div className="ut-scroll"><div className="ut-col">
    <section className="ut-card"><div className="ut-row"><h3 className="ut-grow">Instalados por Sotos</h3><span className="ut-dim">{d.mode === "ayudante" ? "Por el ayudante de Docker" : "Docker directo"}</span><button className="tb-btn" onClick={load} title="Actualizar"><Ic name="refresh" size={18} /></button></div>
      {propios.length ? <div className="ut-list">{propios.map(fila)}</div> : <p className="ut-dim">Sotos aún no ha instalado servicios con Docker. Se instalan desde Ajustes › Servicios.</p>}
    </section>
    {ajenos.length > 0 && <section className="ut-card"><div className="ut-row"><h3 className="ut-grow">Otros contenedores del equipo</h3><button className="tb-btn" onClick={() => setVerAjenos(v => !v)}>{verAjenos ? "Ocultar" : `Mostrar (${ajenos.length})`}</button></div>
      {verAjenos && <><p className="ut-dim">Son de otros programas (o del propio Sotos, si corre en Docker). Sotos no los toca.</p><div className="ut-list">{ajenos.map(fila)}</div></>}
    </section>}
    {pide && <Modal title={pide.title} icon="warning" onClose={() => pide.ok(false)} width={420} actions={<><button className="tb-btn" onClick={() => pide.ok(false)}>Cancelar</button><button className="tb-btn primary" autoFocus onClick={() => pide.ok(true)}>Sí, hacerlo</button></>}><p className="ut-dim">{pide.text}</p></Modal>}
    {logs && <Modal title={"Registro de " + logs.name} icon="article" onClose={() => setLogs(null)} width={760}>
      {logs.error ? <p className="ut-bad">{logs.error}</p> : !logs.lines ? <p className="ut-dim">Cargando…</p>
        : <pre className="ut-logs">{logs.lines.length ? logs.lines.join("\n") : "(vacío)"}</pre>}
    </Modal>}
  </div></div></div>;
}
