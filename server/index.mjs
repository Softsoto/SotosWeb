/* ============================================================
   Sotos OS — servidor
   © 2026 Sebastian Sotomontes

   Desarrollo (:8787)   /api/* -> API; el escritorio lo sirve Vite (:5173)
   Producción (NODE_ENV=production)   API + escritorio compilado (web/dist)
   ============================================================ */
import "./hilos.mjs"; // primero: tamaño del grupo de hilos de Node
import http from "node:http";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleClima } from "./clima.mjs";

// si algo se escapa, queda escrito en errores.log de la carpeta de datos (en Docker, el volumen: sobrevive a reinicios)
// y el servidor sigue en pie; cada arranque también se anota, para ver si Sotos se reinicia y cuándo
const LOG_DIR = path.resolve(process.env.SOTOS_DATA || path.join(path.dirname(fileURLToPath(import.meta.url)), "data"));
const errLog = (kind, e) => { const line = `[${new Date().toISOString()}] ${kind}: ${e?.stack || e}\n`; if (kind !== "inicio") console.error(line); try { fs.mkdirSync(LOG_DIR, { recursive: true }); const f = path.join(LOG_DIR, "errores.log"); try { if (fs.statSync(f).size > 2_000_000) fs.renameSync(f, f + ".1"); } catch {} fs.appendFileSync(f, line); } catch {} };
if (process.env.SOTOS_SMOKE !== "1") errLog("inicio", `pid ${process.pid}`);
process.on("uncaughtException", e => errLog("uncaughtException", e));
process.on("unhandledRejection", e => errLog("unhandledRejection", e));
process.on("exit", c => { if (c) errLog("exit", "código " + c); });
import { HttpError, json } from "./http.mjs";
import { handleAuth, requireUser } from "./auth.mjs";
import { handleFs } from "./fs.mjs";
import { handleSearch } from "./busqueda.mjs";
import { handleIa } from "./ia.mjs";
import { handleNubes } from "./nubes.mjs";
import { handleShares, handlePublicShare } from "./shares.mjs";
import { handleOO } from "./oo.mjs";
import { handleNotifications, handleContacts, handlePresence } from "./social.mjs";
import { handleInbox } from "./inbox.mjs";
import { handleNas, nasEnabled } from "./nas.mjs";
import { handleAlmacen } from "./almacen.mjs";
import { handleContenedores } from "./contenedores.mjs";
import { handleVelocidad } from "./velocidad.mjs";
import { handleConvertir } from "./convertidor.mjs";
import { handleDdns, startDdns } from "./ddns.mjs";
import { handleAdmin } from "./admin.mjs";
import { handleCalendar, handleTasks } from "./agenda.mjs";
import { handleStore } from "./store.mjs";
import { handleMail, publicUrl } from "./mail.mjs";
import { handleWa } from "./wa.mjs";
import { bootWa } from "./wa-servicio.mjs";
import { handleWaCloud } from "./wa-cloud.mjs";
import { handleAnuncios } from "./anuncios.mjs";
import { handleMedia } from "./media.mjs";
import { handleVault } from "./vault.mjs";
import { handleDav, handleDavKeys } from "./dav.mjs";
import { handleCalDav } from "./caldav.mjs";
import { handleApps, serveExtApp, casaCsp, serveSdk } from "./apps.mjs";
import { handlePublicDonations } from "./donaciones.mjs";
import { handleDescargas } from "./descargas.mjs";
import { handlePush } from "./push.mjs";
import { handleJellyfin, proxyJellyfin, upgradeJellyfin } from "./jellyfin.mjs";
import { handleImmich } from "./immich.mjs";
import { handleSetup, handleServices, serveInstaller, serveTourImage, isInstalled } from "./setup.mjs";
import "./backup.mjs";      // copias de seguridad diarias
import "./maintenance.mjs"; // papelera automática y avisos de espacio
import { handleWorlds } from "./worlds.mjs";
import { currentVersion } from "./updates.mjs";

