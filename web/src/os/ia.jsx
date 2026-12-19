/* ============================================================
   Sotos — IA opcional en el escritorio (Ollama o un servicio compatible con OpenAI)
   Solo aparece si el administrador la configuró. © 2026 Sebastian Sotomontes
   ============================================================ */
import React, { useEffect, useRef, useState } from "react";
import { Ic, Modal, toast } from "./ui.jsx";
import { api } from "./api.js";
import * as vfs from "./vfs.js";

let info = { enabled: false, model: null };
const subs = new Set();
/** pregunta al servidor si hay IA (una vez por sesión, o de nuevo con force) */
export function loadIa(force = false) {
  if (vfs.getState().mode !== "cloud") { info = { enabled: false, model: null }; subs.forEach(f => f(info)); return Promise.resolve(info); }
  if (loadIa.p && !force) return loadIa.p;
  return (loadIa.p = api("GET", "ia").then(r => { info = { enabled: !!r.enabled, model: r.model || null }; subs.forEach(f => f(info)); return info; }).catch(() => info));
}
export const iaEnabled = () => info.enabled;
// al entrar o salir de la cuenta se vuelve a preguntar
let lastMode = null, lastUser = null;
vfs.subscribe(() => { const s = vfs.getState(), u = s.user?.id || null; if (s.mode !== lastMode || u !== lastUser) { lastMode = s.mode; lastUser = u; loadIa.p = null; loadIa(); } });
export function useIa() { const [s, setS] = useState(info); useEffect(() => { subs.add(setS); loadIa(); return () => subs.delete(setS); }, []); return s; }

const READABLE = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|m?js|jsx|tsx?|py|java|c|h|cpp|cs|go|rs|rb|php|sh|ps1|sql|ya?ml|toml|ini|log|srt|vtt|docx|xlsx|pptx|odt|ods|odp|pdf)$/i;
export const iaCanRead = (node) => !!node && !node.children && READABLE.test(node.name || "");

/** pide a la IA y va entregando el texto a onText; devuelve el texto completo */
export async function askIa(path, body, { onText, signal } = {}) {
  const r = await api("POST", "ia/" + path, body, { raw: true, signal });
  const rd = r.body.getReader(), dec = new TextDecoder(); let all = "";
  for (;;) { const { done, value } = await rd.read(); if (done) break; const t = dec.decode(value, { stream: true }); all += t; onText?.(all); }
  return all;
}

