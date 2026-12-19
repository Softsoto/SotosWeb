/* ============================================================
   Sotos — nubes conectadas dentro de Archivos (Google Drive, OneDrive, Dropbox, MEGA, WebDAV…)
   El servidor habla con cada nube a través de rclone. © 2026 Sebastian Sotomontes
   ============================================================ */
import React, { useEffect, useRef, useState } from "react";
import { Ic, SideItem, Modal, EmptyState, toast } from "./ui.jsx";
import { api, onServer } from "./api.js";
import * as vfs from "./vfs.js";
import { fmtSize, fmtDate } from "./vfs.js";
import { pickFiles } from "./filepicker.jsx";

let cache = null; const subs = new Set();
export function reloadClouds() { return api("GET", "nubes").then(r => { cache = r; subs.forEach(f => f(r)); return r; }).catch(() => null); }
export function useClouds(enabled) {
  const [s, setS] = useState(cache);
  useEffect(() => { if (!enabled) return; subs.add(setS); if (!cache) reloadClouds(); return () => subs.delete(setS); }, [enabled]);
  return enabled ? s : null;
}
const ICON = (t) => ({ drive: "add_to_drive", onedrive: "cloud", dropbox: "inventory_2", box: "package_2", pcloud: "cloud_circle", mega: "cloud_sync", webdav: "dns", s3: "database", sftp: "terminal", ftp: "lan" })[t] || "cloud";
const COLOR = (t) => ({ drive: "#1a73e8", onedrive: "#0f6cbd", dropbox: "#0061fe", box: "#0b5fd8", pcloud: "#17a2b8", mega: "#d9272e", webdav: "#5a6b7d", s3: "#c7731a", sftp: "#3d4b5c", ftp: "#3d4b5c" })[t] || "#5a6b7d";

/** grupo de la barra lateral de Archivos */
export function CloudSide({ special, setSpecial }) {
  const c = useClouds(vfs.getState().mode === "cloud");
  if (!c) return null;
  return <div className="side-group">
    <div className="side-label">Otras nubes</div>
    {c.remotes.map(r => <SideItem key={r.id} icon={ICON(r.type)} label={r.name} color={COLOR(r.type)} active={special === "nube:" + r.id} onClick={() => setSpecial("nube:" + r.id)} />)}
    <SideItem icon="add_link" label="Conectar una nube" color="#7d8590" active={special === "nubes-add"} onClick={() => setSpecial("nubes-add")} />
  </div>;
}