// prueba de arranque del actualizador: todos los módulos cargaron bien → salir sin abrir puertos
if (process.env.SOTOS_SMOKE === "1") { console.log("[sotos] arranque comprobado"); process.exit(0); }
startDdns(); // DNS dinámico (si está configurado)
const PORT = Number(process.env.PORT || 8787);
const PROD = process.env.NODE_ENV === "production";
const HOST = process.env.HOST || (PROD ? "0.0.0.0" : "127.0.0.1"); // en desarrollo, solo este equipo

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")) out.push(a.address);
  return out;
}
const WEB_DIR = path.resolve(process.env.SOTOS_WEB || fileURLToPath(new URL("../web/dist", import.meta.url)));

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".wasm": "application/wasm", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".md": "text/markdown; charset=utf-8", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };
const SEC = { "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "DENY", "permissions-policy": "geolocation=(), camera=(self), microphone=(self)" };

// lo que el escritorio necesita saber del servidor sin iniciar sesión (servicios opcionales propios)
const clientConfig = () => ({ drawio: (process.env.DRAWIO_URL || "").replace(/\/$/, "") || null, nas: nasEnabled(), publicUrl: publicUrl() || null });
function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(WEB_DIR, rel);
  if (!file.startsWith(WEB_DIR)) { res.writeHead(400); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(WEB_DIR, "index.html"); // SPA
  if (!fs.existsSync(file)) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Compila primero el escritorio: cd web && npm run build"); }
  const ext = path.extname(file);
  const headers = { "content-type": MIME[ext] || "application/octet-stream", "cache-control": rel.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache", ...SEC };
  // el escritorio nunca va dentro de otro sitio; juegos y apps de la Tienda sí van en ventanas del propio Sotos
  if (file !== path.join(WEB_DIR, "index.html")) headers["x-frame-options"] = "SAMEORIGIN";
  // apps de la casa: origen opaco y CSP por app, igual que las de terceros (/ext-apps/)
  const am = /^\/apps\/([a-z0-9-]+)\//.exec(rel); if (am && am[1] !== "comun") { headers["content-security-policy"] = casaCsp(am[1]); headers["referrer-policy"] = "no-referrer"; }
  if (rel.startsWith("/apps/")) headers["access-control-allow-origin"] = "*"; // las apps aisladas leen sus propios archivos (y los comunes) con fetch
  if (path.basename(file) === "index.html") {
    // el escritorio: sin plugins, sin <base> ajeno y nunca dentro de otro sitio
    if (file === path.join(WEB_DIR, "index.html") && !headers["content-security-policy"]) headers["content-security-policy"] = "object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
    const cfg = JSON.stringify(clientConfig()).replace(/</g, "\\u003c");
    const html = fs.readFileSync(file, "utf8").replace("<head>", `<head><script>window.__SOTOS__=${cfg}</script>`);
    res.writeHead(200, headers); return res.end(html);
  }
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
}

async function handleApi(req, res) {
  const parts = new URL(req.url, "http://x").pathname.split("/").filter(Boolean).slice(1); // sin "api"
  const [area, ...rest] = parts;
  // anti-CSRF: toda escritura desde el navegador lleva X-Sotos (los formularios ajenos no pueden ponerla)
  const signedByOO = (area === "oo" && (rest[0] === "callback" || rest[0] === "file")) || (area === "wacloud" && rest[0] === "webhook"); // firmados por ONLYOFFICE / por Meta (HMAC)
  if (!["GET", "HEAD"].includes(req.method) && !signedByOO && req.headers["x-sotos"] !== "1") return json(res, 403, { error: "Petición no permitida" });
  switch (area) {
    case "health": return json(res, 200, { ok: true, name: "Sotos OS", by: "Sebastian Sotomontes", version: currentVersion() });
    case "client-config": return json(res, 200, clientConfig());
    case "info": // direcciones para entrar desde otros equipos de la red (solo en el modo "este equipo")
      return json(res, 200, { port: PORT, lan: process.env.SOTOS_SHOW_LAN === "1" ? lanAddresses().map(ip => `http://${ip}:${PORT}`) : [] });
    case "auth": return handleAuth(req, res, rest[0], rest);
    case "fs": return handleFs(req, res, rest);
    case "search": return handleSearch(req, res);
    case "ia": return handleIa(req, res, rest);
    case "nubes": return handleNubes(req, res, rest);
    case "shares": return handleShares(req, res, rest);
    case "s": return handlePublicShare(req, res, rest);
    case "apps": return handleApps(req, res, rest);
    case "donar": return handlePublicDonations(req, res);
    case "descargas": return handleDescargas(req, res, rest);
    case "oo": return handleOO(req, res, rest);
    case "notifications": return handleNotifications(req, res, rest);
    case "contacts": return handleContacts(req, res, rest);
    case "worlds": return handleWorlds(req, res, rest);
    case "inbox": return handleInbox(req, res, rest);
    case "nas": return handleNas(req, res, rest);
    case "almacen": return handleAlmacen(req, res, rest);
    case "contenedores": return handleContenedores(req, res, rest); // Docker: ver todo, manejar solo lo de Sotos
    case "velocidad": return handleVelocidad(req, res, rest);       // prueba de velocidad equipo ↔ servidor
    case "convertir": return handleConvertir(req, res, rest);       // video, audio e imágenes con ffmpeg
    case "ddns": return handleDdns(req, res, rest);                 // DNS dinámico: DuckDNS, No-IP, Dynu, FreeDNS, Cloudflare
    case "presence": return handlePresence(req, res);
    case "admin": return handleAdmin(req, res, rest);
    case "calendar": return handleCalendar(req, res, rest);
    case "tasks": return handleTasks(req, res, rest);
    case "store": return handleStore(req, res, rest);
    case "mail": return handleMail(req, res, rest);
    case "wa": return handleWa(req, res, rest);
    case "wacloud": return handleWaCloud(req, res, rest); // WhatsApp Business, API oficial de Meta
    case "anuncios": return handleAnuncios(req, res, rest); // tablón de anuncios (intranet)
    case "media": return handleMedia(req, res, rest);
    case "vault": return handleVault(req, res, rest);
    case "dav-keys": return handleDavKeys(req, res, rest);
    case "push": return handlePush(req, res, rest);
    case "jellyfin": return handleJellyfin(req, res, rest);
    case "immich": return handleImmich(req, res, rest);
    case "install": return handleSetup(req, res, rest);
    case "services": return handleServices(req, res, rest, requireUser(req));
    case "clima": return handleClima(req, res, rest); // widget del clima (MET Norway + OpenStreetMap)
  }
  return json(res, 404, { error: "No encontrado" });
}

const server = http.createServer(async (req, res) => {
  try {
    // cabeceras de seguridad para todas las respuestas (API, WebDAV, CalDAV, apps)
    res.setHeader("x-content-type-options", "nosniff");
    // HSTS solo cuando de verdad llega por HTTPS: así el navegador nunca vuelve a intentar HTTP plano
    if (req.socket.encrypted || (process.env.TRUST_PROXY && req.headers["x-forwarded-proto"] === "https")) res.setHeader("strict-transport-security", "max-age=31536000");
    // instalador web: mientras Sotos no esté instalado, todo lleva al asistente
    if (req.url === "/instalar" || req.url.startsWith("/instalar?")) return serveInstaller(req, res);
    if (req.url.startsWith("/instalar/tour/")) return serveTourImage(req, res);
    if (!isInstalled() && !req.url.startsWith("/api/") && (req.headers.accept || "").includes("text/html")) { res.writeHead(302, { location: "/instalar" }); return res.end(); }
    if (req.url === "/dav" || req.url.startsWith("/dav/")) return await handleDav(req, res); // unidad de red (WebDAV)
    if (req.url.startsWith("/ext-apps/") && req.method === "GET") return serveExtApp(req, res); // apps del SDK (origen opaco)
    if (req.url.split("?")[0] === "/sdk/sotos-sdk.js") return serveSdk(req, res);
    if (req.url === "/cal" || req.url.startsWith("/cal/") || req.url.startsWith("/.well-known/caldav") || req.url.startsWith("/.well-known/carddav")) return await handleCalDav(req, res); // calendario y contactos (CalDAV/CardDAV)
    if (req.url === "/jellyfin" || req.url.startsWith("/jellyfin/")) return proxyJellyfin(req, res); // Cine
    if (req.url.startsWith("/api/")) return await handleApi(req, res);
    if (PROD) return serveStatic(req, res);
    json(res, 404, { error: "En desarrollo, el escritorio se abre en el puerto de Vite (5173)" });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error("[sotos]", req.method, req.url, e);
    if (!res.headersSent) json(res, status, { error: status === 500 ? "Error interno" : e.message });
    else res.end();
  }
});
server.requestTimeout = 0; // subidas grandes
server.on("upgrade", (req, socket, head) => { if (req.url.startsWith("/jellyfin/")) return upgradeJellyfin(req, socket, head); socket.destroy(); });
server.listen(PORT, HOST, () => {
  console.log(`[sotos] escritorio en http://localhost:${PORT}${PROD ? " (producción)" : ""}`);
  if (process.env.SOTOS_SHOW_LAN === "1") lanAddresses().forEach(ip => console.log(`[sotos] desde otros equipos: http://${ip}:${PORT}`));
  bootWa(); // WhatsApp integrado, si el administrador lo dejó encendido
});

