/* ============================================================
   Sotos — DNS dinámico: un nombre fijo (micasa.duckdns.org, micasa.ddns.net…) para entrar a tu nube
   desde fuera de casa aunque tu proveedor de internet cambie la IP. Solo administradores.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import { api } from "./api.js";
import "./utilidades.css";
const { useState, useEffect } = React;

export function DdnsApp() {
  const [d, setD] = useState(null), [err, setErr] = useState(null), [f, setF] = useState(null), [busy, setBusy] = useState(false);
  const load = () => api("GET", "ddns").then(x => { setD(x); setF(fx => fx || { provider: x.provider, hosts: x.hosts.join(", "), user: x.user, zone: x.zone, secret: "", enabled: x.enabled }); setErr(null); }).catch(e => setErr(e.message));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  if (err && !d) return <div className="ut-app"><div className="ut-empty"><Ic name="error" size={40} /><b>No se pudo abrir</b><p>{err}</p><button className="tb-btn" onClick={load}>Reintentar</button></div></div>;
  if (!d || !f) return <div className="ut-app"><div className="ut-empty"><p>Cargando…</p></div></div>;
  const P = d.providers[f.provider], set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const guardar = async (enabled = f.enabled) => {
    setBusy(true);
    try { const x = await api("PUT", "ddns", { ...f, enabled }); setD(x); setF({ ...f, enabled, secret: "" }); toast(!enabled ? "DNS dinámico apagado" : x.status.error ? "Guardado, pero el proveedor respondió: " + x.status.error : "Guardado y actualizado", { icon: "dns", error: !!(enabled && x.status.error) }); }
    catch (e) { toast(e.message, { error: true }); }
    setBusy(false);
  };
  const ahora = async () => { setBusy(true); try { setD(await api("POST", "ddns/actualizar")); } catch (e) { toast(e.message, { error: true }); } setBusy(false); };
  const s = d.status;
  return <div className="ut-app"><div className="ut-scroll"><div className="ut-col">
    <section className="ut-card">
      <div className="ut-row"><h3 className="ut-grow">Estado</h3>{d.enabled && <button className="tb-btn" disabled={busy} onClick={ahora}><Ic name="refresh" size={18} /> Actualizar ahora</button>}</div>
      {!d.enabled ? <p className="ut-dim">Apagado. Configúralo abajo para tener un nombre fijo que apunte a este servidor.</p>
        : <div className="ut-row"><span className={"ut-pill " + (s.error ? "bad" : s.lastOk ? "ok" : "")}>{s.error ? "Con error" : s.lastOk ? "Al día" : "Pendiente"}</span>
          <span className="ut-dim ut-grow">{d.hosts.join(", ")} → {s.ip || "—"}{s.last ? ` · revisado ${new Date(s.last).toLocaleString("es")}` : ""}</span></div>}
      {d.enabled && s.error && <p className="ut-bad">{s.error}</p>}
      <p className="ut-dim">Para entrar desde fuera también hay que abrir el puerto de Sotos en el router (reenvío de puertos) o usar un proxy con HTTPS. El nombre solo dice dónde está tu casa.</p>
    </section>
    <section className="ut-card">
      <h3>Configuración</h3>
      <div className="ut-formats" role="radiogroup" aria-label="Proveedor">
        {Object.entries(d.providers).map(([k, p]) => <button key={k} role="radio" aria-checked={f.provider === k} className={"ut-format" + (f.provider === k ? " on" : "")} onClick={() => setF({ ...f, provider: k, secret: "" })}><b>{p.name}</b><small>{k === "duckdns" ? "Gratis, solo token" : k === "noip" ? "Gratis, confirmar cada 30 días" : k === "dynu" ? "Gratis" : k === "freedns" ? "Gratis, muchos dominios" : "Tu propio dominio"}</small></button>)}
      </div>
      <label className="ut-field">{f.provider === "freedns" ? "Nombre (opcional, para recordarlo)" : "Nombre o nombres (separados por coma)"}<input className="sc-input" value={f.hosts} onChange={set("hosts")} placeholder={P.hostHint} spellCheck={false} autoCapitalize="off" /></label>
      {P.needsZone && <label className="ut-field">Dominio de la zona<input className="sc-input" value={f.zone} onChange={set("zone")} placeholder="midominio.com" spellCheck={false} autoCapitalize="off" /></label>}
      {P.needsUser && <label className="ut-field">{P.userLabel}<input className="sc-input" value={f.user} onChange={set("user")} autoComplete="off" spellCheck={false} autoCapitalize="off" /></label>}
      <label className="ut-field">{P.secretLabel}<input className="sc-input" type="password" value={f.secret} onChange={set("secret")} autoComplete="new-password" placeholder={d.hasSecret && d.provider === f.provider ? "Guardado (escribe para cambiarlo)" : ""} /></label>
      <p className="ut-dim">Se guarda cifrado en el servidor y nunca se vuelve a mostrar. Crea la cuenta y el nombre en <a href={P.site} target="_blank" rel="noopener noreferrer">{P.site.replace("https://", "")}</a>.</p>
      <div className="ut-row"><span className="ut-grow" />
        {d.enabled && <button className="tb-btn" disabled={busy} onClick={() => guardar(false)}>Apagar</button>}
        <button className="tb-btn primary" disabled={busy} onClick={() => guardar(true)}><Ic name="save" size={18} /> {d.enabled ? "Guardar" : "Guardar y encender"}</button></div>
    </section>
    {s.history.length > 0 && <section className="ut-card"><h3>Últimos intentos</h3>
      <table className="ut-table"><thead><tr><th>Cuándo</th><th>IP</th><th>Resultado</th></tr></thead>
        <tbody>{s.history.map((h, i) => <tr key={i}><td>{new Date(h.at).toLocaleString("es")}</td><td>{h.ip || "—"}</td><td className={h.ok ? "" : "ut-bad"} style={{ whiteSpace: "normal" }}>{h.msg}</td></tr>)}</tbody></table></section>}
  </div></div></div>;
}
