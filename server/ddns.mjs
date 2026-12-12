/* ============================================================
   Sotos — DNS dinámico (DDNS): mantiene un nombre como «micasa.duckdns.org» apuntando a la IP pública
   de este servidor aunque el proveedor de internet la cambie.
   Proveedores: DuckDNS, No-IP, Dynu, FreeDNS (afraid.org) y Cloudflare (registro A de tu propio dominio).
   · Cada 5 minutos mira la IP pública; si cambió (o pasaron 24 h), avisa al proveedor.
   · Los tokens y contraseñas van cifrados en la base de datos (secretos.mjs) y nunca vuelven al navegador.
   · Solo se conecta a los servidores fijos de cada proveedor (no hay direcciones a gusto: nada de SSRF).
   · Si falla, avisa a los administradores una vez (no en cada intento).
     GET  /api/ddns              configuración (sin secretos) y estado      (admin)
     PUT  /api/ddns              { provider, hosts, user, secret, zone, enabled }
     POST /api/ddns/actualizar   actualizar ahora
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { db, getSetting, setSetting } from "./db.mjs";
import { fail, json, readJson, rateLimit } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { seal, unseal } from "./secretos.mjs";
import { addNotification } from "./social.mjs";
import { currentVersion } from "./updates.mjs";

const KEY = "ddns", PURPOSE = "sotos:ddns:secret:v1", EVERY = 5 * 60e3, FORCE = 24 * 3600e3;
const UA = () => `Sotos-DDNS/${currentVersion() || "3"} (servidor personal Sotos)`;
export const PROVIDERS = {
  duckdns:    { name: "DuckDNS", needsUser: false, secretLabel: "Token", hostHint: "micasa (sin .duckdns.org)", site: "https://www.duckdns.org" },
  noip:       { name: "No-IP", needsUser: true, userLabel: "Usuario o correo (o la clave DDNS)", secretLabel: "Contraseña (o clave DDNS)", hostHint: "micasa.ddns.net", site: "https://www.noip.com" },
  dynu:       { name: "Dynu", needsUser: true, userLabel: "Usuario", secretLabel: "Contraseña IP Update", hostHint: "micasa.dynu.net", site: "https://www.dynu.com" },
  freedns:    { name: "FreeDNS (afraid.org)", needsUser: false, secretLabel: "Token de actualización (el texto largo del enlace «Direct URL»)", hostHint: "micasa.mooo.com (solo informativo)", site: "https://freedns.afraid.org" },
  cloudflare: { name: "Cloudflare", needsUser: false, needsZone: true, secretLabel: "Token de API (permiso Zona › DNS › Editar)", hostHint: "casa.midominio.com", site: "https://dash.cloudflare.com" },
};
const HOST = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

const cfg = () => getSetting(KEY, null) || { provider: "duckdns", hosts: [], user: "", secret: "", zone: "", enabled: false };
const st = { ip: null, last: null, lastOk: null, error: null, history: [], timer: null, running: null, warned: false };
const record = (entry) => { st.history.unshift({ at: Date.now(), ...entry }); st.history.length = Math.min(st.history.length, 20); };
const view = (c = cfg()) => ({ provider: c.provider, hosts: c.hosts, user: c.user, zone: c.zone, enabled: !!c.enabled, hasSecret: !!c.secret,
  status: { ip: st.ip, last: st.last, lastOk: st.lastOk, error: st.error, history: st.history }, providers: PROVIDERS });

/** IP pública (IPv4) vista desde internet */
export async function publicIp(fetcher = fetch) {
  for (const u of ["https://api.ipify.org", "https://ipv4.icanhazip.com", "https://v4.ident.me"]) {
    try { const r = await fetcher(u, { signal: AbortSignal.timeout(6000), headers: { "user-agent": UA() } }); const ip = (await r.text()).trim(); if (r.ok && IPV4.test(ip)) return ip; } catch {}
  }
  throw new Error("No se pudo averiguar la IP pública (¿el servidor tiene internet?)");
}
const basic = (u, p) => "Basic " + Buffer.from(`${u}:${p}`).toString("base64");
/** respuestas del protocolo dyndns2 (No-IP y Dynu) → texto entendible */
export function dyndns2(text) {
  const t = String(text || "").trim(), w = t.split(/\s+/)[0];
  if (w === "good" || w === "nochg") return { ok: true, msg: w === "good" ? "Actualizado" : "Sin cambios: ya tenía esa IP" };
  const E = { nohost: "Ese nombre no existe en tu cuenta", badauth: "Usuario o contraseña incorrectos", badagent: "El proveedor rechazó el cliente", "!donator": "Esa función es solo para cuentas de pago",
    abuse: "El proveedor bloqueó el nombre por abuso", "911": "El proveedor tiene una falla; se reintenta más tarde", notfqdn: "El nombre debe ser completo (ej. micasa.ddns.net)", numhost: "Demasiados nombres a la vez", dnserr: "Error de DNS del proveedor" };
  return { ok: false, msg: E[w] || "Respuesta inesperada: " + t.slice(0, 80) };
}

