/* ============================================================
   Sotos — personalidad Moderno: lanzador por categorías y ajustes rápidos
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { APPS, appAllowed } from "./data.jsx";
import * as vfs from "./vfs.js";
import { useVfs } from "./vfs.js";
import { Ic, Tile, Avatar } from "./ui.jsx";
import { sotosVersion } from "./api.js";
import { CATEGORIES, categoryOf } from "./personalidades.js";
import { eraSoundsOn, setEraSounds, playUi } from "./sonidos.js";
const { useState, useEffect, useRef, useMemo } = React;

/** cierra el panel al hacer clic fuera o con Escape */
function useDismiss(ref, onClose, ignore) {
  useEffect(() => {
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !(ignore && e.target.closest?.(ignore))) onClose(); };
    const key = (e) => { if (e.key === "Escape") onClose(); };
    const t = setTimeout(() => document.addEventListener("mousedown", down), 0);
    document.addEventListener("keydown", key);
    return () => { clearTimeout(t); document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [onClose]);
}

export const launchable = (user) => APPS.filter(a => !a.hidden && a.id !== "launchpad" && a.id !== "web" && appAllowed(a.id, user));

export function ModernLauncher({ onApp, onClose, profile, onLogout }) {
  const ref = useRef(null), [q, setQ] = useState(""), [cat, setCat] = useState("todas"), [sel, setSel] = useState(0);
  const user = vfs.getState().user;
  useDismiss(ref, onClose, ".dock-launcher");
  const all = useMemo(() => launchable(user), [user]);
  const cats = CATEGORIES.filter(([id]) => id === "todas" || all.some(a => categoryOf(a.id) === id));
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const list = all.filter(a => (cat === "todas" || categoryOf(a.id) === cat) && norm(a.name).includes(norm(q.trim())));
  useEffect(() => setSel(0), [q, cat]);
  const open = (id) => { onClose(); onApp(id); };
  const keys = (e) => {
    const cols = 6;
    if (e.key === "Enter" && list[sel]) { e.preventDefault(); open(list[sel].id); }
    else if (e.key === "ArrowRight") { e.preventDefault(); setSel(s => Math.min(list.length - 1, s + 1)); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setSel(s => Math.min(list.length - 1, s + cols)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel(s => Math.max(0, s - cols)); }
  };
  return (
    <div className="ml-panel" ref={ref} role="dialog" aria-label="Aplicaciones" onKeyDown={keys}>
      <div className="ml-search"><Ic name="search" size={20} />
        <input autoFocus placeholder="Buscar apps" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar apps" /></div>
      <div className="ml-chips" role="tablist">
        {cats.map(([id, label, icon]) => <button key={id} role="tab" aria-selected={cat === id} className={"ml-chip" + (cat === id ? " on" : "")} onClick={() => setCat(id)}><Ic name={icon} size={16} />{label}</button>)}
      </div>
      <div className="ml-grid">
        {list.map((a, i) => <button key={a.id} className={"ml-app" + (i === sel ? " sel" : "")} onClick={() => open(a.id)} onMouseEnter={() => setSel(i)}
          draggable onDragStart={e => { e.dataTransfer.setData("application/x-sotos-app", a.id); e.dataTransfer.effectAllowed = "copyMove"; }}>
          <Tile icon={a.icon} color={a.color} size={46} app={a.id} /><span>{a.name}</span></button>)}
        {!list.length && <div className="ml-empty">Ninguna app coincide con «{q}»</div>}
      </div>
      <div className="ml-foot">
        <span className="ml-me"><Avatar profile={profile} size={28} /><b>{profile?.name || "Invitado"}</b></span>
        <button className="ml-icon" title="Ajustes" aria-label="Ajustes" onClick={() => open("settings")}><Ic name="settings" /></button>
        <button className="ml-icon" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={() => { onClose(); onLogout(); }}><Ic name="power_settings_new" /></button>
      </div>
    </div>
  );
}

export function QuickSettings({ settings, update, onApp, onClose }) {
  const ref = useRef(null); useDismiss(ref, onClose, ".qs-trigger");
  const mode = useVfs(s => s.mode), sync = useVfs(s => s.sync), user = useVfs(s => s.user);
  const [ver, setVer] = useState(null), [lan, setLan] = useState([]), [online, setOnline] = useState(navigator.onLine), [snd, setSnd] = useState(eraSoundsOn()), [, tick] = useState(0);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i); }, []);
  useEffect(() => {
    if (mode === "cloud") { sotosVersion().then(setVer); fetch("/api/info").then(r => r.ok ? r.json() : null).then(j => setLan(j?.lan || [])).catch(() => {}); }
    const f = () => setOnline(navigator.onLine); window.addEventListener("online", f); window.addEventListener("offline", f);
    const fs = () => tick(x => x + 1); document.addEventListener("fullscreenchange", fs);
    return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); document.removeEventListener("fullscreenchange", fs); };
  }, [mode]);
  const server = mode !== "cloud" ? ["guest", "Modo invitado", "Los archivos están solo en este navegador"]
    : !online || sync.status === "offline" ? ["bad", "Sin conexión", sync.pending ? `${sync.pending} cambio(s) esperan para subir` : "Se reconecta solo"]
    : sync.status === "auth" ? ["bad", "Sesión caducada", "Vuelve a iniciar sesión"]
    : ["ok", "Conectado", sync.status === "syncing" ? "Sincronizando…" : "Todo sincronizado"];
  const pct = sync.quota ? Math.min(100, Math.round((sync.used || 0) / sync.quota * 100)) : null;
  const dark = settings.theme === "dark", full = !!document.fullscreenElement;
  const toggles = [
    ["dark_mode", "Oscuro", dark, () => update("theme", dark ? "light" : "dark")],
    [snd ? "volume_up" : "volume_off", "Sonidos", snd, () => { setEraSounds(!snd); setSnd(!snd); if (!snd) setTimeout(() => playUi("aviso"), 30); }],
    ["fullscreen", "Pantalla completa", full, () => { (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }],
  ];
  const go = (id) => { onClose(); onApp(id); };
  return (
    <div className="qs-panel" ref={ref} role="dialog" aria-label="Ajustes rápidos">
      <div className="qs-clock"><b>{now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: !settings.clock24 })}</b>
        <span>{now.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</span></div>
      <div className="qs-card">
        <div className="qs-row"><span className={"qs-state " + server[0]} aria-hidden="true" /><b>{server[1]}</b></div>
        <div className="qs-sub">{server[2]}</div>
        {mode === "cloud" && <dl className="qs-facts">
          <dt>Dirección</dt><dd>{location.host}</dd>
          {lan.length > 0 && <><dt>En tu red</dt><dd>{lan.map(u => u.replace(/^https?:\/\//, "")).join(", ")}</dd></>}
          {ver && <><dt>Versión</dt><dd>Sotos {ver}</dd></>}
        </dl>}
      </div>
      {pct !== null && <div className="qs-card">
        <div className="qs-row"><Ic name="cloud" size={18} /><b>Almacenamiento</b><span className="qs-right">{pct} %</span></div>
        <div className="qs-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: pct + "%" }} /></div>
        <div className="qs-sub">{vfs.fmtSize(sync.used || 0)} de {vfs.fmtSize(sync.quota)}</div>
      </div>}
      <div className="qs-toggles">
        {toggles.map(([icon, label, on, act]) =>
          <button key={label} className={"qs-toggle" + (on ? " on" : "")} aria-pressed={on} onClick={act}><Ic name={icon} size={20} /><span>{label}</span></button>)}
      </div>
      <div className="qs-links">
        <button onClick={() => go("settings")}><Ic name="settings" size={18} />Ajustes</button>
        <button onClick={() => go("control")}><Ic name="tune" size={18} />Panel de control</button>
        {user?.role === "admin" && <button onClick={() => go("admin")}><Ic name="admin_panel_settings" size={18} />Administración</button>}
      </div>
    </div>
  );
}
