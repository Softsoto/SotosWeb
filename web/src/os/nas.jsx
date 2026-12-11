/* ============================================================
   Sotos — Carpetas del NAS
   Las carpetas compartidas del servidor (Música, Fotos, Vídeos…), tal como están en el disco.
   Ver, descargar, copiar a tus archivos y, si eres administrador, subir, crear, renombrar,
   guardar desde tus archivos y mandar a la papelera del NAS.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast, EmptyState, SideItem, Toolbar, FileGlyph, ContextMenu, Modal } from "./ui.jsx";
import { api } from "./api.js";
import { fmtSize, fmtDate } from "./vfs.js";
import * as vfs from "./vfs.js";
import { pickFiles } from "./filepicker.jsx";
const { useState, useEffect, useRef, useCallback } = React;

const fileUrl = (p, dl) => "/api/nas/file?p=" + encodeURIComponent(p) + (dl ? "&dl=1" : "");
const thumbUrl = (p, mtime) => "/api/nas/thumb?p=" + encodeURIComponent(p) + "&v=" + Math.round(mtime || 0);
/** miniatura liviana del servidor (nunca la foto entera); se pide solo cuando el icono está a la vista */
function NasThumb({ entry, path, size }) {
  const [failed, setFailed] = useState(false);
  if (failed || !(entry.type === "img" || entry.type === "video")) return <FileGlyph type={entry.dir ? "folder" : entry.type} size={size} />;
  return <span className="nas-thumb" style={{ width: size * 1.15, height: size * 0.82 }}>
    <img src={thumbUrl(path, entry.mtime)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    {entry.type === "video" && size > 30 && <Ic name="play_arrow" size={size * 0.36} />}
  </span>;
}
const join = (dir, name) => dir.replace(/\/$/, "") + "/" + name;
const ROOT_ICON = (n) => /m[uú]sica|music/i.test(n) ? "music_note" : /foto|photo|imag/i.test(n) ? "image" : /v[ií]deo|video|pel/i.test(n) ? "movie" : /famil|home|casa/i.test(n) ? "home" : "folder_shared";
const PREVIEW = { img: "img", video: "video", audio: "audio", pdf: "pdf", txt: "txt", md: "txt", csv: "csv", code: "txt" };
// tipos que tienen app en Sotos pero no se ven en el panel: se abren en su app (sobre una copia en «Del NAS»)
const SOTOS_APP = new Set(["docx", "xlsx", "csv", "pptx", "drawio", "excalidraw", "zip", "epub"]);
const isArchive = (name) => /\.(zip|rar|7z|tar|tgz|tbz2?|txz|gz|bz2|xz|iso|cbr|cbz)$/i.test(name);

/** CSV sencillo → filas (comillas dobles, separador , ; o tabulador detectado en la primera línea) */
function parseCsv(text, max = 500) {
  const first = text.slice(0, text.indexOf("\n") >>> 0 || text.length);
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length && rows.length < max; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if ((cell || row.length) && rows.length < max) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows;
}

/** espera a que la copia recién hecha llegue al árbol de archivos del navegador (llega por el canal en vivo) */
async function waitNode(id, ms = 8000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise(r => setTimeout(r, 150))) { const n = vfs.node(id); if (n) return n; }
  return null;
}