/** texto con formato mínimo (títulos, viñetas, negritas) sin HTML de la IA */
export function IaText({ text }) {
  return <div className="ia-text">{String(text || "").split("\n").map((l, i) => {
    const bold = (s) => s.split(/(\*\*[^*]+\*\*)/).map((p, j) => p.startsWith("**") && p.endsWith("**") ? <b key={j}>{p.slice(2, -2)}</b> : p);
    if (/^#{1,4}\s/.test(l)) return <div key={i} className="ia-h">{bold(l.replace(/^#+\s*/, ""))}</div>;
    if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) return <div key={i} className="ia-li">{bold(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</div>;
    return l.trim() ? <p key={i}>{bold(l)}</p> : <div key={i} className="ia-gap" />;
  })}</div>;
}

const TASKS = [["resumir", "Resumir", "summarize"], ["puntos", "Fechas, cifras y tareas", "checklist"], ["preguntar", "Preguntar", "help"]];

/** ventana para resumir o preguntar sobre un archivo del Drive */
export function IaFileDialog({ id, onClose }) {
  const node = vfs.node(id);
  const [task, setTask] = useState("resumir"), [ask, setAsk] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const ac = useRef(null);
  const run = async (t = task) => {
    ac.current?.abort(); const c = new AbortController(); ac.current = c;
    setText(""); setErr(""); setBusy(true);
    try { await vfs.flush?.(); await askIa("archivo", { id, task: t, ask }, { onText: setText, signal: c.signal }); }
    catch (e) { if (e.name !== "AbortError") setErr(e.message); }
    if (ac.current === c) setBusy(false);
  };
  useEffect(() => { if (node) run("resumir"); return () => ac.current?.abort(); }, []);
  if (!node) return null;
  const save = async () => {
    const dir = vfs.parentOf(id) || vfs.getState().root, name = vfs.uniqueName(dir, node.name.replace(/\.[^.]+$/, "") + (task === "puntos" ? " - puntos" : " - resumen") + ".md");
    try { await vfs.create(dir.id, name, new Blob([text], { type: "text/markdown" })); toast(`Guardado «${name}»`, { icon: "save" }); } catch (e) { toast(e.message, { error: true }); }
  };
  return <Modal title={"IA · " + node.name} icon="wand_stars" onClose={onClose} width={620}
    actions={<>{text && !busy && <button className="tb-btn" onClick={() => navigator.clipboard.writeText(text).then(() => toast("Copiado", { icon: "content_copy" }))}><Ic name="content_copy" /> Copiar</button>}
      {text && !busy && <button className="tb-btn" onClick={save}><Ic name="save" /> Guardar junto al archivo</button>}
      <button className="tb-btn primary" onClick={onClose}>Cerrar</button></>}>
    <div className="ia-tabs">{TASKS.map(([k, l, ic]) => <button key={k} className={"chip" + (task === k ? " on" : "")} disabled={busy && task === k} onClick={() => { setTask(k); if (k !== "preguntar") run(k); else { setText(""); setErr(""); } }}><Ic name={ic} size={16} /> {l}</button>)}</div>
    {task === "preguntar" && <form className="ia-ask" onSubmit={e => { e.preventDefault(); if (ask.trim()) run("preguntar"); }}>
      <input className="sc-input" autoFocus value={ask} onChange={e => setAsk(e.target.value)} placeholder="Por ejemplo: ¿qué fecha de entrega aparece?" style={{ margin: 0, flex: 1 }} />
      <button className="tb-btn primary" disabled={busy || !ask.trim()}><Ic name="send" /></button></form>}
    <div className="ia-out" aria-live="polite">
      {err ? <div className="ia-err"><Ic name="error" size={18} /> {err}</div> : text ? <IaText text={text} /> : busy ? <div className="faint">Leyendo el documento…</div> : <div className="faint">Escribe tu pregunta.</div>}
    </div>
    <div className="faint ia-foot">Respuesta generada por IA con {info.model || "el modelo del servidor"}: revisa lo importante antes de usarlo.</div>
  </Modal>;
}

/** ventana pequeña para escribir con IA (correo, notas): devuelve el texto con onUse */
export function IaWriteDialog({ title = "Redactar con IA", task = "redactar", context = "", placeholder = "¿Qué quieres escribir? Por ejemplo: responde que acepto la reunión del jueves y pide la agenda", onUse, onClose }) {
  const [ask, setAsk] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""); const ac = useRef(null);
  useEffect(() => () => ac.current?.abort(), []);
  const run = async () => {
    ac.current?.abort(); const c = new AbortController(); ac.current = c; setText(""); setErr(""); setBusy(true);
    const content = (context ? `Contexto:\n${context.slice(0, 20000)}\n\n` : "") + "Indicaciones: " + ask;
    try { await askIa("chat", { task, messages: [{ role: "user", content }] }, { onText: setText, signal: c.signal }); } catch (e) { if (e.name !== "AbortError") setErr(e.message); }
    if (ac.current === c) setBusy(false);
  };
  return <Modal title={title} icon="wand_stars" onClose={onClose} width={560}
    actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button>
      <button className="tb-btn primary" disabled={!text || busy} onClick={() => { onUse(text.trim()); onClose(); }}><Ic name="check" /> Usar este texto</button></>}>
    <form className="ia-ask" onSubmit={e => { e.preventDefault(); if (ask.trim()) run(); }}>
      <textarea className="sc-input" autoFocus rows={3} value={ask} onChange={e => setAsk(e.target.value)} placeholder={placeholder} style={{ margin: 0, flex: 1, resize: "vertical" }}
        onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && ask.trim()) run(); }} />
      <button className="tb-btn primary" disabled={busy || !ask.trim()}>{busy ? "Escribiendo…" : <><Ic name="wand_stars" /> Escribir</>}</button>
    </form>
    {(text || err) && <div className="ia-out">{err ? <div className="ia-err"><Ic name="error" size={18} /> {err}</div> : <IaText text={text} />}</div>}
  </Modal>;
}

/** respuesta de la IA sobre un texto ya dado (p. ej. explicar código) */
export function IaExplainDialog({ title, text: input, task = "explicar", onClose }) {
  const [text, setText] = useState(""), [busy, setBusy] = useState(true), [err, setErr] = useState("");
  useEffect(() => { const c = new AbortController();
    askIa("chat", { task, messages: [{ role: "user", content: input.slice(0, 40000) }] }, { onText: setText, signal: c.signal }).catch(e => { if (e.name !== "AbortError") setErr(e.message); }).finally(() => setBusy(false));
    return () => c.abort(); }, []);
  return <Modal title={title} icon="wand_stars" onClose={onClose} width={620}
    actions={<>{text && !busy && <button className="tb-btn" onClick={() => navigator.clipboard.writeText(text).then(() => toast("Copiado", { icon: "content_copy" }))}><Ic name="content_copy" /> Copiar</button>}<button className="tb-btn primary" onClick={onClose}>Cerrar</button></>}>
    <div className="ia-out">{err ? <div className="ia-err"><Ic name="error" size={18} /> {err}</div> : text ? <IaText text={text} /> : <div className="faint">Pensando…</div>}</div>
    <div className="faint ia-foot">Respuesta generada por IA: revísala antes de usarla.</div>
  </Modal>;
}