/** avisa al proveedor; devuelve { ok, msg } */
export async function updateProvider(c, ip, fetcher = fetch) {
  const sig = { signal: AbortSignal.timeout(15000) }, hosts = c.hosts.filter(h => HOST.test(h));
  if (c.provider === "duckdns") {
    const subs = hosts.map(h => h.replace(/\.duckdns\.org$/i, "")).join(",");
    const r = await fetcher(`https://www.duckdns.org/update?domains=${encodeURIComponent(subs)}&token=${encodeURIComponent(c.secret)}&ip=${ip}`, { ...sig, headers: { "user-agent": UA() } });
    const t = (await r.text()).trim(); return t.startsWith("OK") ? { ok: true, msg: "Actualizado" } : { ok: false, msg: "DuckDNS respondió KO: revisa el token y el subdominio" };
  }
  if (c.provider === "noip" || c.provider === "dynu") {
    const base = c.provider === "noip" ? "https://dynupdate.no-ip.com/nic/update" : "https://api.dynu.com/nic/update";
    const r = await fetcher(`${base}?hostname=${encodeURIComponent(hosts.join(","))}&myip=${ip}`, { ...sig, headers: { authorization: basic(c.user, c.secret), "user-agent": UA() } });
    return dyndns2(await r.text());
  }
  if (c.provider === "freedns") {
    const r = await fetcher(`https://freedns.afraid.org/dynamic/update.php?${encodeURIComponent(c.secret)}&address=${ip}`, { ...sig, headers: { "user-agent": UA() } });
    const t = (await r.text()).trim();
    return /^(Updated|No IP change detected|Address .* has not changed)/i.test(t) ? { ok: true, msg: /^Updated/i.test(t) ? "Actualizado" : "Sin cambios: ya tenía esa IP" } : { ok: false, msg: "FreeDNS: " + t.slice(0, 120) };
  }
  if (c.provider === "cloudflare") {
    const H = { authorization: "Bearer " + c.secret, "content-type": "application/json", "user-agent": UA() }, CF = "https://api.cloudflare.com/client/v4";
    const call = async (path, opts = {}) => { const r = await fetcher(CF + path, { ...sig, ...opts, headers: H }); const j = await r.json().catch(() => ({})); if (!j.success) throw new Error("Cloudflare: " + (j.errors?.[0]?.message || r.status)); return j.result; };
    try {
      const zone = (await call(`/zones?name=${encodeURIComponent(c.zone)}`))[0]; if (!zone) return { ok: false, msg: `La zona «${c.zone}» no está en esa cuenta de Cloudflare` };
      const out = [];
      for (const h of hosts) {
        const rec = (await call(`/zones/${zone.id}/dns_records?type=A&name=${encodeURIComponent(h)}`))[0];
        if (rec && rec.content === ip) { out.push("sin cambios"); continue; }
        if (rec) await call(`/zones/${zone.id}/dns_records/${rec.id}`, { method: "PATCH", body: JSON.stringify({ content: ip }) });
        else await call(`/zones/${zone.id}/dns_records`, { method: "POST", body: JSON.stringify({ type: "A", name: h, content: ip, ttl: 300, proxied: false }) });
        out.push("actualizado");
      }
      return { ok: true, msg: out.every(x => x === "sin cambios") ? "Sin cambios: ya tenía esa IP" : "Actualizado" };
    } catch (e) { return { ok: false, msg: e.message }; }
  }
  return { ok: false, msg: "Proveedor desconocido" };
}

