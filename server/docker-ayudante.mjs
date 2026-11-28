/* ============================================================
   Sotos — ayudante de Docker (proceso aparte, el ÚNICO con acceso a Docker)
   Escucha solo en 127.0.0.1 y pide un token. Ejecuta únicamente lo que permite docker-politica.mjs,
   sin shell, y devuelve la salida línea a línea. Sotos corre como otro usuario sin acceso a Docker.
     SOTOS_DATA=/ruta/a/datos SOTOS_DOCKER_HELPER_TOKEN=<secreto largo> node server/docker-ayudante.mjs
     variables: SOTOS_DOCKER_HELPER_PORT (8793), SOTOS_DOCKER_HELPER_HOST (127.0.0.1)
   En Sotos: SOTOS_DOCKER_HELPER=http://127.0.0.1:8793 y el mismo SOTOS_DOCKER_HELPER_TOKEN.
   Sin dependencias. © 2026 Sebastian Sotomontes
   ============================================================ */
import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { spawn } from "node:child_process";
import { checkDockerArgs, makeComposeResolver } from "./docker-politica.mjs";

const TOKEN = process.env.SOTOS_DOCKER_HELPER_TOKEN || "", DATA = path.resolve(process.env.SOTOS_DATA || path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "data"));
const PORT = Number(process.env.SOTOS_DOCKER_HELPER_PORT || 8793), HOST = process.env.SOTOS_DOCKER_HELPER_HOST || "127.0.0.1";
if (TOKEN.length < 24) { console.error("[ayudante] Falta SOTOS_DOCKER_HELPER_TOKEN (al menos 24 caracteres)"); process.exit(2); }
if (!/^(127\.0\.0\.1|::1|localhost)$/.test(HOST)) { console.error("[ayudante] Solo escucha en el propio equipo (127.0.0.1)"); process.exit(2); }
const okToken = (h) => { const a = Buffer.from(String(h || "").replace(/^Bearer /, "")), b = Buffer.from(TOKEN); return a.length === b.length && crypto.timingSafeEqual(a, b); };
let busy = 0, minute = 0, count = 0; const resolveCompose = await makeComposeResolver();

http.createServer((req, res) => {
  if (req.method !== "POST" || req.url !== "/docker") { res.writeHead(404); return res.end(); }
  if (!okToken(req.headers.authorization)) { res.writeHead(401); return res.end("token"); }
  const m = Math.floor(Date.now() / 60000); if (m !== minute) { minute = m; count = 0; }
  if (busy >= 4 || ++count > 120) { res.writeHead(429); return res.end("ocupado"); } // nunca más de 4 a la vez ni 120 por minuto
  let body = ""; req.on("data", d => { body += d; if (body.length > 64 * 1024) req.destroy(); });
  req.on("end", () => {
    let args, cwd; try { ({ args, cwd } = JSON.parse(body)); checkDockerArgs(args, { dataDir: DATA, cwd, resolveCompose }); }
    catch (e) { res.writeHead(e.status || 400); return res.end(e.message); }
    busy++; res.writeHead(200, { "content-type": "application/x-ndjson" });
    const p = spawn("docker", args, { cwd: cwd || undefined, windowsHide: true, shell: false });
    const send = (o) => res.write(JSON.stringify(o) + "\n");
    p.stdout.on("data", d => send({ o: d.toString("base64") })); p.stderr.on("data", d => send({ e: d.toString("base64") }));
    p.on("error", e => { send({ e: Buffer.from(e.message).toString("base64") }); });
    p.on("close", c => { busy--; send({ code: c ?? 1 }); res.end(); });
    console.log(`[ayudante] docker ${args.slice(0, 3).join(" ")}…`);
  });
}).listen(PORT, HOST, () => console.log(`[ayudante] Docker para Sotos en http://${HOST}:${PORT} (datos: ${DATA})`));
