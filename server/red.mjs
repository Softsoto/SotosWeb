/* ============================================================
   Sotos — red saliente segura (un solo filtro para todo el servidor)
   Lo usan las descargas, el permiso «net» de las apps, el proxy del Navegador y el correo.
   1. ipBloqueada(ip): loopback, redes privadas, enlace local, CGNAT, multicast, documentación,
      198.18/15, y las formas IPv6 que esconden una IPv4 (::ffff:7f00:1, ::127.0.0.1, NAT64
      64:ff9b::/96, 6to4 2002::/16, Teredo), además de ULA, enlace local y multicast IPv6.
   2. buscarSeguro(host): resuelve el nombre y falla si CUALQUIER dirección es interna.
   3. fetchSeguro(url, opciones): se conecta a la MISMA IP que se revisó (sin volver a resolver),
      así un DNS que cambia entre la revisión y la conexión (DNS rebinding) no sirve.
      TLS sigue verificando el certificado del nombre original. Las redirecciones no se siguen:
      quien llama decide y vuelve a pasar por aquí.
   4. conectarSeguro(host, puerto, tls?): lo mismo para sockets (IMAP y SMTP).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import net from "node:net";
import tls from "node:tls";
import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import zlib from "node:zlib";
import { Readable } from "node:stream";

const v4 = new net.BlockList();
[["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]].forEach(([a, p]) => v4.addSubnet(a, p, "ipv4"));
const v6 = new net.BlockList();
[["::", 128], ["::1", 128], ["100::", 64], ["2001::", 32], ["2001:db8::", 32], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8]].forEach(([a, p]) => v6.addSubnet(a, p, "ipv6"));

/* IPv6 → 8 grupos de 16 bits (acepta la IPv4 al final: ::ffff:1.2.3.4) */
function grupos(ip) {
  let s = ip.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  const m = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (m) { const p = m[1].split(".").map(Number); s = s.slice(0, -m[1].length) + ((p[0] << 8) | p[1]).toString(16) + ":" + ((p[2] << 8) | p[3]).toString(16); }
  const [a, b] = s.split("::"), A = a ? a.split(":") : [], B = b !== undefined ? (b ? b.split(":") : []) : null;
  const all = B ? [...A, ...Array(8 - A.length - B.length).fill("0"), ...B] : A;
  return all.length === 8 ? all.map(x => parseInt(x || "0", 16)) : null;
}
const ipv4De = (hi, lo) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;

/** ¿la IP es interna o especial? (true = no conectarse) */
export function ipBloqueada(ip) {
  ip = String(ip || "").replace(/^\[|\]$/g, "");
  if (net.isIPv4(ip)) return v4.check(ip, "ipv4");
  if (!net.isIPv6(ip)) return true;
  const g = grupos(ip); if (!g) return true;
  // IPv4 escondida dentro de la IPv6
  if (g.slice(0, 5).every(x => x === 0) && (g[5] === 0xffff || g[5] === 0)) return g[5] === 0 && g[6] === 0 && g[7] <= 1 ? true : ipBloqueada(ipv4De(g[6], g[7])); // ::ffff:a.b.c.d y ::a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b) return ipBloqueada(ipv4De(g[6], g[7]));       // NAT64
  if (g[0] === 0x2002) return ipBloqueada(ipv4De(g[1], g[2]));                         // 6to4
  return v6.check(g.map(x => x.toString(16)).join(":"), "ipv6");
}
const nombreInterno = (h) => /^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.lan|.*\.home\.arpa)$/i.test(h) || !h.includes(".") && !net.isIP(h);
const err = (msg, status = 403, code = "blocked") => Object.assign(new Error(msg), { status, code });

