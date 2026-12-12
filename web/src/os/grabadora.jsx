/* ============================================================
   Sotos — Grabadora de voz: graba con el micrófono y guarda en Archivos › Grabaciones
   Todo pasa en el navegador (MediaRecorder): el audio no sale del equipo hasta que se guarda en tu nube.
   Pausa, nivel de entrada, nombre antes de guardar y lista de lo grabado con reproductor.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import * as vfs from "./vfs.js";
import { fmtSize } from "./vfs.js";
import { formatoGrabacion, reloj, nombrePorDefecto, nombreArchivo } from "./utilidades.js";
import "./utilidades.css";
const { useState, useRef, useEffect } = React;

const CARPETA = "Grabaciones";
function carpeta() {
  const root = vfs.node(vfs.ROOT); const f = (root?.children || []).find(c => c.type === "folder" && c.name === CARPETA);
  return f ? f.id : vfs.mkdir(vfs.ROOT, CARPETA);
}

export function GrabadoraApp() {
  const [estado, setEstado] = useState("listo"); // listo | grabando | pausa | revisar
  const [seg, setSeg] = useState(0), [nivel, setNivel] = useState(0), [toma, setToma] = useState(null), [nombre, setNombre] = useState("");
  const [guardando, setGuardando] = useState(false), [sonando, setSonando] = useState(null);
  const rec = useRef(null), stream = useRef(null), partes = useRef([]), ctx = useRef(null), raf = useRef(0), t0 = useRef(0), acum = useRef(0), tickT = useRef(0);
  const fmt = formatoGrabacion();
  const lista = vfs.useVfs(() => { const root = vfs.node(vfs.ROOT); const f = (root?.children || []).find(c => c.type === "folder" && c.name === CARPETA); return f ? [...f.children].filter(c => c.type === "audio").sort((a, b) => b.ctime - a.ctime) : []; });
  const soltar = () => { cancelAnimationFrame(raf.current); clearInterval(tickT.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; ctx.current?.close().catch(() => {}); ctx.current = null; setNivel(0); };
  const tomaRef = useRef(null); tomaRef.current = toma;
  useEffect(() => () => { if (rec.current) rec.current.onstop = null; try { rec.current?.state !== "inactive" && rec.current?.stop(); } catch {} soltar(); if (tomaRef.current) URL.revokeObjectURL(tomaRef.current.url); }, []);
  // no cerrar la ventana con una grabación sin guardar
  useEffect(() => { if (estado === "listo") return; const h = (e) => { e.preventDefault(); e.returnValue = ""; }; window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, [estado]);

  const empezar = async () => {
    if (!fmt) return toast("Este navegador no puede grabar audio", { error: true });
    if (!window.isSecureContext) return toast("El micrófono solo funciona entrando a Sotos con HTTPS o desde el mismo equipo", { error: true });
    try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { return toast(e.name === "NotAllowedError" ? "No diste permiso para el micrófono (puedes darlo en el candado de la barra de direcciones)" : e.name === "NotFoundError" ? "No se encontró un micrófono" : "No se pudo abrir el micrófono: " + e.message, { error: true }); }
    partes.current = []; acum.current = 0; t0.current = performance.now(); setSeg(0);
    const r = new MediaRecorder(stream.current, { mimeType: fmt.mime, audioBitsPerSecond: 96000 }); rec.current = r;
    r.ondataavailable = (e) => { if (e.data.size) partes.current.push(e.data); };
    r.onstop = () => {
      soltar();
      const blob = new Blob(partes.current, { type: fmt.mime.split(";")[0] }); partes.current = [];
      if (!blob.size) { setEstado("listo"); return toast("La grabación quedó vacía", { error: true }); }
      setToma({ blob, url: URL.createObjectURL(blob), seg: acum.current }); setNombre(nombrePorDefecto()); setEstado("revisar");
    };
    r.start(1000);
    // medidor de nivel (raíz del promedio de cuadrados, suavizado)
    try {
      ctx.current = new AudioContext(); const an = ctx.current.createAnalyser(); an.fftSize = 1024; ctx.current.createMediaStreamSource(stream.current).connect(an);
      const d = new Float32Array(an.fftSize); let suave = 0;
      const loop = () => { an.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; suave = Math.max(Math.sqrt(s / d.length) * 3, suave * 0.9); setNivel(Math.min(1, suave)); raf.current = requestAnimationFrame(loop); };
      loop();
    } catch {}
    tickT.current = setInterval(() => setSeg(acum.current + (rec.current?.state === "recording" ? (performance.now() - t0.current) / 1000 : 0)), 250);
    setEstado("grabando");
  };
  const pausa = () => { const r = rec.current; if (!r) return; if (r.state === "recording") { r.pause(); acum.current += (performance.now() - t0.current) / 1000; setEstado("pausa"); } else if (r.state === "paused") { r.resume(); t0.current = performance.now(); setEstado("grabando"); } };
  const parar = () => { const r = rec.current; if (!r || r.state === "inactive") return; if (r.state === "recording") acum.current += (performance.now() - t0.current) / 1000; r.stop(); };
  const descartar = () => { if (toma) URL.revokeObjectURL(toma.url); setToma(null); setEstado("listo"); setSeg(0); };
  const guardar = async () => {
    if (!toma) return; setGuardando(true);
    try {
      const id = await vfs.create(carpeta(), nombreArchivo(nombre, fmt.ext), toma.blob);
      toast(`Guardada en ${CARPETA}: «${vfs.node(id)?.name}»`, { icon: "mic" });
      URL.revokeObjectURL(toma.url); setToma(null); setEstado("listo"); setSeg(0);
    } catch (e) { toast("No se pudo guardar: " + e.message, { error: true }); }
    setGuardando(false);
  };
  const oir = async (n) => { try { setSonando({ id: n.id, url: await vfs.objectUrl(n.id) }); } catch (e) { toast(e.message, { error: true }); } };

  return <div className="ut-app"><div className="ut-scroll"><div className="ut-col">
    <section className="ut-card ut-rec">
      <div className={"ut-rec-time" + (estado === "grabando" ? " on" : "")} aria-live="polite">{reloj(estado === "revisar" ? toma?.seg || 0 : seg)}</div>
      <div className="ut-meter" aria-hidden="true"><i style={{ transform: `scaleX(${estado === "grabando" ? Math.max(0.02, nivel) : 0.02})` }} /></div>
      {estado === "revisar" ? <>
        <audio className="ut-audio" controls src={toma.url} />
        <label className="ut-field">Nombre<input className="sc-input" value={nombre} onChange={e => setNombre(e.target.value)} maxLength={120} onKeyDown={e => e.key === "Enter" && guardar()} /></label>
        <div className="ut-row ut-center"><button className="tb-btn" onClick={descartar} disabled={guardando}><Ic name="delete" size={18} /> Descartar</button>
          <button className="tb-btn primary" onClick={guardar} disabled={guardando}><Ic name="save" size={18} /> {guardando ? "Guardando…" : "Guardar"}</button></div>
        <p className="ut-dim ut-center">{fmtSize(toma.blob.size)} · se guarda en Archivos › {CARPETA}</p>
      </> : <div className="ut-row ut-center">
        {estado === "listo" ? <button className="ut-recbtn" onClick={empezar} aria-label="Grabar"><span /></button> : <>
          <button className="tb-btn" onClick={pausa}><Ic name={estado === "pausa" ? "play_arrow" : "pause"} size={18} /> {estado === "pausa" ? "Seguir" : "Pausa"}</button>
          <button className="ut-recbtn stop" onClick={parar} aria-label="Detener"><span /></button></>}
      </div>}
      {estado === "listo" && <p className="ut-dim ut-center">{fmt ? "Toca el botón para grabar. El navegador te pedirá permiso para el micrófono la primera vez." : "Este navegador no puede grabar audio."}</p>}
      {estado === "pausa" && <p className="ut-dim ut-center">En pausa</p>}
    </section>
    <section className="ut-card"><h3>Grabaciones</h3>
      {lista.length ? <div className="ut-list">{lista.map(n => <div key={n.id} className="ut-job">
        <Ic name="graphic_eq" size={22} />
        <div className="ut-grow"><b>{n.name}</b><small>{new Date(n.ctime).toLocaleString("es")} · {fmtSize(n.size)}</small>
          {sonando?.id === n.id && <audio className="ut-audio" controls autoPlay src={sonando.url} />}</div>
        {sonando?.id !== n.id && <button className="tb-btn" onClick={() => oir(n)} aria-label={"Escuchar " + n.name}><Ic name="play_arrow" size={18} /></button>}
      </div>)}</div> : <p className="ut-dim">Lo que grabes aparece aquí y en Archivos › {CARPETA}.</p>}
    </section>
  </div></div></div>;
}
