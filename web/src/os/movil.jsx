/* ============================================================
   Sotos — estilos para el celular (pantallas de hasta 760 px)
     Bahía:        páginas de íconos redondeados, favoritos abajo y barra de inicio.
     Mosaico vivo: mosaicos con datos en vivo, lista A-Z al deslizar y botones atrás/inicio/buscar.
     Cajón:        reloj y buscador en la pantalla, favoritos y cajón de apps que sube.
   Diseño y arte propios de Sotos, sin marcas.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { APP_BY_ID } from "./data.jsx";
import * as vfs from "./vfs.js";
import { useVfs } from "./vfs.js";
import { Ic, Tile } from "./ui.jsx";
import { ModernIcon, hasModernIcon } from "./iconos-modernos.jsx";
import { launchable } from "./moderno.jsx";
const { useState, useEffect, useMemo } = React;

export const MOBILE_STYLES = [
  { v: "clasico", label: "Como el escritorio" },
  { v: "bahia", label: "Bahía" },
  { v: "mosaico", label: "Mosaico vivo" },
  { v: "cajon", label: "Cajón" },
];

/** true si la pantalla es de celular */
export function useNarrow() {
  const q = "(max-width: 760px)";
  const [n, setN] = useState(() => typeof matchMedia === "function" && matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setN(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return n;
}
function useNow() { const [d, setD] = useState(new Date()); useEffect(() => { const i = setInterval(() => setD(new Date()), 15000); return () => clearInterval(i); }, []); return d; }
const hhmm = (d, h24) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: !h24 });
const fecha = (d) => d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });

function AppIcon({ id }) {
  const a = APP_BY_ID[id];
  return <span className="mh-ic">{hasModernIcon(id) ? <ModernIcon app={id} /> : <Tile icon={a?.icon || "apps"} color={a?.color || "#555"} size={56} app={id} />}</span>;
}
function AppButton({ id, onApp, badge }) {
  const a = APP_BY_ID[id]; if (!a) return null;
  return <button className="mh-app" onClick={() => onApp(id)} aria-label={a.name}>
    <AppIcon id={id} />{badge ? <i className="mh-badge">{badge > 99 ? "99+" : badge}</i> : null}<span>{a.name}</span></button>;
}
function StorageLine() {
  const sync = useVfs(s => s.sync), mode = useVfs(s => s.mode);
  if (mode !== "cloud" || !sync.quota) return <span>Archivos en este equipo</span>;
  const pct = Math.min(100, Math.round((sync.used || 0) / sync.quota * 100));
  return <><span>{vfs.fmtSize(sync.used || 0)} de {vfs.fmtSize(sync.quota)}</span><span className="mh-bar"><i style={{ width: pct + "%" }} /></span></>;
}
const chunk = (arr, n) => arr.reduce((p, x, i) => (i % n ? p[p.length - 1].push(x) : p.push([x]), p), []);