/* ---------------- conectar ---------------- */
export function CloudConnect({ onDone }) {
  const c = useClouds(true);
  const [type, setType] = useState(null), [job, setJob] = useState(null), [name, setName] = useState(""), [fields, setFields] = useState({}), [paste, setPaste] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const win = useRef(null);
  useEffect(() => { if (!job || job.done) return; const t = setInterval(() => api("GET", "nubes/auth/" + job.job).then(j => { setJob(j); if (j.error) setErr(j.error); }).catch(() => {}), 2000); return () => clearInterval(t); }, [job?.job, job?.done]);
  useEffect(() => () => { if (job && !job.done) api("DELETE", "nubes/auth/" + job.job).catch(() => {}); }, [job?.job]);
  if (!c) return <EmptyState icon="hourglass_empty" text="Cargando…" />;
  if (!c.available) return <div className="cloud-empty"><Ic name="cloud_off" size={40} /><b>El servidor no tiene rclone</b>
    <p>Sotos usa <a href="https://rclone.org" target="_blank" rel="noopener noreferrer">rclone</a> (gratis, código abierto) para hablar con Google Drive, OneDrive, Dropbox y otras nubes. El administrador puede instalarlo en el servidor; en la imagen Docker de Sotos ya viene incluido.</p></div>;
  const t = c.types.find(x => x.id === type);
  const pick = (x) => { setType(x.id); setName(x.name); setFields(Object.fromEntries((x.fields || []).filter(f => f.kind === "choice").map(f => [f.k, f.choices[0]]))); setJob(null); setErr(""); setPaste(""); };
  const authorize = async () => { setBusy(true); setErr(""); win.current = window.open("about:blank", "_blank");
    try { const j = await api("POST", "nubes/auth/start", { type }); setJob(j); if (win.current) win.current.location.href = j.url; else window.open(j.url, "_blank", "noopener"); }
    catch (e) { setErr(e.message); win.current?.close(); } setBusy(false); };
  const sendPaste = async () => { setBusy(true); setErr(""); try { setJob(await api("POST", `nubes/auth/${job.job}/paste`, { url: paste })); } catch (e) { setErr(e.message); } setBusy(false); };
  const create = async () => { setBusy(true); setErr("");
    try { const r = await api("POST", "nubes", { type, name, job: job?.job, fields }); await reloadClouds(); toast(`«${r.name}» conectada`, { icon: "cloud_done" }); onDone?.(r.id); }
    catch (e) { setErr(e.message); } setBusy(false); };
  return <div className="cloud-connect">
    <h3>Conectar una nube</h3>
    <div className="faint" style={{ fontSize: 13, marginBottom: 12 }}>Abre los archivos de tus otras nubes desde aquí, tráelos a Sotos o envíales los tuyos. Sotos guarda el acceso en tu servidor; puedes desconectarla cuando quieras.</div>
    <div className="cloud-types">{c.types.map(x => <button key={x.id} className={"cloud-type" + (type === x.id ? " on" : "")} onClick={() => pick(x)}><span className="cloud-ic" style={{ background: COLOR(x.id) }}><Ic name={ICON(x.id)} size={20} /></span>{x.name}</button>)}</div>
    {t && <div className="cloud-form">
      <label>Nombre en Sotos<input className="sc-input" value={name} onChange={e => setName(e.target.value)} maxLength={60} /></label>
      {t.oauth ? <>
        {!job && <button className="tb-btn primary" disabled={busy} onClick={authorize}><Ic name="open_in_new" /> Autorizar en {t.name}</button>}
        {job && !job.done && <div className="cloud-wait">
          <div><Ic name="hourglass_top" size={18} /> Se abrió {t.name} en otra pestaña. Entra con tu cuenta y acepta el permiso.</div>
          <div className="faint" style={{ fontSize: 12.5 }}>Si al final la página no carga (dice que no se puede conectar con 127.0.0.1), es normal cuando Sotos está en otro equipo: copia la dirección de esa página y pégala aquí.</div>
          <div style={{ display: "flex", gap: 8 }}><input className="sc-input" value={paste} onChange={e => setPaste(e.target.value)} placeholder="http://127.0.0.1:53682/?state=…&code=…" style={{ margin: 0, flex: 1 }} />
            <button className="tb-btn" disabled={busy || !paste.trim()} onClick={sendPaste}>Enviar</button></div>
          <button className="tb-btn" onClick={() => window.open(job.url, "_blank", "noopener")}>Abrir de nuevo</button>
        </div>}
        {job?.done && <div className="cloud-ok"><Ic name="check_circle" size={18} /> {t.name} autorizó a Sotos.</div>}
      </> : t.fields.map(f => <label key={f.k}>{f.label}{f.kind === "optional" ? " (opcional)" : ""}
        {f.kind === "choice" ? <select className="sc-input" value={fields[f.k] || ""} onChange={e => setFields(s => ({ ...s, [f.k]: e.target.value }))}>{f.choices.map(o => <option key={o}>{o}</option>)}</select>
          : <input className="sc-input" type={f.kind === "secret" ? "password" : "text"} autoComplete={f.kind === "secret" ? "new-password" : "off"} value={fields[f.k] || ""} onChange={e => setFields(s => ({ ...s, [f.k]: e.target.value }))} />}</label>)}
      {err && <div className="cloud-err"><Ic name="error" size={16} /> {err}</div>}
      <div><button className="tb-btn primary" disabled={busy || !name.trim() || (t.oauth && !job?.done)} onClick={create}>{busy ? "Conectando…" : "Conectar"}</button></div>
      {type === "mega" && <div className="faint" style={{ fontSize: 12 }}>MEGA no tiene una forma oficial de autorizar aplicaciones: se usa tu correo y contraseña, guardados en el servidor de Sotos.</div>}
    </div>}
    <div className="faint" style={{ fontSize: 12, marginTop: 14 }}>MediaFire no ofrece una forma abierta de conectar aplicaciones, así que no aparece aquí.</div>
  </div>;
}

