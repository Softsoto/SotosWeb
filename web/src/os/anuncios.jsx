/* ============================================================
   Sotos — Anuncios (intranet)
   · AnunciosLayer: banners arriba del escritorio y el aviso importante (ventana) — en vivo, para todas las cuentas
   · AnunciosApp: el tablón con todos los anuncios; el administrador los crea, edita, programa y ve quién los vio
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, Modal, EmptyState, toast } from "./ui.jsx";
import { api, onServer } from "./api.js";
import { useVfs } from "./vfs.js";
const { useState, useEffect, useCallback, useRef } = React;

export const LEVELS = { info: { label: "Información", icon: "info" }, exito: { label: "Buenas noticias", icon: "check_circle" }, aviso: { label: "Atención", icon: "warning" }, urgente: { label: "Urgente", icon: "error" } };
const KINDS = { banner: { label: "Banner", desc: "Franja arriba del escritorio", icon: "view_quilt" }, aviso: { label: "Aviso importante", desc: "Ventana al entrar, hasta que la cierren", icon: "notifications_active" }, notificacion: { label: "Notificación", desc: "Llega a la campana", icon: "notifications" } };
const fmt = (t) => t ? new Date(t).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "";
const toLocal = (t) => { if (!t) return ""; const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

/* lista compartida (una sola petición para la capa y la app) */
let cache = null, subs = new Set(), loading = null;
async function refresh() { if (loading) return loading; loading = api("GET", "anuncios").then(r => { cache = r.items || []; subs.forEach(f => f(cache)); }).catch(() => {}).finally(() => { loading = null; }); return loading; }
function useAnuncios(enabled) {
  const [items, setItems] = useState(cache || []);
  useEffect(() => { if (!enabled) return; subs.add(setItems); if (!cache) refresh(); else setItems(cache); const off = onServer("anuncio", () => refresh()); return () => { subs.delete(setItems); off(); }; }, [enabled]);
  return items;
}
const mark = (id, what) => api("POST", `anuncios/${id}/${what}`).then(() => { cache = (cache || []).map(a => a.id === id ? { ...a, seen: true, dismissed: a.dismissed || what === "cerrar" } : a); subs.forEach(f => f(cache)); }).catch(() => {});

function LinkBtn({ a, primary }) {
  if (!a.link) return null;
  return <a className={"tb-btn" + (primary ? " primary" : "")} href={a.link} target="_blank" rel="noopener noreferrer"><Ic name="open_in_new" size={16} /> {a.linkLabel || "Abrir"}</a>;
}

/* ---------------- capa global: banners y aviso importante ---------------- */
export function AnunciosLayer({ openApp }) {
  const mode = useVfs(s => s.mode), user = useVfs(s => s.user);
  const items = useAnuncios(mode === "cloud" && !!user);
  const banners = items.filter(a => a.kind === "banner" && !a.dismissed).slice(0, 3);
  const aviso = items.find(a => a.kind === "aviso" && !a.dismissed);
  const seenRef = useRef(new Set());
  useEffect(() => { for (const a of [...banners, ...(aviso ? [aviso] : [])]) if (!a.seen && !seenRef.current.has(a.id)) { seenRef.current.add(a.id); mark(a.id, "visto"); } }, [banners.map(b => b.id).join(), aviso?.id]);
  if (!banners.length && !aviso) return null;
  return <>
    {!!banners.length && <div className="anuncio-banners" role="region" aria-label="Anuncios">
      {banners.map(a => <div key={a.id} className={"anuncio-banner lvl-" + a.level} role={a.level === "urgente" ? "alert" : "status"}>
        <Ic name={LEVELS[a.level]?.icon || "campaign"} size={20} />
        {a.image && <img src={a.image} alt="" className="anuncio-banner-img" />}
        <div className="anuncio-banner-txt"><b>{a.title}</b>{a.body && <span>{a.body.split("\n")[0].slice(0, 220)}</span>}</div>
        <LinkBtn a={a} />
        <button className="tb-btn" onClick={() => openApp("anuncios", { focus: a.id, nonce: Date.now() })}>Ver</button>
        {a.dismissible && <button className="tb-btn icon" title="Cerrar este anuncio" aria-label="Cerrar este anuncio" onClick={() => mark(a.id, "cerrar")}><Ic name="close" size={18} /></button>}
      </div>)}
    </div>}
    {aviso && <Modal title={LEVELS[aviso.level]?.label || "Aviso"} icon={LEVELS[aviso.level]?.icon || "campaign"} width={520} onClose={aviso.dismissible ? () => mark(aviso.id, "cerrar") : () => {}}
      actions={<><LinkBtn a={aviso} />{aviso.dismissible ? <button className="tb-btn primary" onClick={() => mark(aviso.id, "cerrar")}>Entendido</button> : <span className="faint" style={{ fontSize: 12 }}>El administrador lo quitará cuando ya no haga falta</span>}</>}>
      <div className={"anuncio-aviso lvl-" + aviso.level}>
        {aviso.image && <img src={aviso.image} alt="" />}
        <h3>{aviso.title}</h3>
        {aviso.body && <p>{aviso.body}</p>}
        <div className="faint" style={{ fontSize: 12 }}>Publicado el {fmt(aviso.created)}</div>
      </div>
    </Modal>}
  </>;
}