/** migrar una carpeta del NAS a mis archivos, mostrando el avance */
function MigrateDialog({ entry, path, onDone, onClose }) {
  const [st, setSt] = useState({ phase: "ask" });
  const ctl = useRef(null);
  const start = async () => {
    setSt({ phase: "run", copied: 0, total: 0, bytes: 0, all: 0 });
    ctl.current = new AbortController();
    try {
      const r = await api("POST", "nas/import", { p: path }, { raw: true, signal: ctl.current.signal });
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
          const m = JSON.parse(line);
          if (m.error) { setSt({ phase: "error", msg: m.error }); return; }
          if (m.total != null) setSt(s => ({ ...s, total: m.total, all: m.bytes }));
          if (m.copied != null) setSt(s => ({ ...s, copied: m.copied, bytes: m.bytes, name: m.name }));
          if (m.done) { setSt({ phase: "done", ...m }); onDone?.(m); return; }
        }
      }
      setSt(s => s.phase === "run" ? { phase: "error", msg: "La conexión se cortó antes de terminar" } : s);
    } catch (e) { setSt({ phase: "error", msg: e.name === "AbortError" ? "Cancelado: no se copió nada" : e.message }); }
  };
  const pct = st.all ? Math.min(100, Math.round(st.bytes / st.all * 100)) : 0;
  return <Modal title="Migrar a mis archivos" icon="drive_file_move" onClose={st.phase === "run" ? undefined : onClose} width={460}>
    {st.phase === "ask" && <>
      <p style={{ margin: "0 0 10px" }}>Se copiará <b>«{entry.name}»</b> con todas sus subcarpetas a tus archivos, dentro de <b>Del NAS</b>.</p>
      <p className="faint" style={{ margin: "0 0 14px" }}>El NAS no cambia: la carpeta original se queda donde está. Lo copiado ocupa espacio de tu cuenta.</p>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" onClick={start}>Migrar</button></div>
    </>}
    {st.phase === "run" && <div style={{ display: "grid", gap: 10 }}>
      <div className="nas-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: pct + "%" }} /></div>
      <div className="faint">{st.copied} de {st.total || "…"} archivos · {fmtSize(st.bytes)} de {fmtSize(st.all)}</div>
      {st.name && <div className="faint" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.name}</div>}
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="tb-btn" onClick={() => ctl.current?.abort()}>Cancelar</button></div>
    </div>}
    {st.phase === "done" && <>
      <p style={{ margin: "0 0 14px" }}>Listo: {st.files} archivos ({fmtSize(st.bytes)}) quedaron en <b>Del NAS / {st.name}</b>.</p>
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="tb-btn primary" onClick={onClose}>Cerrar</button></div>
    </>}
    {st.phase === "error" && <>
      <p style={{ margin: "0 0 14px" }}>{st.msg}</p>
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="tb-btn" onClick={onClose}>Cerrar</button></div>
    </>}
  </Modal>;
}

/** pedir un nombre (nueva carpeta, renombrar) */
function NameDialog({ title, icon, initial = "", okLabel, onOk, onClose }) {
  const [v, setV] = useState(initial);
  const submit = (e) => { e.preventDefault(); const s = v.trim(); if (s) onOk(s); };
  return <Modal title={title} icon={icon} onClose={onClose} width={400}>
    <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <input className="nas-input" autoFocus value={v} onChange={e => setV(e.target.value)} aria-label="Nombre" onFocus={e => { const i = e.target.value.lastIndexOf("."); e.target.setSelectionRange(0, i > 0 ? i : e.target.value.length); }} />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" className="tb-btn" onClick={onClose}>Cancelar</button>
        <button className="tb-btn primary" disabled={!v.trim()}>{okLabel}</button>
      </div>
    </form>
  </Modal>;
}

function ConfirmDialog({ title, text, okLabel, onOk, onClose }) {
  return <Modal title={title} icon="delete" onClose={onClose} width={420}>
    <p style={{ margin: "0 0 14px" }}>{text}</p>
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
      <button className="tb-btn" onClick={onClose}>Cancelar</button>
      <button className="tb-btn danger" onClick={onOk}>{okLabel}</button>
    </div>
  </Modal>;
}

function Preview({ entry, path, onClose, onOpenInSotos }) {
  const url = fileUrl(path), kind = PREVIEW[entry.type];
  const [text, setText] = useState(null);
  useEffect(() => { if (kind !== "txt" && kind !== "csv") return; setText(null); fetch(url, { headers: { range: "bytes=0-200000" } }).then(r => r.text()).then(setText).catch(() => setText("No se pudo leer el archivo.")); }, [url, kind]);
  const rows = kind === "csv" && text != null ? parseCsv(text) : null;
  return <div className="nas-preview">
    <div className="nas-preview-bar"><b title={entry.name}>{entry.name}</b><span className="faint">{fmtSize(entry.size)}</span>
      {SOTOS_APP.has(entry.type) && <button className="tb-btn" onClick={() => onOpenInSotos(entry)} title="Copia el archivo a tus archivos y lo abre en su app"><Ic name="open_in_new" size={16} /> {entry.type === "csv" ? "Abrir en Hojas" : "Abrir en Sotos"}</button>}
      <a className="tb-btn" href={fileUrl(path, true)} download={entry.name}><Ic name="download" size={16} /> Descargar</a>
      <button className="tb-btn icon" title="Cerrar vista previa" aria-label="Cerrar vista previa" onClick={onClose}><Ic name="close" size={18} /></button></div>
    <div className="nas-preview-body">
      {kind === "img" && <img src={url} alt={entry.name} />}
      {kind === "video" && <video src={url} controls autoPlay playsInline />}
      {kind === "audio" && <div className="nas-audio"><Ic name="music_note" size={64} /><audio src={url} controls autoPlay /></div>}
      {kind === "pdf" && <iframe src={url} title={entry.name} />}
      {kind === "txt" && <pre>{text ?? "Cargando…"}</pre>}
      {kind === "csv" && (rows ? <div className="nas-csv"><table><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>)}</tr>)}</tbody></table>
        {rows.length >= 500 && <p className="faint">Se muestran las primeras 500 filas. Ábrelo en Hojas para verlo completo.</p>}</div> : <pre>Cargando…</pre>)}
    </div>
  </div>;
}