/* ---------------- explorar una nube ---------------- */
export function CloudView({ id, onGone }) {
  const c = useClouds(true), r = c?.remotes.find(x => x.id === id);
  const [p, setP] = useState(""), [items, setItems] = useState(null), [err, setErr] = useState(""), [sel, setSel] = useState([]), [busy, setBusy] = useState(""), [newDir, setNewDir] = useState(null), [ask, setAsk] = useState(null);
  const load = (path = p) => { setItems(null); setErr(""); setSel([]); api("GET", `nubes/${id}/ls?path=${encodeURIComponent(path)}`).then(x => setItems(x.items)).catch(e => setErr(e.message)); };
  useEffect(() => { setP(""); load(""); }, [id]);
  useEffect(() => onServer("nubes", (d) => { if (d.remote !== id) return; setBusy(d.kind === "import" ? `Trayendo ${d.copied} de ${d.total} · ${fmtSize(d.bytes)}` : `Enviados ${d.files} · ${fmtSize(d.bytes)}`); }), [id]);
  if (!r) return <EmptyState icon="cloud_off" text="Esa nube ya no está conectada" />;
  const go = (path) => { setP(path); load(path); };
  const full = (n) => (p ? p + "/" : "") + n;
  const crumbs = p ? p.split("/") : [];
  const chosen = (items || []).filter(x => sel.includes(x.name));
  const bring = async () => { setBusy("Trayendo a Sotos…");
    try { const x = await api("POST", `nubes/${id}/import`, { items: chosen.map(i => ({ path: full(i.name), dir: i.dir, size: i.size, mtime: i.mtime })) });
      toast(`${x.files} archivo(s) en «De la nube»`, { icon: "cloud_download", action: { label: "Abrir", run: () => window.dispatchEvent(new CustomEvent("sotos-open", { detail: vfs.node(x.folderId) })) } }); }
    catch (e) { toast(e.message, { error: true }); } setBusy(""); };
  const send = async () => {
    const got = await pickFiles({ title: `Enviar a ${r.name}`, multiple: true, folders: true }); if (!got?.length) return;
    const nodes = got.filter(n => !(n instanceof File)); if (nodes.length < got.length) toast("Los archivos de tu equipo súbelos primero a Sotos", { icon: "info" });
    if (!nodes.length) return; setBusy("Enviando…");
    try { await vfs.flush?.(); const x = await api("POST", `nubes/${id}/export`, { ids: nodes.map(n => n.id), path: p }); toast(`${x.files} archivo(s) enviados a ${r.name}`, { icon: "cloud_upload" }); load(); }
    catch (e) { toast(e.message, { error: true }); } setBusy(""); };
  const mkdir = async () => { const nm = newDir.trim(); if (!nm) return setNewDir(null); try { await api("POST", `nubes/${id}/mkdir`, { path: full(nm) }); setNewDir(null); load(); } catch (e) { toast(e.message, { error: true }); } };
  const del = async () => { setAsk(null); setBusy("Borrando…"); try { for (const i of chosen) await api("POST", `nubes/${id}/delete`, { path: full(i.name), dir: i.dir }); load(); } catch (e) { toast(e.message, { error: true }); } setBusy(""); };
  const disconnect = async () => { setAsk(null); try { await api("DELETE", "nubes/" + id); await reloadClouds(); toast(`«${r.name}» desconectada`, { icon: "link_off" }); onGone?.(); } catch (e) { toast(e.message, { error: true }); } };
  const fileUrl = (i, dl) => `/api/nubes/${id}/file?path=${encodeURIComponent(full(i.name))}${dl ? "&dl=1" : ""}`;
  const click = (e, i) => { if (e.ctrlKey || e.metaKey) setSel(s => s.includes(i.name) ? s.filter(x => x !== i.name) : [...s, i.name]); else setSel([i.name]); };
  return <div className="cloud-view">
    <div className="cloud-bar">
      <div className="breadcrumb"><span className="crumb" style={{ cursor: "pointer" }} onClick={() => go("")}><Ic name={ICON(r.type)} size={16} /> {r.name}</span>
        {crumbs.map((s, i) => <React.Fragment key={i}><Ic name="chevron_right" size={16} className="sep" /><span className="crumb" style={{ cursor: "pointer" }} onClick={() => go(crumbs.slice(0, i + 1).join("/"))}>{s}</span></React.Fragment>)}</div>
      <div className="tb-spacer" />
      {busy && <span className="faint" style={{ fontSize: 12 }}>{busy}</span>}
      <button className="tb-btn" disabled={!chosen.length || !!busy} onClick={bring} title="Copiar a tu Sotos Drive"><Ic name="cloud_download" /> Traer a Sotos</button>
      <button className="tb-btn" disabled={!!busy} onClick={send} title="Enviar archivos de Sotos a esta carpeta"><Ic name="cloud_upload" /> Enviar desde Sotos</button>
      <button className="tb-btn icon" title="Nueva carpeta" onClick={() => setNewDir("")}><Ic name="create_new_folder" /></button>
      <button className="tb-btn icon" title="Borrar en la nube" disabled={!chosen.length || !!busy} onClick={() => setAsk("del")}><Ic name="delete" /></button>
      <button className="tb-btn icon" title="Actualizar" onClick={() => load()}><Ic name="refresh" /></button>
      <button className="tb-btn icon" title="Desconectar esta nube" onClick={() => setAsk("off")}><Ic name="link_off" /></button>
    </div>
    {newDir !== null && <form className="cloud-newdir" onSubmit={e => { e.preventDefault(); mkdir(); }}><Ic name="create_new_folder" size={18} /><input className="sc-input" autoFocus value={newDir} onChange={e => setNewDir(e.target.value)} placeholder="Nombre de la carpeta" style={{ margin: 0 }} onKeyDown={e => e.key === "Escape" && setNewDir(null)} /><button className="tb-btn primary">Crear</button></form>}
    <div className="cloud-list" onClick={e => { if (e.target === e.currentTarget) setSel([]); }}>
      {err ? <EmptyState icon="error" text={err} /> : !items ? <EmptyState icon="hourglass_empty" text="Abriendo…" /> : !items.length ? <EmptyState icon="folder_open" text="Carpeta vacía" /> :
        items.map(i => <div key={i.name} className={"cloud-row" + (sel.includes(i.name) ? " sel" : "")} onClick={e => click(e, i)} onDoubleClick={() => i.dir ? go(full(i.name)) : window.open(fileUrl(i), "_blank", "noopener")}>
          <Ic name={i.dir ? "folder" : "draft"} size={20} style={{ color: i.dir ? "var(--accent)" : "var(--text-faint)" }} />
          <span className="cloud-name">{i.name}</span>
          <span className="faint">{i.dir ? "" : fmtSize(i.size)}</span>
          <span className="faint">{i.mtime ? fmtDate(i.mtime) : ""}</span>
          {!i.dir && <a className="tb-btn icon" title="Descargar" href={fileUrl(i, true)} onClick={e => e.stopPropagation()}><Ic name="download" /></a>}
        </div>)}
    </div>
    {ask === "del" && <Modal title="Borrar en la nube" icon="delete" onClose={() => setAsk(null)} actions={<><button className="tb-btn" onClick={() => setAsk(null)}>Cancelar</button><button className="tb-btn danger" onClick={del}>Borrar</button></>}>
      <div style={{ fontSize: 13.5 }}>Se borrará{chosen.length > 1 ? `n ${chosen.length} elementos` : ` «${chosen[0]?.name}»`} en {r.name}{chosen.some(x => x.dir) ? ", con todo lo que tenga dentro" : ""}. Según la nube, puede ir a su papelera o borrarse para siempre.</div></Modal>}
    {ask === "off" && <Modal title={`Desconectar ${r.name}`} icon="link_off" onClose={() => setAsk(null)} actions={<><button className="tb-btn" onClick={() => setAsk(null)}>Cancelar</button><button className="tb-btn danger" onClick={disconnect}>Desconectar</button></>}>
      <div style={{ fontSize: 13.5 }}>Sotos olvidará el acceso a esta nube. Tus archivos en {r.name} no se tocan, y lo que ya trajiste a Sotos se queda.</div></Modal>}
  </div>;
}
