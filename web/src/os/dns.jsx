/* ============================================================
   Sotos — DNS: consultas con 1.1.1.1 (Cloudflare) por HTTPS, comprobación de bloqueo
   de 1.1.1.1 para Familias, comparación de velocidad entre resolutores y guía para usar
   1.1.1.1 en cada dispositivo.
   Un navegador no puede cambiar el DNS del equipo: la app consulta y explica, no configura.
   Las consultas salen del navegador directo al resolutor elegido (DNS sobre HTTPS, formato JSON).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast, copyText } from "./ui.jsx";
const { useState } = React;

const RESOLVERS = [
  { id: "cf", name: "1.1.1.1", sub: "Cloudflare", url: "https://cloudflare-dns.com/dns-query" },
  { id: "cf-mal", name: "1.1.1.2", sub: "Familias: sin malware", url: "https://security.cloudflare-dns.com/dns-query" },
  { id: "cf-fam", name: "1.1.1.3", sub: "Familias: sin malware ni adultos", url: "https://family.cloudflare-dns.com/dns-query" },
  { id: "google", name: "8.8.8.8", sub: "Google", url: "https://dns.google/resolve" },
];
const TYPES = [["A", 1], ["AAAA", 28], ["MX", 15], ["TXT", 16], ["NS", 2], ["CNAME", 5]];
const TYPE_NAME = { 1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 15: "MX", 16: "TXT", 28: "AAAA", 46: "RRSIG", 65: "HTTPS" };
const STATUS = { 0: "Respuesta correcta", 1: "Consulta mal formada", 2: "El servidor del dominio falló", 3: "Ese dominio no existe", 4: "No soportado", 5: "Rechazada" };
const BLOCK_IPS = new Set(["0.0.0.0", "::"]);

/** consulta DNS sobre HTTPS (JSON); devuelve la respuesta y el tiempo en ms */
export async function dohQuery(resolver, name, type = "A", { signal } = {}) {
  const t0 = performance.now();
  const r = await fetch(`${resolver.url}?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: "application/dns-json" }, signal, cache: "no-store" });
  if (!r.ok) throw new Error(`El resolutor respondió ${r.status}`);
  const j = await r.json();
  return { ...j, ms: Math.round(performance.now() - t0) };
}
const cleanDomain = (s) => String(s || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/\.$/, "");
const validDomain = (d) => /^(?=.{1,253}$)([a-z0-9_](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(d) || /^xn--/.test(d);

function Consultar() {
  const [q, setQ] = useState(""), [type, setType] = useState("A"), [res, setRes] = useState(RESOLVERS[0].id);
  const [out, setOut] = useState(null), [busy, setBusy] = useState(false), [block, setBlock] = useState(null);
  const run = async (e) => {
    e?.preventDefault(); const d = cleanDomain(q);
    if (!validDomain(d)) { toast("Escribe un dominio, por ejemplo sotomontes.com", { error: true }); return; }
    setQ(d); setBusy(true); setOut(null); setBlock(null);
    try { setOut({ d, type, r: RESOLVERS.find(x => x.id === res), ...(await dohQuery(RESOLVERS.find(x => x.id === res), d, type)) }); }
    catch (err) { setOut({ d, error: err.name === "TypeError" ? "Sin conexión con el resolutor (¿sin internet o un bloqueador lo impide?)" : err.message }); }
    setBusy(false);
  };
  /* ¿lo bloquea 1.1.1.1 para Familias? Responde 0.0.0.0 a lo que bloquea */
  const checkBlock = async () => {
    const d = cleanDomain(q); if (!validDomain(d)) { toast("Escribe primero un dominio", { error: true }); return; }
    setBlock({ busy: true });
    try {
      const rows = await Promise.all(RESOLVERS.slice(0, 3).map(async r => { const j = await dohQuery(r, d, "A"); const ips = (j.Answer || []).filter(a => a.type === 1).map(a => a.data); return { r, ips, blocked: ips.length > 0 && ips.every(ip => BLOCK_IPS.has(ip)), none: j.Status === 3 }; }));
      setBlock({ d, rows });
    } catch (err) { setBlock({ error: err.message }); }
  };
  return <div className="dns-pane">
    <form className="dns-query" onSubmit={run}>
      <input className="sc-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Dominio, por ejemplo sotomontes.com" aria-label="Dominio" autoFocus spellCheck={false} />
      <select className="sc-input" value={res} onChange={e => setRes(e.target.value)} aria-label="Resolutor">{RESOLVERS.map(r => <option key={r.id} value={r.id}>{r.name} · {r.sub}</option>)}</select>
      <button className="tb-btn primary" disabled={busy}><Ic name="search" size={18} /> Consultar</button>
    </form>
    <div className="dns-types" role="radiogroup" aria-label="Tipo de registro">
      {TYPES.map(([t]) => <button key={t} type="button" role="radio" aria-checked={type === t} className={"tb-btn" + (type === t ? " on" : "")} onClick={() => setType(t)}>{t}</button>)}
      <span style={{ flex: 1 }} />
      <button type="button" className="tb-btn" onClick={checkBlock}><Ic name="shield" size={18} /> ¿Lo bloquea Familias?</button>
    </div>
    <p className="faint dns-help">A: dirección IPv4 · AAAA: IPv6 · MX: servidores de correo · TXT: textos (verificaciones, SPF) · NS: quién administra el dominio · CNAME: alias.</p>
    {busy && <div className="faint"><Ic name="hourglass_top" size={16} /> Consultando…</div>}
    {out?.error && <div className="cp-alert error"><Ic name="error" /><div>{out.error}</div></div>}
    {out && !out.error && <div className="dns-result">
      <div className="dns-result-head">
        <b>{out.d}</b> <span className="faint">{out.type} con {out.r.name} en {out.ms} ms</span>
        <span className={"dns-status" + (out.Status === 0 ? " ok" : "")}>{STATUS[out.Status] || "Código " + out.Status}</span>
        {out.AD && <span className="dns-status ok" title="La respuesta viene firmada y verificada con DNSSEC"><Ic name="verified_user" size={14} /> DNSSEC</span>}
      </div>
      {(out.Answer || []).length ? <table className="dns-table"><thead><tr><th>Nombre</th><th>Tipo</th><th>Vida (TTL)</th><th>Valor</th><th /></tr></thead>
        <tbody>{out.Answer.map((a, i) => <tr key={i}><td>{a.name.replace(/\.$/, "")}</td><td>{TYPE_NAME[a.type] || a.type}</td><td>{a.TTL} s</td><td className="dns-data">{a.data}</td>
          <td><button className="tb-btn icon" title="Copiar" onClick={() => { copyText(a.data); toast("Copiado", { icon: "content_copy" }); }}><Ic name="content_copy" size={16} /></button></td></tr>)}</tbody></table>
        : out.Status === 0 && <div className="faint">El dominio existe, pero no tiene registros {out.type}.</div>}
    </div>}
    {block?.busy && <div className="faint"><Ic name="hourglass_top" size={16} /> Preguntando a los tres resolutores de Cloudflare…</div>}
    {block?.error && <div className="cp-alert error"><Ic name="error" /><div>{block.error}</div></div>}
    {block?.rows && <div className="dns-result">
      <div className="dns-result-head"><b>{block.d}</b> <span className="faint">según 1.1.1.1 y 1.1.1.1 para Familias</span></div>
      <table className="dns-table"><tbody>{block.rows.map(x => <tr key={x.r.id}><td><b>{x.r.name}</b> <span className="faint">{x.r.sub}</span></td>
        <td>{x.none ? "No existe" : x.blocked ? <span className="dns-status bad"><Ic name="block" size={14} /> Bloqueado</span> : <span className="dns-status ok"><Ic name="check" size={14} /> Permitido</span>}</td>
        <td className="dns-data faint">{x.ips.join(", ") || "—"}</td></tr>)}</tbody></table>
    </div>}
  </div>;
}

const SPEED_DOMAINS = ["google.com", "wikipedia.org", "youtube.com", "mercadolibre.com.co", "github.com", "whatsapp.com"];
function Velocidad() {
  const [rows, setRows] = useState(null), [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); const out = RESOLVERS.map(r => ({ r, times: [], fails: 0 })); setRows(out.map(x => ({ ...x })));
    for (let round = 0; round < 3; round++) for (const d of SPEED_DOMAINS) for (const x of out) { // alternados, para que ninguno gane por ir primero
      try { const j = await dohQuery(x.r, d, "A"); x.times.push(j.ms); } catch { x.fails++; }
      setRows(out.map(y => ({ ...y, times: [...y.times] })));
    }
    setBusy(false);
  };
  const med = (a) => { if (!a.length) return null; const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  const best = rows ? Math.min(...rows.map(x => med(x.times) ?? Infinity)) : null;
  const max = rows ? Math.max(1, ...rows.map(x => med(x.times) || 0)) : 1;
  return <div className="dns-pane">
    <p>Mide cuánto tarda cada resolutor en responder desde este navegador y esta red. Se hacen 18 consultas a cada uno, alternadas, y se muestra la mediana.</p>
    <button className="tb-btn primary" disabled={busy} onClick={run}><Ic name="speed" size={18} /> {busy ? "Midiendo…" : rows ? "Medir otra vez" : "Medir velocidad"}</button>
    {rows && <div className="dns-bars">{rows.map(x => { const m = med(x.times); return <div key={x.r.id} className={"dns-bar" + (m != null && m === best && !busy ? " best" : "")}>
      <span className="dns-bar-name"><b>{x.r.name}</b> <span className="faint">{x.r.sub}</span></span>
      <span className="dns-bar-track"><i style={{ transform: `scaleX(${m ? m / max : 0})` }} /></span>
      <span className="dns-bar-ms">{m != null ? m + " ms" : x.fails ? "sin respuesta" : "…"}</span>
    </div>; })}</div>}
    {rows && !busy && <p className="faint">Es el tiempo de ida y vuelta por HTTPS desde el navegador: el DNS del sistema suele ser más rápido que esto, pero el orden entre resolutores se mantiene.</p>}
  </div>;
}

const COPY = [["IPv4", "1.1.1.1", "1.0.0.1"], ["IPv6", "2606:4700:4700::1111", "2606:4700:4700::1001"], ["Familias: sin malware", "1.1.1.2", "1.0.0.2"], ["Familias: sin malware ni adultos", "1.1.1.3", "1.0.0.3"], ["DNS privado (Android) y DoT", "one.one.one.one", null], ["DNS sobre HTTPS", "https://cloudflare-dns.com/dns-query", null]];
const GUIDES = [
  ["computer", "Windows 11", ["Configuración → Red e Internet → Wi-Fi (o Ethernet) → Propiedades de hardware.", "En «Asignación de servidor DNS» pulsa Editar → Manual → activa IPv4.", "DNS preferido 1.1.1.1 y alternativo 1.0.0.1. En «Cifrado de DNS» elige «Solo cifrado (DNS sobre HTTPS)».", "Repite con IPv6 si tu red lo usa (2606:4700:4700::1111 y ::1001)."]],
  ["android", "Android", ["Ajustes → Redes e Internet (o Conexiones → Más ajustes) → DNS privado.", "Elige «Nombre de host del proveedor de DNS privado» y escribe one.one.one.one.", "Sirve en Wi-Fi y en datos móviles. Para Familias usa family.cloudflare-dns.com."]],
  ["mobile", "iPhone y iPad", ["Ajustes → Wi-Fi → toca la (i) de tu red → Configurar DNS → Manual.", "Borra los servidores que haya y agrega 1.1.1.1 y 1.0.0.1.", "Esto solo cambia esa red Wi-Fi; para los datos móviles hace falta la app 1.1.1.1 de Cloudflare."]],
  ["laptop_mac", "Mac", ["Ajustes del Sistema → Red → tu conexión → Detalles → DNS.", "Con el botón + agrega 1.1.1.1 y 1.0.0.1 (y las de IPv6 si quieres) y pulsa OK."]],
  ["router", "Router (toda la casa)", ["Entra a la página del router (suele ser 192.168.1.1 o 192.168.0.1; está en la etiqueta).", "Busca DHCP, LAN o Internet → DNS y pon 1.1.1.1 y 1.0.0.1.", "Así todos los equipos de la casa lo usan sin configurar uno por uno."]],
];
function Configurar() {
  return <div className="dns-pane">
    <div className="cp-alert info"><Ic name="info" /><div>Sotos funciona en el navegador y un navegador no tiene permiso para cambiar el DNS de tu equipo. Aquí tienes las direcciones y los pasos para hacerlo tú en cada dispositivo.</div></div>
    <table className="dns-table dns-addr"><tbody>{COPY.map(([label, a, b]) => <tr key={label}><td>{label}</td>
      {[a, b].map((x, i) => <td key={i}>{x && <button className="dns-copy" title="Copiar" onClick={() => { copyText(x); toast("Copiado: " + x, { icon: "content_copy" }); }}><code>{x}</code><Ic name="content_copy" size={14} /></button>}</td>)}</tr>)}</tbody></table>
    <div className="dns-guides">{GUIDES.map(([icon, title, steps]) => <details key={title} className="dns-guide"><summary><Ic name={icon} size={20} /> {title}</summary><ol>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></details>)}</div>
    <p className="faint">Después de cambiarlo, vuelve a «Consultar» y prueba cualquier dominio: si responde, ya estás navegando con 1.1.1.1.</p>
  </div>;
}

export function DnsApp() {
  const [tab, setTab] = useState("consultar");
  const TABS = [["consultar", "Consultar", "search"], ["velocidad", "Velocidad", "speed"], ["configurar", "Usar 1.1.1.1", "settings_ethernet"]];
  return <div className="app dns-app">
    <div className="dns-tabs" role="tablist">{TABS.map(([id, label, icon]) => <button key={id} role="tab" aria-selected={tab === id} className={"dns-tab" + (tab === id ? " on" : "")} onClick={() => setTab(id)}><Ic name={icon} size={18} /> {label}</button>)}</div>
    <div className="scroll dns-body">{tab === "consultar" ? <Consultar /> : tab === "velocidad" ? <Velocidad /> : <Configurar />}</div>
    <div className="dns-foot faint">Consultas por DNS sobre HTTPS a los resolutores públicos de Cloudflare y Google; Sotos no guarda lo que consultas.</div>
  </div>;
}