/* ---------------- la app: tablón + editor del administrador ---------------- */
export function AnunciosApp({ focus, nonce }) {
  const user = useVfs(s => s.user), mode = useVfs(s => s.mode), admin = user?.role === "admin";
  const items = useAnuncios(mode === "cloud" && !!user);
  const [tab, setTab] = useState("tablon"), [adm, setAdm] = useState(null), [edit, setEdit] = useState(null), [users, setUsers] = useState([]), [ask, setAsk] = useState(null);
  const loadAdm = useCallback(() => api("GET", "anuncios/admin").then(setAdm).catch(e => toast(e.message, { error: true })), []);
  useEffect(() => { if (admin && tab === "admin") { loadAdm(); api("GET", "admin/users").then(r => setUsers(r.items || [])).catch(() => {}); } }, [admin, tab]);
  useEffect(() => { if (focus) { setTab("tablon"); setTimeout(() => document.getElementById("anuncio-" + focus)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150); } }, [focus, nonce]);
  useEffect(() => onServer("anuncio", () => { if (admin && tab === "admin") loadAdm(); }), [admin, tab]);
  if (mode !== "cloud" || !user) return <div className="app"><EmptyState icon="campaign" text="Los anuncios llegan con una cuenta de Sotos: inicia sesión para verlos" /></div>;
  const del = async (a) => { setAsk(null); try { await api("DELETE", "anuncios/admin/" + a.id); toast("Anuncio borrado", { icon: "delete" }); loadAdm(); refresh(); } catch (e) { toast(e.message, { error: true }); } };
  return <div className="app anuncios-app">
    <div className="app-side" style={{ width: 200, flexBasis: 200 }}>
      <div className="side-label">Anuncios</div>
      <div className={"side-item" + (tab === "tablon" ? " active" : "")} onClick={() => setTab("tablon")}><Ic name="campaign" /><span>Tablón</span></div>
      {admin && <div className={"side-item" + (tab === "admin" ? " active" : "")} onClick={() => setTab("admin")}><Ic name="edit_note" /><span>Publicar y gestionar</span></div>}
    </div>
    <div className="app-main scroll" style={{ padding: "18px 22px", display: "block" }}>
      {tab === "tablon" && <>
        <h2 className="cp-h" style={{ marginTop: 0 }}>Tablón</h2>
        <p className="cp-sub-h">Lo que el equipo de este Sotos quiere que sepas. Lo nuevo aparece arriba; lo fijado, primero.</p>
        {!items.length && <EmptyState icon="campaign" text="No hay anuncios por ahora" />}
        <div className="anuncio-list">{items.map(a => <article key={a.id} id={"anuncio-" + a.id} className={"anuncio-card lvl-" + a.level + (focus === a.id ? " focus" : "")}>
          {a.image && <img src={a.image} alt="" />}
          <div className="anuncio-card-body">
            <div className="anuncio-meta"><Ic name={LEVELS[a.level]?.icon} size={16} /> {LEVELS[a.level]?.label}{a.pinned && <> · <Ic name="keep" size={14} /> Fijado</>} · {fmt(a.created)}</div>
            <h3>{a.title}</h3>{a.body && <p>{a.body}</p>}
            <div style={{ display: "flex", gap: 8 }}><LinkBtn a={a} primary />{a.dismissed && a.kind !== "notificacion" && <span className="faint" style={{ fontSize: 12, alignSelf: "center" }}>Ya lo cerraste; sigue aquí en el tablón</span>}</div>
          </div>
        </article>)}</div>
      </>}
      {tab === "admin" && admin && <>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><h2 className="cp-h" style={{ margin: 0, flex: 1 }}>Publicar y gestionar</h2>
          <button className="tb-btn primary" onClick={() => setEdit({ kind: "banner", level: "info", title: "", body: "", link: "", linkLabel: "", audience: "all", starts: "", ends: "", dismissible: true, pinned: false })}><Ic name="add" /> Nuevo anuncio</button></div>
        <p className="cp-sub-h">Banners, avisos importantes y notificaciones para todas las cuentas, solo para los administradores o para las personas que elijas. Puedes programarlos con fecha de inicio y fin.</p>
        {!adm && <div className="faint">Cargando…</div>}
        {adm && !adm.items.length && <EmptyState icon="campaign" text="Todavía no hay anuncios. Crea el primero." />}
        {adm?.items.map(a => <div key={a.id} className={"anuncio-row lvl-" + a.level}>
          <Ic name={KINDS[a.kind]?.icon} size={20} />
          <div style={{ flex: 1, minWidth: 0 }}><b>{a.title}</b>
            <div className="faint" style={{ fontSize: 12 }}>{KINDS[a.kind]?.label} · {LEVELS[a.level]?.label} · {a.audience === "all" ? "Todas las cuentas" : a.audience === "admins" ? "Administradores" : `${a.audience.length} cuenta(s)`}
              {" · "}{a.live ? <span style={{ color: "var(--accent)" }}>Visible ahora</span> : a.ends && a.ends < Date.now() ? "Terminó" : "Programado"}{a.starts ? ` · desde ${fmt(a.starts)}` : ""}{a.ends ? ` · hasta ${fmt(a.ends)}` : ""}</div></div>
          <span className="faint" title="Cuántas personas lo vieron" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}><Ic name="visibility" size={15} /> {a.seen} de {a.reach}</span>
          <button className="tb-btn" onClick={() => setEdit({ ...a, starts: toLocal(a.starts), ends: toLocal(a.ends) })}><Ic name="edit" size={16} /> Editar</button>
          <button className="tb-btn icon" title="Borrar" onClick={() => setAsk(a)}><Ic name="delete" size={18} /></button>
        </div>)}
        {edit && <Editor value={edit} users={users} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); loadAdm(); refresh(); }} />}
        {ask && <Modal title="Borrar anuncio" icon="delete" width={420} onClose={() => setAsk(null)} actions={<><button className="tb-btn" onClick={() => setAsk(null)}>Cancelar</button><button className="tb-btn primary" onClick={() => del(ask)}><Ic name="delete" size={16} /> Borrar</button></>}>
          <p style={{ margin: 0 }}>¿Borrar «{ask.title}»? Desaparece del tablón y de las pantallas de todas las cuentas.</p></Modal>}
      </>}
    </div>
  </div>;
}