/* ---------------- Bahía ---------------- */
function Bahia({ apps, favs, onApp, badges, settings }) {
  const now = useNow(), [page, setPage] = useState(0);
  const pages = chunk(apps, 20);
  return <div className="mh mh-bahia">
    <div className="mh-pages" onScroll={e => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {pages.map((p, i) => <div key={i} className="mh-page">
        {i === 0 && <div className="mh-widget mh-w-clock"><b>{hhmm(now, settings.clock24)}</b><span>{fecha(now)}</span><StorageLine /></div>}
        <div className="mh-grid">{p.map(a => <AppButton key={a.id} id={a.id} onApp={onApp} badge={badges[a.id]} />)}</div>
      </div>)}
    </div>
    {pages.length > 1 && <div className="mh-dots" aria-hidden="true">{pages.map((_, i) => <i key={i} className={i === page ? "on" : ""} />)}</div>}
    <div className="mh-favs">{favs.slice(0, 4).map(id => <AppButton key={id} id={id} onApp={onApp} badge={badges[id]} />)}</div>
  </div>;
}

/* ---------------- Mosaico vivo ---------------- */
function Mosaico({ apps, favs, onApp, badges, settings }) {
  const now = useNow(), mails = badges.mail || 0;
  const live = [
    { id: "calendar", size: "m", body: <><b className="mt-big">{now.getDate()}</b><span>{now.toLocaleDateString("es-ES", { weekday: "long" })}</span></> },
    { id: "files", size: "m", body: <StorageLine /> },
  ];
  const rest = favs.filter(id => !live.some(l => l.id === id));
  const sizes = ["s", "s", "m", "s", "s", "w", "s", "s", "m"];
  const letters = useMemo(() => { const m = new Map(); [...apps].sort((a, b) => a.name.localeCompare(b.name, "es")).forEach(a => { const l = a.name[0].toUpperCase(); if (!m.has(l)) m.set(l, []); m.get(l).push(a); }); return [...m]; }, [apps]);
  return <div className="mh mh-mosaico">
    <div className="mh-pages">
      <div className="mh-page">
        <div className="mt-grid">
          <button className="mt-tile w mt-clock" onClick={() => onApp("calendar")}><b>{hhmm(now, settings.clock24)}</b><span>{fecha(now)}</span></button>
          {live.map(t => <button key={t.id} className={"mt-tile " + t.size} onClick={() => onApp(t.id)}>
            <div className="mt-live">{t.body}</div><span className="mt-name">{APP_BY_ID[t.id]?.name}</span></button>)}
          {rest.map((id, i) => <button key={id} className={"mt-tile " + sizes[i % sizes.length]} onClick={() => onApp(id)}>
            <Ic name={APP_BY_ID[id]?.icon} /><span className="mt-name">{APP_BY_ID[id]?.name}</span>
            {(badges[id] || (id === "mail" && mails)) ? <i className="mt-count">{badges[id] || mails}</i> : null}</button>)}
        </div>
        <div className="mt-hint"><Ic name="arrow_forward" size={18} /> Todas las apps</div>
      </div>
      <div className="mh-page mt-list">
        {letters.map(([l, list]) => <section key={l}><h3>{l}</h3>{list.map(a => <button key={a.id} className="mt-row" onClick={() => onApp(a.id)}><i className="mt-sq"><Ic name={a.icon} size={20} /></i>{a.name}</button>)}</section>)}
      </div>
    </div>
  </div>;
}

/* ---------------- Cajón ---------------- */
function Cajon({ apps, favs, onApp, badges, settings, onSearch, drawer, setDrawer }) {
  const now = useNow(), [q, setQ] = useState("");
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const sorted = useMemo(() => [...apps].sort((a, b) => a.name.localeCompare(b.name, "es")), [apps]);
  const list = sorted.filter(a => norm(a.name).includes(norm(q.trim())));
  useEffect(() => { if (!drawer) setQ(""); }, [drawer]);
  return <div className="mh mh-cajon">
    <div className="mc-clock"><b>{hhmm(now, settings.clock24)}</b><span>{fecha(now)}</span></div>
    <button className="mc-search" onClick={onSearch}><Ic name="search" /> Buscar en Sotos</button>
    <div className="mh-widget mc-card"><Ic name="cloud" size={20} /><div><b>Tu nube</b><StorageLine /></div></div>
    <div className="mc-bottom">
      <button className="mc-handle" onClick={() => setDrawer(true)} aria-label="Todas las apps"><Ic name="keyboard_arrow_up" /></button>
      <div className="mc-favs">{favs.slice(0, 5).map(id => <AppButton key={id} id={id} onApp={onApp} badge={badges[id]} />)}</div>
    </div>
    {drawer && <div className="mc-drawer" role="dialog" aria-label="Todas las apps">
      <div className="mc-drawer-top"><button className="mc-close" onClick={() => setDrawer(false)} aria-label="Cerrar"><Ic name="keyboard_arrow_down" /></button>
        <input autoFocus placeholder="Buscar apps" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar apps" /></div>
      <div className="mc-grid">{list.map(a => <AppButton key={a.id} id={a.id} onApp={(id) => { setDrawer(false); onApp(id); }} badge={badges[a.id]} />)}</div>
    </div>}
  </div>;
}

/* ---------------- pantalla de inicio + barra de navegación ---------------- */
export function MobileHome({ style, settings, wins, onApp, onHome, onBack, onSearch, onFocus, onCloseWin, badges, dockCfg }) {
  const user = vfs.getState().user;
  const apps = useMemo(() => launchable(user), [user]);
  const favs = (dockCfg || []).filter(id => APP_BY_ID[id] && id !== "launchpad" && apps.some(a => a.id === id));
  const [drawer, setDrawer] = useState(false), [recents, setRecents] = useState(false);
  const open = wins.filter(w => !w.minimized).length > 0;
  const props = { apps, favs, onApp, badges, settings };
  return <>
    {style === "bahia" && <Bahia {...props} />}
    {style === "mosaico" && <Mosaico {...props} />}
    {style === "cajon" && <Cajon {...props} onSearch={onSearch} drawer={drawer} setDrawer={setDrawer} />}
    {style === "bahia" ? <button className={"mh-homebar" + (open ? " on" : "")} onClick={onHome} aria-label="Ir al inicio"><i /></button>
      : <nav className={"mh-nav " + style} aria-label="Navegación">
        <button onClick={() => { if (drawer) setDrawer(false); else if (recents) setRecents(false); else onBack(); }} aria-label="Atrás"><Ic name="arrow_back" /></button>
        <button onClick={() => { setDrawer(false); setRecents(false); onHome(); }} aria-label="Inicio"><Ic name={style === "mosaico" ? "grid_view" : "radio_button_unchecked"} /></button>
        {style === "mosaico" ? <button onClick={onSearch} aria-label="Buscar"><Ic name="search" /></button>
          : <button onClick={() => setRecents(r => !r)} aria-label="Apps abiertas"><Ic name="crop_square" /></button>}
      </nav>}
    {recents && <div className="mh-recents" role="dialog" aria-label="Apps abiertas">
      {wins.length ? wins.map(w => <div key={w.id} className="mh-rec"><button onClick={() => { setRecents(false); onFocus(w.id); }}><AppIcon id={w.appId} /><span>{APP_BY_ID[w.appId]?.name}</span></button>
        <button className="mh-rec-x" onClick={() => onCloseWin(w.id)} aria-label={"Cerrar " + (APP_BY_ID[w.appId]?.name || "")}><Ic name="close" /></button></div>)
        : <div className="mh-rec-empty">No hay apps abiertas</div>}
    </div>}
  </>;
}
