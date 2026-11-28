/* ============================================================
   Sotos — WhatsApp Business (API oficial de Meta)
   Bandeja compartida del número de empresa: las cuentas que el administrador autoriza
   atienden los chats. Habla solo con /api/wacloud (el token de Meta nunca llega al navegador).
   Regla de Meta: texto libre dentro de las 24 h desde el último mensaje del cliente; después, plantillas.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, EmptyState, Modal, toast } from "./ui.jsx";
import { api, onServer } from "./api.js";
import * as vfs from "./vfs.js";
import { fmtSize } from "./vfs.js";
import { PersonAvatar } from "./contacts.jsx";
const { useState, useEffect, useRef, useCallback } = React;

const hhmm = (t) => new Date(t).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (t) => { const d = new Date(t), n = new Date(), y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? "Hoy" : d.toDateString() === y.toDateString() ? "Ayer" : d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" }); };
const when = (t) => !t ? "" : new Date(t).toDateString() === new Date().toDateString() ? hhmm(t) : new Date(t).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
const KIND = { image: "Foto", video: "Video", audio: "Audio", document: "Documento", sticker: "Sticker", location: "Ubicación", template: "Plantilla", reaction: "Reacción", button: "Botón", interactive: "Respuesta" };
const phone = (wa) => "+" + wa;
const media = (id) => `/api/wacloud/media/${encodeURIComponent(id)}`;

/** ¿esta cuenta puede usar WhatsApp Business? (null = aún no se sabe) */
export function useBizWa(enabled) {
  const [info, setInfo] = useState(null);
  useEffect(() => { if (!enabled) { setInfo({ allowed: false }); return; } api("GET", "wacloud/status").then(setInfo).catch(() => setInfo({ allowed: false })); }, [enabled]);
  return info;
}

function Bubble({ m }) {
  const md = m.media, mime = md?.mime || "";
  const body = () => {
    if (!md) return m.type === "location" && m.body ? <span><Ic name="location_on" size={16} /> {m.body}</span> : null;
    if (m.type === "image" || m.type === "sticker" || mime.startsWith("image/")) return <a href={media(md.id)} target="_blank" rel="noopener"><img className={m.type === "sticker" ? "wa-sticker" : "wa-img"} src={media(md.id)} loading="lazy" alt={m.body || "Foto"} /></a>;
    if (m.type === "video" || mime.startsWith("video/")) return <video className="wa-img" src={media(md.id)} controls preload="none" />;
    if (m.type === "audio" || mime.startsWith("audio/")) return <audio src={media(md.id)} controls preload="none" style={{ width: 260 }} />;
    return <div className="wa-doc"><Ic name="description" size={26} /><span><b>{md.name || m.body || "Documento"}</b></span><a className="tb-btn icon" title="Descargar" href={media(md.id)} download={md.name || "documento"}><Ic name="download" /></a></div>;
  };
  const showText = m.body && !(md && (m.body === md.name)) && m.type !== "location";
  const st = m.status;
  return (
    <div className={"wa-msg" + (m.dir === "out" ? " me" : "")}>
      <div className="wa-bubble">
        {m.type === "template" && <div className="wa-sender">Plantilla</div>}
        {body()}
        {showText && <div className="wa-text">{m.body}</div>}
        {!showText && !md && m.type !== "text" && !(m.type === "location" && m.body) && <span className="faint">{KIND[m.type] || "Mensaje"}</span>}
        <div className="wa-meta">{hhmm(m.ts)}{m.dir === "out" && (st === "failed" ? <Ic name="error" size={14} title="No se entregó" style={{ color: "var(--danger, #b3261e)" }} /> : <Ic name={st === "delivered" || st === "read" ? "done_all" : "done"} size={14} style={{ color: st === "read" ? "var(--accent)" : undefined }} />)}</div>
      </div>
    </div>
  );
}