/** panel del administrador: Administración → IA */
export function IaSettings() {
  const [c, setC] = useState(null), [models, setModels] = useState([]), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const load = () => api("GET", "ia/config").then(setC).catch(e => setMsg(e.message));
  useEffect(() => { load(); }, []);
  if (!c) return <div className="faint" style={{ padding: 10 }}>{msg || "Cargando…"}</div>;
  const set = (k, v) => setC(s => ({ ...s, [k]: v }));
  const provider = (p) => setC(s => ({ ...s, provider: p, url: s.presets[p] }));
  const list = async () => { setBusy(true); setMsg(""); try { const r = await api("POST", "ia/config/modelos", { url: c.url, key: key || undefined }); setModels(r.models); if (!r.models.length) setMsg(c.provider === "ollama" ? "Ollama no tiene modelos. Descarga uno en el servidor, por ejemplo: ollama pull llama3.2" : "El servicio no devolvió modelos."); } catch (e) { setMsg(e.message); } setBusy(false); };
  const save = async (extra = {}) => { setBusy(true); setMsg(""); try { const r = await api("PUT", "ia/config", { enabled: c.enabled, provider: c.provider, url: c.url, model: c.model, adminsOnly: c.adminsOnly, maxChars: c.maxChars, ...(key ? { key } : {}), ...extra }); setC(s => ({ ...s, ...r })); setKey(""); loadIa(true); toast("IA guardada", { icon: "check" }); } catch (e) { setMsg(e.message); } setBusy(false); };
  const test = async () => { setBusy(true); setMsg(""); try { const r = await api("POST", "ia/config/prueba"); setMsg(`Respondió «${r.text}» en ${(r.ms / 1000).toFixed(1)} s.`); } catch (e) { setMsg(e.message); } setBusy(false); };
  return <>
    <div className="admin-sub">Inteligencia artificial (opcional)</div>
    <div className="faint" style={{ fontSize: 12.5, marginBottom: 10, maxWidth: 640 }}>Con IA, las personas pueden resumir documentos, hacer preguntas sobre un archivo, redactar correos y pedir que se explique un código. Con <b>Ollama</b> todo se queda en tu servidor; con un servicio externo, el texto de lo que se pide sale hacia ese servicio.</div>
    <div className="admin-line"><span>Servicio</span>
      <button className={"chip" + (c.provider === "ollama" ? " on" : "")} onClick={() => provider("ollama")}>Ollama (en tu servidor)</button>
      <button className={"chip" + (c.provider === "openai" ? " on" : "")} onClick={() => provider("openai")}>Compatible con OpenAI</button></div>
    <div className="admin-line"><span>Dirección</span><input className="sc-input" value={c.url} onChange={e => set("url", e.target.value)} style={{ width: 320, margin: 0 }} /></div>
    {c.provider === "openai" && <div className="admin-line"><span>Clave de la API</span><input className="sc-input" type="password" autoComplete="new-password" value={key} onChange={e => setKey(e.target.value)} placeholder={c.hasKey ? "•••••••• (guardada, cifrada)" : "sk-…"} style={{ width: 260, margin: 0 }} />
      {c.hasKey && <button className="tb-btn" disabled={busy} onClick={() => save({ key: null })}>Borrar la clave</button>}</div>}
    <div className="admin-line"><span>Modelo</span>
      {models.length ? <select className="sc-input" value={c.model} onChange={e => set("model", e.target.value)} style={{ width: 260, margin: 0 }}><option value="">Elige un modelo…</option>{models.map(m => <option key={m}>{m}</option>)}</select>
        : <input className="sc-input" value={c.model} onChange={e => set("model", e.target.value)} placeholder={c.provider === "ollama" ? "llama3.2" : "gpt-4o-mini"} style={{ width: 260, margin: 0 }} />}
      <button className="tb-btn" disabled={busy} onClick={list}><Ic name="list" /> Ver modelos</button></div>
    <div className="admin-line"><span>Quién la usa</span>
      <button className={"chip" + (!c.adminsOnly ? " on" : "")} onClick={() => set("adminsOnly", false)}>Todas las cuentas</button>
      <button className={"chip" + (c.adminsOnly ? " on" : "")} onClick={() => set("adminsOnly", true)}>Solo administradores</button></div>
    <div className="admin-line"><span>Texto máximo por pedido</span><input className="sc-input" type="number" min={2000} step={1000} value={c.maxChars} onChange={e => set("maxChars", +e.target.value)} style={{ width: 110, margin: 0 }} /><span className="faint" style={{ fontSize: 12 }}>caracteres (los modelos pequeños leen menos)</span></div>
    <div className="admin-line"><span>Estado</span>
      <button className={"chip" + (c.enabled ? " on" : "")} onClick={() => set("enabled", true)}>Encendida</button>
      <button className={"chip" + (!c.enabled ? " on" : "")} onClick={() => set("enabled", false)}>Apagada</button></div>
    <div className="admin-line"><span /><button className="tb-btn primary" disabled={busy} onClick={() => save()}>Guardar</button>
      <button className="tb-btn" disabled={busy || !c.model} onClick={test}><Ic name="bolt" /> Probar</button></div>
    {msg && <div className="faint" style={{ fontSize: 12.5, marginTop: 6 }}>{msg}</div>}
  </>;
}
