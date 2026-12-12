/* ============================================================
   Sotos — Prueba de velocidad entre este equipo y tu servidor de Sotos
   Mide latencia (ping), bajada y subida. No mide tu internet: mide el camino hasta tu nube
   (útil para saber si conviene subir videos grandes o si el wifi de la casa es el cuello de botella).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import { api } from "./api.js";
import * as vfs from "./vfs.js";
import { mbps, fmtMbps, mediana, consejo } from "./utilidades.js";
import "./utilidades.css";
const { useState, useRef, useEffect } = React;

const HIST = "sotos_velocidad_hist";

async function medirPing(n, signal) {
  const t = [];
  for (let i = 0; i < n; i++) { const t0 = performance.now(); const r = await fetch("/api/velocidad/ping?" + i, { cache: "no-store", credentials: "same-origin", signal }); await r.text(); if (!r.ok) throw new Error("El servidor no respondió"); t.push(performance.now() - t0); }
  const med = mediana(t.slice(1)); // la primera abre la conexión
  const jitter = t.length > 2 ? mediana(t.slice(1).map((v, i, a) => i ? Math.abs(v - a[i - 1]) : 0).slice(1)) : 0;
  return { ping: med, jitter };
}
/** baja trozos crecientes durante ~8 s; cuenta lo que llega mientras llega */
async function medirBajada(onRate, signal) {
  const limite = performance.now() + 8000; let total = 0, ms = 0, mb = 2;
  while (performance.now() < limite) {
    const t0 = performance.now();
    const r = await fetch(`/api/velocidad/bajada?mb=${mb}&r=${Math.random()}`, { cache: "no-store", credentials: "same-origin", signal });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "El servidor no respondió");
    const rd = r.body.getReader(); let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; onRate(mbps(total + got, ms + performance.now() - t0)); if (performance.now() > limite + 4000) { rd.cancel(); break; } }
    total += got; ms += performance.now() - t0;
    if (performance.now() - t0 < 2000) mb = Math.min(200, mb * 2); // conexión rápida: trozos más grandes
  }
  return mbps(total, ms);
}
/** sube trozos de datos aleatorios durante ~8 s */
async function medirSubida(onRate, signal) {
  const limite = performance.now() + 8000; let total = 0, ms = 0, mb = 1;
  const buf = new Uint8Array(1024 * 1024); for (let i = 0; i < buf.length; i += 65536) crypto.getRandomValues(buf.subarray(i, i + 65536));
  while (performance.now() < limite) {
    const blob = new Blob(Array.from({ length: mb }, () => buf));
    const t0 = performance.now();
    await api("POST", "velocidad/subida", blob, { signal });
    total += blob.size; ms += performance.now() - t0; onRate(mbps(total, ms));
    if (performance.now() - t0 < 2000) mb = Math.min(64, mb * 2);
  }
  return mbps(total, ms);
}

export function VelocidadApp() {
  const mode = vfs.useVfs(s => s.mode);
  const [fase, setFase] = useState(null), [res, setRes] = useState(null), [vivo, setVivo] = useState(null);
  const [hist, setHist] = useState(() => { try { return JSON.parse(localStorage.getItem(HIST)) || []; } catch { return []; } });
  const ctrl = useRef(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  if (mode !== "cloud") return <div className="ut-app"><div className="ut-empty"><Ic name="cloud_off" size={40} /><b>La prueba se hace contra tu servidor</b><p>Entra con tu cuenta de Sotos (no como invitado) para medir la conexión.</p></div></div>;
  const correr = async () => {
    ctrl.current = new AbortController(); const s = ctrl.current.signal; const r = { t: Date.now() };
    try {
      setRes(r); setFase("ping"); setVivo(null); Object.assign(r, await medirPing(12, s)); setRes({ ...r });
      setFase("bajada"); r.bajada = await medirBajada(setVivo, s); setRes({ ...r });
      setFase("subida"); setVivo(null); r.subida = await medirSubida(setVivo, s); setRes({ ...r });
      const h = [r, ...hist].slice(0, 10); setHist(h); localStorage.setItem(HIST, JSON.stringify(h));
    } catch (e) { if (e.name !== "AbortError") toast("La prueba se cortó: " + e.message, { error: true }); }
    setFase(null); setVivo(null);
  };
  const parar = () => ctrl.current?.abort();
  const val = (k) => fase === k && vivo != null ? fmtMbps(vivo) : res?.[k] != null ? fmtMbps(res[k]) : "—";
  return <div className="ut-app"><div className="ut-scroll"><div className="ut-col">
    <section className="ut-card ut-speed">
      <div className="ut-gauges">
        <div className={"ut-gauge" + (fase === "ping" ? " on" : "")}><small>Latencia</small><b>{res?.ping != null ? Math.round(res.ping) : "—"}</b><span>ms</span>{res?.jitter != null && <em>variación {Math.round(res.jitter)} ms</em>}</div>
        <div className={"ut-gauge" + (fase === "bajada" ? " on" : "")}><small>Bajada</small><b>{val("bajada")}</b><span>Mbit/s</span></div>
        <div className={"ut-gauge" + (fase === "subida" ? " on" : "")}><small>Subida</small><b>{val("subida")}</b><span>Mbit/s</span></div>
      </div>
      <div className="ut-row ut-center">
        {fase ? <button className="tb-btn" onClick={parar}><Ic name="stop" size={18} /> Detener</button>
          : <button className="tb-btn primary ut-big" onClick={correr}><Ic name="speed" size={20} /> {res ? "Medir otra vez" : "Empezar la prueba"}</button>}
      </div>
      <p className="ut-dim ut-center">{fase === "ping" ? "Midiendo la latencia…" : fase === "bajada" ? "Bajando datos del servidor…" : fase === "subida" ? "Subiendo datos al servidor…" : "Mide la conexión entre este equipo y tu servidor de Sotos, no la de tu proveedor de internet. Usa unos cientos de megas."}</p>
    </section>
    {res?.subida != null && !fase && <section className="ut-card"><h3>Qué significa</h3><p className="ut-dim">{consejo(res)}</p></section>}
    {hist.length > 0 && <section className="ut-card"><h3>Pruebas anteriores en este equipo</h3>
      <table className="ut-table"><thead><tr><th>Fecha</th><th>Latencia</th><th>Bajada</th><th>Subida</th></tr></thead>
        <tbody>{hist.map(h => <tr key={h.t}><td>{new Date(h.t).toLocaleString("es")}</td><td>{Math.round(h.ping)} ms</td><td>{fmtMbps(h.bajada)} Mbit/s</td><td>{fmtMbps(h.subida)} Mbit/s</td></tr>)}</tbody></table>
      <div className="ut-row"><span className="ut-grow" /><button className="tb-btn" onClick={() => { localStorage.removeItem(HIST); setHist([]); }}>Borrar el historial</button></div>
    </section>}
  </div></div></div>;
}