function TemplatePicker({ wa, onClose, onSent }) {
  const [list, setList] = useState(null), [note, setNote] = useState(""), [sel, setSel] = useState(null), [params, setParams] = useState([]), [busy, setBusy] = useState(false);
  useEffect(() => { api("GET", "wacloud/templates").then(r => { setList(r.templates || []); setNote(r.note || ""); }).catch(e => { setList([]); setNote(e.message); }); }, []);
  const count = sel ? new Set((sel.body.match(/\{\{\d+\}\}/g) || [])).size : 0;
  useEffect(() => setParams(Array(count).fill("")), [sel?.name, sel?.lang]);
  const send = async () => { setBusy(true); try { await api("POST", `wacloud/chats/${wa}/template`, { name: sel.name, lang: sel.lang, params }); toast("Plantilla enviada", { icon: "send" }); onSent(); onClose(); } catch (e) { toast(e.message, { error: true }); } setBusy(false); };
  return (
    <Modal title="Enviar una plantilla" onClose={onClose} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" disabled={!sel || busy || params.some(p => !p.trim())} onClick={send}><Ic name="send" /> Enviar</button></>}>
      <div className="faint" style={{ fontSize: 12.5, marginBottom: 10 }}>Fuera de las 24 horas desde el último mensaje del cliente, WhatsApp solo deja escribir con plantillas aprobadas por Meta. Se crean en el administrador de WhatsApp de Meta.</div>
      {!list && <div className="faint">Cargando plantillas…</div>}
      {list && !list.length && <div className="faint">{note || "No hay plantillas aprobadas."}</div>}
      <div style={{ display: "grid", gap: 6, maxHeight: 240, overflow: "auto" }}>
        {list?.map(t => <button key={t.name + t.lang} className={"tb-btn" + (sel === t ? " primary" : "")} style={{ justifyContent: "flex-start", textAlign: "left", height: "auto", padding: "8px 10px" }} onClick={() => setSel(t)}>
          <span><b>{t.name}</b> <span className="faint">· {t.lang} · {t.category?.toLowerCase()}</span><br /><span style={{ fontSize: 12.5 }}>{t.body}</span></span></button>)}
      </div>
      {params.map((p, i) => <label key={i} style={{ display: "grid", gap: 4, marginTop: 8, fontSize: 13 }}>Valor de {`{{${i + 1}}}`}<input className="input" value={p} onChange={e => setParams(l => l.map((x, j) => j === i ? e.target.value : x))} /></label>)}
    </Modal>
  );
}

function Conversation({ wa, name, onBack }) {
  const [data, setData] = useState(null), [text, setText] = useState(""), [busy, setBusy] = useState(false), [pick, setPick] = useState(false), [tpl, setTpl] = useState(false);
  const box = useRef(null), stick = useRef(true);
  const load = useCallback(() => api("GET", `wacloud/chats/${wa}`).then(setData).catch(e => toast(e.message, { error: true })), [wa]);
  useEffect(() => { setData(null); stick.current = true; load(); api("POST", `wacloud/chats/${wa}/read`).catch(() => {}); }, [wa]);
  useEffect(() => { const on = (e) => { const d = e.detail || {}; if (d.wa_id !== wa) return; if (d.type === "msg" || d.type === "status") load(); if (d.type === "msg") api("POST", `wacloud/chats/${wa}/read`).catch(() => {}); };
    window.addEventListener("sotos-wac", on); return () => window.removeEventListener("sotos-wac", on); }, [wa]);
  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [data]);
  const send = async (extra) => { const t = text.trim(); if (!t && !extra) return; setBusy(true); stick.current = true;
    try { if (extra) await api("POST", `wacloud/chats/${wa}/file`, extra); else { await api("POST", `wacloud/chats/${wa}/send`, { text: t }); setText(""); } await load(); } catch (e) { toast(e.message, { error: true }); } setBusy(false); };
  const files = []; if (pick) vfs.walk(n => { if (!n.children && n.size > 0 && n.size < 100e6) files.push(n); });
  const open = data?.open; let lastDay = "";
  return (
    <div className="wa-conv">
      <div className="wa-conv-head"><button className="tb-btn icon wa-back" onClick={onBack}><Ic name="arrow_back" /></button><PersonAvatar name={data?.name || name || phone(wa)} size={34} /><div><b>{data?.name || name || phone(wa)}</b><div className="faint" style={{ fontSize: 11.5 }}>{phone(wa)}</div></div></div>
      <div className="wa-msgs" ref={box} onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        {!data && <div className="faint" style={{ padding: 20 }}>Cargando…</div>}
        {data && !data.messages.length && <EmptyState icon="forum" text="Aún no hay mensajes con este número. Para escribir primero, usa una plantilla aprobada." />}
        {data?.messages.map(m => { const dl = dayLabel(m.ts), sep = dl !== lastDay; lastDay = dl; return <React.Fragment key={m.id}>{sep && <div className="wa-day"><span>{dl}</span></div>}<Bubble m={m} /></React.Fragment>; })}
      </div>
      {data && !open && <div className="proxy-bar"><Ic name="schedule" size={14} /> Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp solo deja enviar una plantilla aprobada. <button className="tb-btn" style={{ marginLeft: 8 }} onClick={() => setTpl(true)}>Elegir plantilla</button></div>}
      {pick && <div className="wa-pick">{files.slice(0, 200).map(n => <button key={n.id} onClick={() => { setPick(false); send({ nodeId: n.id }); }}><Ic name="description" size={16} /> {n.name} <span className="faint">{fmtSize(n.size)}</span></button>)}{!files.length && <div className="faint" style={{ padding: 10 }}>No hay archivos para enviar.</div>}</div>}
      <div className="wa-compose">
        <button className="tb-btn icon" title="Enviar una plantilla" onClick={() => setTpl(true)}><Ic name="description" /></button>
        <button className="tb-btn icon" title="Enviar un archivo de Sotos" disabled={!open} onClick={() => { vfs.flush?.().catch(() => {}); setPick(p => !p); }}><Ic name="attach_file" /></button>
        <textarea rows={1} placeholder={open ? "Escribe un mensaje" : "Fuera de la ventana de 24 horas"} disabled={!open} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="tb-btn primary icon" title="Enviar" disabled={busy || !open || !text.trim()} onClick={() => send()}><Ic name="send" /></button>
      </div>
      {tpl && <TemplatePicker wa={wa} onClose={() => setTpl(false)} onSent={load} />}
    </div>
  );
}