function admins() { return db.prepare("SELECT id FROM users WHERE role = 'admin' AND disabled = 0").all().map(r => r.id); }
/** una ronda: mira la IP y, si hace falta, avisa al proveedor */
export function runDdns({ force = false } = {}) {
  if (st.running) return st.running;
  st.running = (async () => {
    const raw = cfg(); if (!raw.enabled || (!raw.hosts.length && raw.provider !== "freedns") || !raw.secret) return view();
    let c; try { c = { ...raw, secret: unseal(PURPOSE, raw.secret) }; } catch { st.error = "No se pudo descifrar el token guardado: escríbelo de nuevo"; return view(); }
    try {
      const ip = await publicIp();
      const due = force || ip !== st.ip || !st.lastOk || Date.now() - st.lastOk > FORCE || st.error;
      if (!due) { st.last = Date.now(); return view(); }
      const r = await updateProvider(c, ip);
      st.last = Date.now(); record({ ip, ok: r.ok, msg: r.msg });
      if (r.ok) { st.ip = ip; st.lastOk = Date.now(); st.error = null; st.warned = false; }
      else throw new Error(r.msg);
    } catch (e) {
      st.error = e.message; st.last = Date.now(); if (!st.history[0] || st.history[0].msg !== e.message) record({ ip: null, ok: false, msg: e.message });
      if (!st.warned) { st.warned = true; for (const id of admins()) addNotification(id, { kind: "system", title: "El DNS dinámico no se pudo actualizar", body: e.message, link: { app: "ddns" } }); }
    }
    return view();
  })().finally(() => { st.running = null; });
  return st.running;
}
export function startDdns() { clearInterval(st.timer); st.timer = setInterval(() => runDdns().catch(() => {}), EVERY); st.timer.unref?.(); setTimeout(() => runDdns().catch(() => {}), 15000).unref?.(); }

/** valida lo que llega del navegador (exportada para las pruebas) */
export function cleanConfig(b, prev = cfg()) {
  const provider = String(b.provider || ""); if (!Object.hasOwn(PROVIDERS, provider)) fail(400, "Proveedor no válido");
  const hosts = [...new Set(String(Array.isArray(b.hosts) ? b.hosts.join(",") : b.hosts || "").split(/[\s,]+/).map(h => h.trim().toLowerCase().replace(/\.$/, "")).filter(Boolean))];
  if (hosts.length > 10) fail(400, "Como mucho 10 nombres");
  for (const h of hosts) if (!HOST.test(h)) fail(400, `«${h}» no es un nombre válido`);
  if (provider === "duckdns" && hosts.some(h => h.includes(".") && !h.endsWith(".duckdns.org"))) fail(400, "En DuckDNS escribe solo el subdominio (ej. micasa) o micasa.duckdns.org");
  const user = String(b.user ?? prev.user ?? "").trim().slice(0, 200), zone = String(b.zone ?? prev.zone ?? "").trim().toLowerCase().slice(0, 253);
  if (PROVIDERS[provider].needsUser && b.enabled && !user) fail(400, "Falta el usuario");
  if (PROVIDERS[provider].needsZone && (!HOST.test(zone) || !zone.includes("."))) fail(400, "Escribe el dominio de la zona (ej. midominio.com)");
  if (provider === "cloudflare" && hosts.some(h => h !== zone && !h.endsWith("." + zone))) fail(400, `Los nombres deben ser de ${zone}`);
  const secret = typeof b.secret === "string" && b.secret.trim() ? seal(PURPOSE, b.secret.trim().slice(0, 500)) : provider === prev.provider ? prev.secret : "";
  if (b.enabled && !hosts.length && provider !== "freedns") fail(400, "Escribe al menos un nombre");
  if (b.enabled && !secret) fail(400, "Falta el " + PROVIDERS[provider].secretLabel.toLowerCase().split(" (")[0]);
  return { provider, hosts, user, zone, secret, enabled: !!b.enabled };
}

export async function handleDdns(req, res, rest) {
  const u = requireUser(req); if (u.role !== "admin") fail(403, "El DNS dinámico lo configura solo un administrador");
  if (req.method === "GET" && !rest[0]) return json(res, 200, view());
  if (req.method === "PUT" && !rest[0]) {
    const next = cleanConfig(await readJson(req));
    setSetting(KEY, next); st.error = null; st.warned = false;
    if (!next.enabled) return json(res, 200, view());
    rateLimit("ddns:" + u.id, 20, 10 * 60e3);
    return json(res, 200, await runDdns({ force: true }));
  }
  if (req.method === "POST" && rest[0] === "actualizar") { rateLimit("ddns:" + u.id, 20, 10 * 60e3); return json(res, 200, await runDdns({ force: true })); }
  fail(404, "No existe");
}