export function NasApp({ openItem }) {
  const cloud = vfs.getState().mode === "cloud";
  const [info, setInfo] = useState(null), [cwd, setCwd] = useState(null), [list, setList] = useState(null), [err, setErr] = useState(null);
  const [view, setView] = useState("grid"), [q, setQ] = useState(""), [sel, setSel] = useState(null), [preview, setPreview] = useState(null);
  const [ctx, setCtx] = useState(null), [dialog, setDialog] = useState(null), [busy, setBusy] = useState(0);
  const upInput = useRef(null), loadSeq = useRef(0);

  useEffect(() => { if (!cloud) return; api("GET", "nas").then(r => { setInfo(r); if (r.enabled && r.roots.length) setCwd("/" + r.roots[0]); }).catch(e => setInfo({ enabled: false, reason: e.message })); }, [cloud]);
  const load = useCallback((p = cwd) => { if (!p) return; const seq = ++loadSeq.current; setErr(null);
    api("GET", "nas/list?p=" + encodeURIComponent(p)).then(r => { if (seq === loadSeq.current) { setList(r.entries); setSel(null); } }).catch(e => { if (seq === loadSeq.current) { setErr(e.message); setList([]); } }); }, [cwd]);
  useEffect(() => { setList(null); setPreview(null); setQ(""); load(cwd); }, [cwd]);

  if (!cloud) return <div className="app"><EmptyState icon="cloud_off" text="Las carpetas del NAS necesitan una cuenta de Sotos (no funcionan como invitado)." /></div>;
  if (!info) return <div className="app"><EmptyState icon="dns" text="Buscando las carpetas del NAS…" /></div>;
  if (!info.enabled) return <div className="app"><EmptyState icon="dns" text={info.reason || "Este servidor no tiene carpetas del NAS conectadas. El administrador puede montarlas en el contenedor (consulta docker-compose.nas.yml)."} /></div>;

  const write = info.writable, segs = (cwd || "").split("/").filter(Boolean);
  const items = (list || []).filter(e => !q || e.name.toLowerCase().includes(q.toLowerCase()));
  const pathOf = (e) => join(cwd, e.name);
  const run = async (fn, okMsg, icon = "check_circle") => { setBusy(b => b + 1); try { const r = await fn(); if (okMsg) toast(okMsg instanceof Function ? okMsg(r) : okMsg, { icon }); load(); return r; } catch (e) { toast(e.message, { error: true }); } finally { setBusy(b => b - 1); } };
  // abrir en su app de Sotos: se copia a «Del NAS» (las apps trabajan sobre tus archivos) y se abre esa copia
  const openInSotos = async (e) => {
    const r = await run(() => api("POST", "nas/import", { p: pathOf(e) }));
    if (!r) return;
    const n = await waitNode(r.nodeId);
    if (!n) return toast("La copia quedó en tus archivos (Del NAS), pero aún no aparece: ábrela desde Archivos", { icon: "info" });
    toast(`Se abrió una copia en Del NAS / ${r.name}. Los cambios se guardan en esa copia.`, { icon: "content_copy" });
    openItem?.(n);
  };
  const open = (e) => {
    if (e.dir) return setCwd(pathOf(e));
    if (PREVIEW[e.type]) return setPreview(e);
    if (SOTOS_APP.has(e.type) || isArchive(e.name)) return openInSotos(e);
    window.open(fileUrl(pathOf(e), true), "_blank");
  };

  const toMine = (e) => e.dir ? setDialog({ kind: "migrate", e, p: pathOf(e) }) : run(() => api("POST", "nas/import", { p: pathOf(e) }), r => `Copiado a tus archivos, carpeta ${r.folder}`, "cloud_done");
  const upload = async (files) => { for (const f of files) await run(() => api("PUT", `nas/upload?p=${encodeURIComponent(cwd)}&name=${encodeURIComponent(f.name)}`, f), r => `Subido al NAS: ${r.name}`, "cloud_upload"); };
  const fromMine = async () => { const picked = await pickFiles({ title: "Guardar en el NAS", multiple: true }); if (!picked) return;
    for (const n of picked) { if (n instanceof File) await upload([n]); else await run(() => api("POST", "nas/export", { nodeId: n.id, p: cwd }), r => `Guardado en el NAS: ${r.name}`, "save"); } };
  const menu = (e) => [
    { id: "open", label: e.dir ? "Abrir" : PREVIEW[e.type] ? "Ver" : SOTOS_APP.has(e.type) || isArchive(e.name) ? "Abrir en Sotos" : "Descargar", icon: e.dir ? "folder_open" : PREVIEW[e.type] ? "visibility" : SOTOS_APP.has(e.type) || isArchive(e.name) ? "open_in_new" : "download" },
    ...(!e.dir && PREVIEW[e.type] && SOTOS_APP.has(e.type) ? [{ id: "sotos", label: e.type === "csv" ? "Abrir en Hojas" : "Abrir en Sotos", icon: "open_in_new" }] : []),
    ...(!e.dir ? [{ id: "download", label: "Descargar", icon: "download" }, { id: "mine", label: "Copiar a mis archivos", icon: "cloud_done" }]
      : [{ id: "mine", label: "Migrar a mis archivos…", icon: "drive_file_move" }]),
    ...(write ? [{ sep: true }, { id: "rename", label: "Renombrar", icon: "edit" }, { id: "delete", label: "Mover a la papelera del NAS", icon: "delete", danger: true }] : []),
  ];
  const act = (id, e) => {
    if (id === "open") return open(e);
    if (id === "download") { const a = document.createElement("a"); a.href = fileUrl(pathOf(e), true); a.download = e.name; a.click(); return; }
    if (id === "mine") return toMine(e);
    if (id === "sotos") return openInSotos(e);
    if (id === "rename") return setDialog({ kind: "rename", e });
    if (id === "delete") return setDialog({ kind: "delete", e });
  };
  const onKey = (ev) => {
    if (dialog || !sel) return; const e = items.find(x => x.name === sel); if (!e) return;
    if (ev.key === "Enter") { ev.preventDefault(); open(e); }
    if (ev.key === "Delete" && write) { ev.preventDefault(); setDialog({ kind: "delete", e }); }
    if (ev.key === "F2" && write) { ev.preventDefault(); setDialog({ kind: "rename", e }); }
  };
  const meta = (e) => e.dir ? "Carpeta" : fmtSize(e.size);
  const cell = (e) => ({ key: e.name, tabIndex: 0, className: (view === "list" ? "file-row" : "file-cell") + (sel === e.name ? " sel" : ""),
    onClick: () => setSel(e.name), onDoubleClick: () => open(e), onFocus: () => setSel(e.name),
    onContextMenu: (ev) => { ev.preventDefault(); setSel(e.name); setCtx({ x: ev.clientX, y: ev.clientY, e }); } });
  const glyph = (e, size) => <NasThumb entry={e} path={pathOf(e)} size={size} />;

  return <div className="app nas-app" onKeyDown={onKey}>
    <input ref={upInput} type="file" multiple hidden onChange={ev => { const f = [...ev.target.files]; ev.target.value = ""; upload(f); }} />
    <div className="app-side">
      <div className="side-group">
        <div className="side-label">Carpetas del NAS</div>
        {info.roots.map(r => <SideItem key={r} icon={ROOT_ICON(r)} label={r} active={segs[0] === r} onClick={() => setCwd("/" + r)} />)}
      </div>
      <div className="side-group"><div className="faint nas-note">{write ? "Puedes subir, renombrar y borrar. Lo que borras va a la papelera del NAS." : "Solo lectura: puedes ver, descargar y copiar a tus archivos."}</div></div>
    </div>
    <div className="app-main">
      <Toolbar>
        <button className="tb-btn icon" title="Subir un nivel" aria-label="Subir un nivel" disabled={segs.length < 2} style={{ opacity: segs.length > 1 ? 1 : .4 }} onClick={() => setCwd("/" + segs.slice(0, -1).join("/"))}><Ic name="arrow_upward" /></button>
        <div className="breadcrumb">{segs.map((s, i) => <React.Fragment key={i}>{i > 0 && <Ic name="chevron_right" size={16} className="sep" />}
          <span className="crumb" style={{ cursor: "pointer" }} onClick={() => setCwd("/" + segs.slice(0, i + 1).join("/"))}>{s}</span></React.Fragment>)}</div>
        <div className="tb-spacer" />
        {busy > 0 && <Ic name="progress_activity" className="spin" size={18} />}
        {write && <button className="tb-btn" onClick={() => setDialog({ kind: "mkdir" })} title="Nueva carpeta"><Ic name="create_new_folder" /> Carpeta</button>}
        {write && <button className="tb-btn" onClick={() => upInput.current.click()} title="Subir archivos de este equipo"><Ic name="cloud_upload" /> Subir</button>}
        {write && <button className="tb-btn" onClick={fromMine} title="Guardar archivos de Sotos en esta carpeta"><Ic name="save" /> Desde Sotos</button>}
        {cwd && <button className="tb-btn" onClick={() => setDialog({ kind: "migrate", e: { name: segs[segs.length - 1] }, p: cwd })} title="Copiar esta carpeta entera, con sus subcarpetas, a tus archivos"><Ic name="drive_file_move" /> Migrar a Sotos</button>}
        <button className="tb-btn icon" title="Actualizar" aria-label="Actualizar" onClick={() => load()}><Ic name="refresh" /></button>
        <button className="tb-btn icon" title={view === "grid" ? "Vista de lista" : "Vista de iconos"} aria-label="Cambiar vista" onClick={() => setView(v => v === "grid" ? "list" : "grid")}><Ic name={view === "grid" ? "view_list" : "grid_view"} /></button>
        <div className="search-box" style={{ minWidth: 120, width: 170 }}><Ic name="search" size={17} /><input placeholder={`Buscar en ${segs[segs.length - 1] || "el NAS"}`} value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar en esta carpeta" /></div>
      </Toolbar>
      <div className="nas-body">
        <div className="files-body" onDragOver={write ? (e) => e.preventDefault() : undefined} onDrop={write ? (e) => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) upload(f); } : undefined}>
          {list === null ? <EmptyState icon="hourglass_empty" text="Cargando…" /> : err ? <EmptyState icon="error" text={err} /> :
            !items.length ? <EmptyState icon="folder_open" text={q ? "Nada coincide con la búsqueda." : "Esta carpeta está vacía."} /> :
            view === "grid" ? <div className="file-grid">{items.map(e => <div {...cell(e)}><div className="ic">{glyph(e, 46)}</div><div className="fname" title={e.name}>{e.name}</div><div className="fmeta">{meta(e)}</div></div>)}</div>
            : <div className="file-list">
                <div className="file-row head"><span>Nombre</span><span>Modificado</span><span>Tipo</span><span style={{ textAlign: "right" }}>Tamaño</span></div>
                {items.map(e => <div {...cell(e)}><span className="fl-name">{glyph(e, 20)}<span className="fname">{e.name}</span></span><span>{fmtDate(e.mtime)}</span><span>{e.dir ? "Carpeta" : (e.name.split(".").pop() || "").toUpperCase()}</span><span style={{ textAlign: "right" }}>{e.dir ? "" : fmtSize(e.size)}</span></div>)}
              </div>}
        </div>
        {preview && <Preview entry={preview} path={pathOf(preview)} onClose={() => setPreview(null)} onOpenInSotos={openInSotos} />}
      </div>
    </div>
    {ctx && <ContextMenu x={ctx.x} y={ctx.y} items={menu(ctx.e)} onClose={() => setCtx(null)} onSelect={(id) => { const e = ctx.e; setCtx(null); act(id, e); }} />}
    {dialog?.kind === "migrate" && <MigrateDialog entry={dialog.e} path={dialog.p} onClose={() => setDialog(null)} />}
    {dialog?.kind === "mkdir" && <NameDialog title="Nueva carpeta en el NAS" icon="create_new_folder" initial="Nueva carpeta" okLabel="Crear" onClose={() => setDialog(null)}
      onOk={(name) => { setDialog(null); run(() => api("POST", "nas/mkdir", { p: cwd, name }), `Carpeta creada: ${name}`, "create_new_folder"); }} />}
    {dialog?.kind === "rename" && <NameDialog title="Renombrar" icon="edit" initial={dialog.e.name} okLabel="Renombrar" onClose={() => setDialog(null)}
      onOk={(name) => { const e = dialog.e; setDialog(null); if (name !== e.name) run(() => api("POST", "nas/rename", { p: pathOf(e), name }), `Renombrado a ${name}`, "edit"); }} />}
    {dialog?.kind === "delete" && <ConfirmDialog title="Mover a la papelera del NAS" okLabel="Mover a la papelera" onClose={() => setDialog(null)}
      text={`«${dialog.e.name}» irá a la papelera de la carpeta compartida. Desde DSM puedes recuperarlo mientras no la vacíes.`}
      onOk={() => { const e = dialog.e; setDialog(null); if (preview?.name === e.name) setPreview(null); run(() => api("POST", "nas/delete", { p: pathOf(e) }), "Movido a la papelera del NAS", "delete"); }} />}
  </div>;
}