export function BusinessWhatsApp({ info, onPersonal }) {
  const [chats, setChats] = useState(null), [sel, setSel] = useState(null), [q, setQ] = useState(""), [newChat, setNewChat] = useState(null);
  const loadChats = useCallback(() => api("GET", "wacloud/chats").then(r => setChats(r.chats || [])).catch(e => { setChats([]); toast(e.message, { error: true }); }), []);
  useEffect(() => { loadChats(); let t = null;
    const off = onServer("wac", (d) => { window.dispatchEvent(new CustomEvent("sotos-wac", { detail: d })); clearTimeout(t); t = setTimeout(loadChats, 300); });
    return () => { off(); clearTimeout(t); }; }, []);
  const list = (chats || []).filter(c => !q || (c.name || "").toLowerCase().includes(q.toLowerCase()) || c.wa_id.includes(q.replace(/\D/g, "") || "~"));
  const cur = sel && (chats || []).find(c => c.wa_id === sel);
  return (
    <div className={"app wa-app" + (sel ? " has-chat" : "")}>
      <div className="wa-side">
        <div className="wa-side-head">
          <div className="search-box" style={{ flex: 1 }}><Ic name="search" size={16} /><input placeholder="Buscar chat o número" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="tb-btn icon" title="Escribir a un número" onClick={() => setNewChat("")}><Ic name="add_comment" /></button>
          {onPersonal && <button className="tb-btn icon" title="Ir a mi WhatsApp personal" onClick={onPersonal}><Ic name="person" /></button>}
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          {!chats && <div className="faint" style={{ padding: 16 }}>Cargando chats…</div>}
          {chats && !list.length && <EmptyState icon="forum" text={q ? "Sin resultados" : "Aún no hay chats. Los mensajes que lleguen al número de la empresa aparecerán aquí."} />}
          {list.map(c => <div key={c.wa_id} className={"wa-chat" + (sel === c.wa_id ? " sel" : "") + (c.unread ? " unread" : "")} onClick={() => { setSel(c.wa_id); if (c.unread) setChats(l => l.map(x => x.wa_id === c.wa_id ? { ...x, unread: 0 } : x)); }}>
            <PersonAvatar name={c.name || phone(c.wa_id)} size={40} />
            <div className="wa-chat-main"><div className="wa-chat-top"><b>{c.name || phone(c.wa_id)}</b><span className="faint">{when(c.last_ts)}</span></div>
              <div className="wa-chat-sub"><span>{c.last_dir === "out" ? "Tú: " : ""}{c.last || ""}</span>{c.unread > 0 && <em>{c.unread}</em>}</div></div>
          </div>)}
        </div>
        <div className="faint wa-me">WhatsApp Business{info?.number ? ` · ${info.number}` : ""} · API oficial</div>
      </div>
      {cur || sel ? <Conversation key={sel} wa={sel} name={cur?.name} onBack={() => setSel(null)} /> : <div className="wa-conv wa-empty"><EmptyState icon="forum" text="Elige un chat para atenderlo" /></div>}
      {newChat !== null && <Modal title="Escribir a un número" onClose={() => setNewChat(null)} actions={<><button className="tb-btn" onClick={() => setNewChat(null)}>Cancelar</button><button className="tb-btn primary" disabled={!/^\d{6,15}$/.test(newChat.replace(/\D/g, ""))} onClick={() => { setSel(newChat.replace(/\D/g, "")); setNewChat(null); }}>Abrir</button></>}>
        <label style={{ display: "grid", gap: 6, fontSize: 13 }}>Número con el código del país<input className="input" autoFocus placeholder="57 300 123 4567" value={newChat} onChange={e => setNewChat(e.target.value)} /></label>
        <div className="faint" style={{ fontSize: 12, marginTop: 8 }}>Si el cliente no te escribió en las últimas 24 horas, el primer mensaje tiene que ser una plantilla aprobada.</div>
      </Modal>}
    </div>
  );
}
