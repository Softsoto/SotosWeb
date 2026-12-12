/* ============================================================
   Sotos — Convertidor: pasa videos, audios e imágenes a otro formato con el ffmpeg del servidor
   El archivo nuevo queda en la misma carpeta que el original (el original no se toca).
   Se abre solo o desde Archivos con clic derecho → «Convertir a…».
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import { api } from "./api.js";
import * as vfs from "./vfs.js";
import { fmtSize } from "./vfs.js";
import { pickFiles } from "./filepicker.jsx";
import "./utilidades.css";
const { useState, useEffect, useRef } = React;

const TIPO = { video: "Video", audio: "Audio", img: "Imagen" };
const ESTADO = { convirtiendo: "Convirtiendo", listo: "Listo", error: "No se pudo", cancelado: "Cancelado" };
/** formatos a los que se puede pasar un archivo de este tipo (sin repetir su propia extensión) */
export const destinosPara = (formatos, node) => !node || (node.type === "img" && ["svg", "ico"].includes(vfs.extOf(node.name))) ? [] : Object.entries(formatos || {}).filter(([k, f]) => f.de.includes(node.type) && vfs.extOf(node.name) !== k && !(k === "jpg" && vfs.extOf(node.name) === "jpeg"));

export function ConvertidorApp({ fileId }) {
  const mode = vfs.useVfs(s => s.mode);
  const [info, setInfo] = useState(null), [err, setErr] = useState(null);
  const [srcId, setSrcId] = useState(fileId || null), [fmt, setFmt] = useState("");
  const [busy, setBusy] = useState(false);
  const src = vfs.useVfs(() => srcId ? vfs.node(srcId) : null);
  const poll = useRef(null);
  const load = () => api("GET", "convertir").then(d => { setInfo(d); setErr(null); return d; }).catch(e => { setErr(e.message); return null; });
  useEffect(() => { if (fileId) setSrcId(fileId); }, [fileId]);
  useEffect(() => { if (mode === "cloud") load(); return () => clearTimeout(poll.current); }, [mode]);
  // mientras haya algo convirtiéndose, se pregunta cada 1,5 s
  useEffect(() => {
    clearTimeout(poll.current);
    if (info?.trabajos?.some(j => j.state === "convirtiendo")) poll.current = setTimeout(load, 1500);
  }, [info]);
  const destinos = destinosPara(info?.formatos, src);
  useEffect(() => { if (!destinos.some(([k]) => k === fmt)) setFmt(destinos[0]?.[0] || ""); }, [srcId, info?.formatos]);

  if (mode !== "cloud") return <div className="ut-app"><div className="ut-empty"><Ic name="cloud_off" size={40} /><b>El Convertidor trabaja en el servidor</b><p>Entra con tu cuenta de Sotos (no como invitado) para convertir archivos.</p></div></div>;
  if (err && !info) return <div className="ut-app"><div className="ut-empty"><Ic name="error" size={40} /><b>No se pudo hablar con el servidor</b><p>{err}</p><button className="tb-btn" onClick={load}>Reintentar</button></div></div>;
  if (!info) return <div className="ut-app"><div className="ut-empty"><p>Cargando…</p></div></div>;
  if (!info.ffmpeg) return <div className="ut-app"><div className="ut-empty"><Ic name="build" size={40} /><b>Falta ffmpeg en el servidor</b>
    <p>El Convertidor usa <b>ffmpeg</b>, un programa libre que se instala en el equipo donde corre Sotos. En Debian, Ubuntu o Raspberry Pi OS: <code>sudo apt install ffmpeg</code>. En Windows: <code>winget install Gyan.FFmpeg</code>. Después reinicia Sotos.</p></div></div>;

  const elegir = async () => {
    const r = await pickFiles({ title: "Elige un video, audio o imagen", types: ["video", "audio", "img"] });
    if (r?.[0]) { if (r[0] instanceof File) return toast("Primero súbelo a tus archivos", { error: true }); setSrcId(r[0].id); }
  };
  const convertir = async () => {
    if (!src || !fmt) return; setBusy(true);
    try { const { job } = await api("POST", "convertir", { id: src.id, formato: fmt }); setInfo(i => ({ ...i, trabajos: [job, ...(i.trabajos || []).filter(j => j.id !== job.id)] })); toast(`Convirtiendo «${src.name}» a ${fmt.toUpperCase()}…`, { icon: "autorenew" }); }
    catch (e) { toast(e.message, { error: true }); }
    setBusy(false);
  };
  const cancelar = async (j) => { try { await api("DELETE", "convertir/" + j.id); load(); } catch (e) { toast(e.message, { error: true }); } };
  const enCurso = info.trabajos.some(j => j.state === "convirtiendo");
  return <div className="ut-app"><div className="ut-scroll"><div className="ut-col">
    <section className="ut-card">
      <h3>Archivo</h3>
      {src ? <div className="ut-file"><Ic name={src.type === "video" ? "movie" : src.type === "audio" ? "music_note" : src.type === "img" ? "image" : "draft"} size={28} />
          <div className="ut-grow"><b>{src.name}</b><small>{TIPO[src.type] || "Este tipo de archivo no se convierte aquí"} · {fmtSize(src.size)}</small></div>
          <button className="tb-btn" onClick={elegir}>Cambiar</button></div>
        : <button className="ut-pick" onClick={elegir}><Ic name="add" size={22} /> Elegir un video, audio o imagen</button>}
    </section>
    {src && <section className="ut-card">
      <h3>Convertir a</h3>
      {destinos.length ? <div className="ut-formats" role="radiogroup" aria-label="Formato de salida">
        {destinos.map(([k, f]) => <button key={k} role="radio" aria-checked={fmt === k} className={"ut-format" + (fmt === k ? " on" : "")} onClick={() => setFmt(k)}><b>{k.toUpperCase()}</b><small>{f.label.replace(/^[^(]+\(|\)$/g, "")}</small></button>)}
      </div> : <p className="ut-dim">No hay formatos para este archivo en este servidor.</p>}
      <div className="ut-row"><span className="ut-dim ut-grow">El archivo nuevo queda junto al original; el original no se toca.</span>
        <button className="tb-btn primary" disabled={!fmt || busy || enCurso} onClick={convertir}><Ic name="autorenew" size={18} /> Convertir</button></div>
      {enCurso && <p className="ut-dim">Espera a que termine la conversión en curso.</p>}
    </section>}
    {info.trabajos.length > 0 && <section className="ut-card">
      <h3>Conversiones recientes</h3>
      <div className="ut-list">{info.trabajos.map(j => <div key={j.id} className="ut-job">
        <div className="ut-grow"><b>{j.srcName} → {j.formato.toUpperCase()}</b>
          <small className={j.state === "error" ? "ut-bad" : ""}>{j.state === "listo" ? `Guardado como «${j.result.name}» · ${fmtSize(j.result.size)}` : j.state === "error" ? j.error : ESTADO[j.state]}</small>
          {j.state === "convirtiendo" && <div className="ut-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={j.progress}><i style={{ transform: `scaleX(${Math.max(0.02, j.progress / 100)})` }} /></div>}</div>
        {j.state === "convirtiendo" && <button className="tb-btn" onClick={() => cancelar(j)}>Cancelar</button>}
        {j.state === "listo" && vfs.node(j.result.id) && <button className="tb-btn" onClick={() => window.dispatchEvent(new CustomEvent("sotos-open", { detail: j.result.id }))}>Abrir</button>}
      </div>)}</div>
    </section>}
  </div></div></div>;
}