/** resuelve y revisa: devuelve las direcciones solo si todas son públicas */
export async function buscarSeguro(host) {
  host = String(host || "").replace(/^\[|\]$/g, "");
  if (net.isIP(host)) { if (ipBloqueada(host)) throw err("Por seguridad no se permiten direcciones internas"); return [{ address: host, family: net.isIP(host) }]; }
  if (nombreInterno(host)) throw err("Por seguridad no se permiten direcciones internas");
  const addrs = await dns.promises.lookup(host, { all: true, verbatim: true }).catch(() => { throw err("No se encontró el sitio " + host, 502, "dns"); });
  if (!addrs.length) throw err("No se encontró el sitio " + host, 502, "dns");
  if (addrs.some(a => ipBloqueada(a.address))) throw err("Ese sitio apunta a una dirección interna");
  return addrs;
}
/* lookup para http/net: entrega la dirección ya revisada (la conexión no vuelve a preguntar al DNS) */
const fijo = (addrs) => (_host, opts, cb) => { if (typeof opts === "function") { cb = opts; opts = {}; } const a = addrs[0]; if (opts && opts.all) cb(null, addrs.map(x => ({ address: x.address, family: x.family }))); else cb(null, a.address, a.family); };

/**
 * fetch con la IP fijada. Devuelve un Response estándar (status, headers, body en flujo).
 * opciones: method, headers, body (string | Buffer | Readable), signal, timeout (ms), protocols (["https:"] por defecto también acepta http:)
 */
export async function fetchSeguro(input, o = {}) {
  const url = input instanceof URL ? input : new URL(String(input));
  const allowed = o.protocols || ["http:", "https:"];
  if (!allowed.includes(url.protocol)) throw err("Protocolo no permitido", 400, "proto");
  if (url.username || url.password) throw err("La dirección no puede llevar usuario y contraseña", 400, "auth");
  const addrs = await buscarSeguro(url.hostname);
  const lib = url.protocol === "https:" ? https : http, host = url.hostname.replace(/^\[|\]$/g, "");
  const headers = { ...(o.headers || {}) }; for (const k of Object.keys(headers)) if (headers[k] == null) delete headers[k];
  if (!Object.keys(headers).some(k => k.toLowerCase() === "accept-encoding")) headers["accept-encoding"] = "gzip, deflate, br";
  return await new Promise((resolve, reject) => {
    const req = lib.request({ protocol: url.protocol, hostname: host, port: url.port || undefined, path: url.pathname + url.search, method: o.method || "GET", headers,
      lookup: fijo(addrs), servername: net.isIP(host) ? undefined : host, agent: false, signal: o.signal, timeout: o.timeout || 30_000 }, (res) => {
      const h = new Headers(); for (let i = 0; i < res.rawHeaders.length; i += 2) { try { h.append(res.rawHeaders[i], res.rawHeaders[i + 1]); } catch {} }
      let stream = res; const enc = String(res.headers["content-encoding"] || "").toLowerCase().trim();
      const dec = enc === "gzip" || enc === "x-gzip" ? zlib.createGunzip() : enc === "deflate" ? zlib.createInflate() : enc === "br" ? zlib.createBrotliDecompress() : null;
      if (dec) { stream = res.pipe(dec); res.on("error", e => dec.destroy(e)); h.delete("content-encoding"); h.delete("content-length"); }
      const status = res.statusCode || 502, empty = (o.method || "GET") === "HEAD" || status === 204 || status === 304 || status < 200;
      if (empty) res.resume();
      const r = new Response(empty ? null : Readable.toWeb(stream), { status: status < 200 ? 502 : status, statusText: res.statusMessage || "", headers: h });
      Object.defineProperty(r, "url", { value: url.href }); resolve(r);
    });
    req.on("timeout", () => req.destroy(err("El sitio tardó demasiado en responder", 504, "timeout")));
    req.on("error", (e) => reject(Object.assign(e, { cause: e.cause || { code: e.code } })));
    const b = o.body;
    if (b == null) req.end(); else if (typeof b === "string" || Buffer.isBuffer(b) || b instanceof Uint8Array) req.end(b);
    else if (typeof b.pipe === "function") b.pipe(req); else req.end(String(b));
  });
}

/** socket (TCP o TLS) a una dirección pública, con la IP fijada: para IMAP y SMTP */
export async function conectarSeguro(host, port, opts = {}) {
  const addrs = await buscarSeguro(host);
  const base = { host, port, lookup: fijo(addrs), ...(opts.tls ? { servername: net.isIP(host) ? undefined : host, rejectUnauthorized: opts.rejectUnauthorized !== false } : {}) };
  return opts.tls ? tls.connect(base) : net.connect(base);
}
/** el mismo lookup para quien arma la conexión por su cuenta (p. ej. STARTTLS sobre un socket ya abierto) */
export const lookupFijo = fijo;