function Editor({ value, users, onClose, onSaved }) {
  const [f, setF] = useState(value), [img, setImg] = useState(null), [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));
  const pickedUsers = Array.isArray(f.audience) ? f.audience : [];
  const save = async () => {
    setBusy(true);
    try {
      const body = { kind: f.kind, level: f.level, title: f.title, body: f.body, link: f.link, linkLabel: f.linkLabel, audience: f.audience, dismissible: f.dismissible, pinned: f.pinned,
        starts: f.starts ? new Date(f.starts).getTime() : null, ends: f.ends ? new Date(f.ends).getTime() : null };
      const r = f.id ? await api("PUT", "anuncios/admin/" + f.id, body) : await api("POST", "anuncios/admin", body);
      if (img) { const x = await fetch(`/api/anuncios/admin/${r.item.id}/imagen`, { method: "PUT", headers: { "x-sotos": "1", "content-type": img.type || "application/octet-stream" }, body: img }); if (!x.ok) throw new Error((await x.json().catch(() => ({}))).error || "No se pudo subir la imagen"); }
      if (img === false && f.id) await fetch(`/api/anuncios/admin/${f.id}/imagen`, { method: "PUT", headers: { "x-sotos": "1" }, body: new Blob([]) });
      toast(f.id ? "Anuncio actualizado" : "Anuncio publicado", { icon: "campaign" }); onSaved();
    } catch (e) { toast(e.message, { error: true }); }
    setBusy(false);
  };
  const preview = img ? URL.createObjectURL(img) : img === false ? null : f.image;
  return <Modal title={f.id ? "Editar anuncio" : "Nuevo anuncio"} icon="campaign" width={640} onClose={onClose}
    actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" disabled={busy || !f.title.trim() || (Array.isArray(f.audience) && !f.audience.length)} onClick={save}><Ic name="send" /> {busy ? "Publicando…" : f.id ? "Guardar" : "Publicar"}</button></>}>
    <div className="anuncio-editor">
      <div className="anuncio-kinds">{Object.entries(KINDS).map(([k, v]) => <button key={k} type="button" className={"anuncio-kind" + (f.kind === k ? " on" : "")} aria-pressed={f.kind === k} onClick={() => setF(s => ({ ...s, kind: k }))}><Ic name={v.icon} size={22} /><b>{v.label}</b><span>{v.desc}</span></button>)}</div>
      <label>Título<input className="sc-input" value={f.title} maxLength={140} onChange={set("title")} placeholder="Ej.: El viernes no hay servicio de 6 a 8 p. m." autoFocus /></label>
      <label>Texto<textarea className="sc-input" rows={4} value={f.body} maxLength={4000} onChange={set("body")} placeholder="Los detalles (opcional)" /></label>
      <div className="anuncio-2">
        <label>Nivel<select className="sc-input" value={f.level} onChange={set("level")}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <label>Para quién<select className="sc-input" value={Array.isArray(f.audience) ? "some" : f.audience} onChange={e => setF(s => ({ ...s, audience: e.target.value === "some" ? [] : e.target.value }))}>
          <option value="all">Todas las cuentas</option><option value="admins">Solo administradores</option><option value="some">Cuentas que elija…</option></select></label>
      </div>
      {Array.isArray(f.audience) && <div className="anuncio-people">{users.filter(u => !u.disabled).map(u => <button key={u.id} type="button" className={"chip" + (pickedUsers.includes(u.id) ? " on" : "")} onClick={() => setF(s => ({ ...s, audience: pickedUsers.includes(u.id) ? pickedUsers.filter(x => x !== u.id) : [...pickedUsers, u.id] }))}>{u.name}</button>)}</div>}
      <div className="anuncio-2">
        <label>Enlace (opcional)<input className="sc-input" value={f.link || ""} onChange={set("link")} placeholder="https://…" /></label>
        <label>Texto del botón<input className="sc-input" value={f.linkLabel || ""} maxLength={40} onChange={set("linkLabel")} placeholder="Abrir" /></label>
      </div>
      <div className="anuncio-2">
        <label>Desde (opcional)<input className="sc-input" type="datetime-local" value={f.starts || ""} onChange={set("starts")} /></label>
        <label>Hasta (opcional)<input className="sc-input" type="datetime-local" value={f.ends || ""} onChange={set("ends")} /></label>
      </div>
      <div className="anuncio-img">
        {preview ? <img src={preview} alt="Vista previa de la imagen" /> : <div className="anuncio-img-empty"><Ic name="image" size={28} /></div>}
        <div style={{ display: "grid", gap: 6 }}>
          <label className="tb-btn" style={{ cursor: "pointer" }}><Ic name="add_photo_alternate" size={16} /> {preview ? "Cambiar imagen" : "Agregar imagen"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={e => { const x = e.target.files?.[0]; if (x && x.size > 5 * 1024 * 1024) return toast("La imagen puede pesar hasta 5 MB", { error: true }); if (x) setImg(x); }} /></label>
          {preview && <button type="button" className="tb-btn" onClick={() => setImg(false)}><Ic name="hide_image" size={16} /> Quitar imagen</button>}
          <span className="faint" style={{ fontSize: 12 }}>PNG, JPEG, WebP o GIF, hasta 5 MB</span>
        </div>
      </div>
      <label className="anuncio-check"><input type="checkbox" checked={!!f.dismissible} onChange={set("dismissible")} /> Las personas pueden cerrarlo</label>
      <label className="anuncio-check"><input type="checkbox" checked={!!f.pinned} onChange={set("pinned")} /> Fijarlo arriba del tablón</label>
    </div>
  </Modal>;
}
