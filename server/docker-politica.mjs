/* ============================================================
   Sotos — política de Docker: lo ÚNICO que Sotos le puede pedir a Docker
   La comparten Sotos (modo directo) y el ayudante (docker-ayudante.mjs). Todo lo que no está aquí se rechaza:
   imágenes fuera de la lista, actuar sobre contenedores ajenos (listarlos sí: «ps» y «stats», solo lectura), --privileged, --cap-add, red o PID del equipo, dispositivos,
   montar docker.sock o carpetas fuera de los datos de Sotos (también a través de enlaces simbólicos), exec arbitrarios.
   Compose (Immich): se valida el modelo EFECTIVO (`docker compose config --format json`, con anclas, variables y
   volúmenes en forma larga ya resueltos) contra una lista cerrada, no el YAML crudo.
   Sin dependencias. © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";

export const IMAGES = new Set(["onlyoffice/documentserver:9.1.0", "ghcr.io/euro-office/documentserver:v9.3.1", "jgraph/drawio:32.6.9",
  "jellyfin/jellyfin:10.10.7"]);
const NAME = /^[a-z0-9][a-z0-9_.-]{0,40}-(docs|drawio|jellyfin)$/;
const NETWORK = /^[a-z0-9][a-z0-9_.-]{0,62}$/;
const PORT = /^(127\.0\.0\.1:)?\d{2,5}(-\d{2,5})?:\d{2,5}(-\d{2,5})?(\/udp)?$/;
const ENV = /^[A-Z][A-Z0-9_]{0,63}=[^\n\r\0]{0,400}$/;
const PROJECT = /^[a-z0-9][a-z0-9_.-]{0,40}-immich$/;
/** contenedores que instaló Sotos (los únicos que la app Contenedores puede encender, apagar, reiniciar o leer) */
export const MANAGED = (n) => typeof n === "string" && (NAME.test(n) || /^immich_(server|machine_learning|redis|postgres)$/.test(n));
const JSON_FMT = "{{json .}}";
const deny = (m) => { throw Object.assign(new Error("Docker: operación no permitida (" + m + ")"), { status: 403 }); };

/* ---------- rutas canónicas ---------- */
/** ruta real: resuelve enlaces simbólicos del tramo que ya existe y añade el resto (que no puede llevar «..») */
export function realPath(p) {
  if (typeof p !== "string" || !p || /[\0]/.test(p)) return null;
  if (!path.isAbsolute(p)) return null; // nada relativo ni ambiguo
  let cur = path.resolve(p); const rest = [];
  for (;;) {
    try { const real = fs.realpathSync.native(cur); return rest.length ? path.join(real, ...rest.reverse()) : real; }
    catch { const parent = path.dirname(cur); if (parent === cur) return null; rest.push(path.basename(cur)); cur = parent; }
  }
}
/** ¿p queda dentro de root una vez resueltos los enlaces? (insensible a mayúsculas en Windows) */
export function insideReal(p, root) {
  const r = realPath(root), x = realPath(p); if (!r || !x) return false;
  const norm = (s) => process.platform === "win32" ? s.toLowerCase() : s;
  return norm(x) === norm(r) || norm(x).startsWith(norm(r).replace(/[\\/]+$/, "") + path.sep);
}

/* ---------- Compose de Immich: lista cerrada sobre el modelo efectivo ---------- */
const IMMICH = {
  "immich-server": { container: "immich_server", image: /^ghcr\.io\/immich-app\/immich-server:v\d+\.\d+\.\d+$/, ports: [2283] },
  "immich-machine-learning": { container: "immich_machine_learning", image: /^ghcr\.io\/immich-app\/immich-machine-learning:v\d+\.\d+\.\d+$/, ports: [] },
  "redis": { container: "immich_redis", image: /^docker\.io\/valkey\/valkey:[\w.-]{1,40}@sha256:[0-9a-f]{64}$/, ports: [] },
  "database": { container: "immich_postgres", image: /^ghcr\.io\/immich-app\/postgres:[\w.-]{1,80}@sha256:[0-9a-f]{64}$/, ports: [] },
};
const SERVICE_KEYS = new Set(["container_name", "image", "volumes", "env_file", "environment", "ports", "depends_on", "restart", "healthcheck", "shm_size", "networks", "command", "entrypoint"]);
const TOP_KEYS = new Set(["name", "services", "volumes", "networks"]);
/** valida el JSON de `docker compose config --format json`. allowNetwork = nombre de la red externa de Sotos (si hay) */
export function validateComposeModel(model, { dataDir, allowNetwork = "" } = {}) {
  if (!model || typeof model !== "object" || !model.services) deny("compose sin servicios");
  for (const k of Object.keys(model)) if (!TOP_KEYS.has(k) && !k.startsWith("x-")) deny("compose: «" + k + "» no está permitido");
  for (const [name, v] of Object.entries(model.volumes || {})) { // volúmenes con nombre: sin drivers ni opciones (driver_opts puede montar el disco del equipo)
    if (v && (v.driver || v.driver_opts || v.external)) deny("compose: volumen «" + name + "» con driver u opciones");
  }
  for (const [name, n] of Object.entries(model.networks || {})) {
    if (name === "default") { if (n && (n.driver && n.driver !== "bridge" || n.external)) deny("compose: red por defecto modificada"); continue; }
    if (!(allowNetwork && n && n.external && n.name === allowNetwork)) deny("compose: red «" + name + "» no permitida");
  }
  for (const [name, s] of Object.entries(model.services)) {
    const rule = IMMICH[name]; if (!rule) deny("compose: servicio «" + name + "» fuera de la lista");
    for (const k of Object.keys(s)) if (!SERVICE_KEYS.has(k)) deny(`compose: ${name}.${k} no está permitido`);
    if (s.command != null || s.entrypoint != null) deny(`compose: ${name} cambia el comando de la imagen`);
    if (s.container_name !== rule.container) deny(`compose: ${name} con nombre de contenedor inesperado`);
    if (!rule.image.test(String(s.image || ""))) deny(`compose: imagen de ${name} fuera de la lista`);
    if (s.restart && !["always", "unless-stopped", "no"].includes(s.restart)) deny(`compose: reinicio de ${name}`);
    for (const p of s.ports || []) {
      const t = Number(p.target); if (!rule.ports.includes(t) || (p.host_ip && !["127.0.0.1", "0.0.0.0", ""].includes(p.host_ip))) deny(`compose: puerto de ${name}`);
    }
    for (const nn of Object.keys(s.networks || {})) if (nn !== "default" && !(model.networks?.[nn]?.external && model.networks[nn].name === allowNetwork)) deny(`compose: ${name} en una red no permitida`);
    for (const m of s.volumes || []) {
      if (m.type === "volume") { if (!model.volumes || !(m.source in model.volumes)) deny(`compose: volumen de ${name} sin declarar`); continue; }
      if (m.type !== "bind") deny(`compose: montaje «${m.type}» en ${name}`);
      const src = String(m.source || "");
      if (/docker\.sock/i.test(src)) deny("compose: docker.sock");
      if (src === "/etc/localtime" && m.read_only) continue; // la hora del equipo, solo lectura
      if (!insideReal(src, dataDir)) deny(`compose: ${name} monta una carpeta fuera de los datos de Sotos`);
    }
  }
  return true;
}

/** revisa los argumentos de «docker …». dataDir = carpeta de datos de Sotos (la única que se puede montar).
   resolveCompose(cwd, proyecto) → modelo efectivo; si se da (quien sí tiene Docker), «compose up» lo exige. */
export function checkDockerArgs(args, { dataDir, cwd, resolveCompose, allowNetwork = process.env.SOTOS_DOCKER_NETWORK || "" } = {}) {
  if (!Array.isArray(args) || !args.length || args.some(a => typeof a !== "string" || a.length > 2000 || /[\0]/.test(a))) deny("argumentos");
  const [cmd, ...r] = args;
  if (cmd === "info") { if (r.join(" ") !== "--format {{.ServerVersion}}") deny("info"); return true; }
  // app Contenedores: ver todos (solo lectura); actuar y leer registros solo de los que instaló Sotos
  if (cmd === "ps") { if (r.length !== 4 || r[0] !== "-a" || r[1] !== "--no-trunc" || r[2] !== "--format" || r[3] !== JSON_FMT) deny("ps"); return true; }
  if (cmd === "stats") { if (r.length !== 4 || r[0] !== "--no-stream" || r[1] !== "--no-trunc" || r[2] !== "--format" || r[3] !== JSON_FMT) deny("stats"); return true; }
  if (["start", "stop", "restart"].includes(cmd)) { if (r.length !== 1 || !MANAGED(r[0])) deny(cmd + ": solo contenedores instalados por Sotos"); return true; }
  if (cmd === "logs") { if (r.length !== 5 || r[0] !== "--tail" || !/^([1-9]\d{0,3})$/.test(r[1]) || Number(r[1]) > 2000 || r[2] !== "--timestamps" || r[3] !== "--" || !MANAGED(r[4])) deny("logs: solo contenedores instalados por Sotos"); return true; }
  if (cmd === "pull") { if (r.length !== 1 || !IMAGES.has(r[0])) deny("imagen fuera de la lista"); return true; }
  if (cmd === "rm") { if (r.length !== 2 || r[0] !== "-f" || !NAME.test(r[1])) deny("rm"); return true; }
  if (cmd === "run") {
    const head = ["-d", "--name"]; if (r[0] !== head[0] || r[1] !== head[1] || !NAME.test(r[2] || "") || r[3] !== "--restart" || r[4] !== "unless-stopped") deny("run");
    const rest = r.slice(5), image = rest[rest.length - 1]; if (!IMAGES.has(image)) deny("imagen fuera de la lista");
    for (let i = 0; i < rest.length - 1; i++) {
      const a = rest[i], v = rest[i + 1];
      if (a === "--network") { if (!NETWORK.test(v) || /^(host|none|bridge)$/.test(v) || (allowNetwork && v !== allowNetwork)) deny("red"); i++; }
      else if (a === "-p") { if (!PORT.test(v)) deny("puerto"); i++; }
      else if (a === "-e") { if (!ENV.test(v)) deny("variable"); i++; }
      else if (a === "-v") {
        const m = /^(.+):(\/[A-Za-z0-9_./-]+)(:ro)?$/.exec(v); if (!m) deny("volumen");
        const host = m[1]; if (/docker\.sock/i.test(v) || !dataDir || !insideReal(host, dataDir)) deny("solo se montan carpetas dentro de los datos de Sotos"); i++;
      }
      else if (/^--shm-size=\d{1,4}[mg]$/.test(a) || a === "--add-host=host.docker.internal:host-gateway") { /* permitido */ }
      else deny("opción «" + a.slice(0, 40) + "»");
    }
    return true;
  }
  if (cmd === "compose") { // solo «compose -p <prefijo>-immich up -d» (y su validación previa «config») en la carpeta de Immich
    const up = r.length === 4 && r[2] === "up" && r[3] === "-d", cfg = r.length === 5 && r[2] === "config" && r[3] === "--format" && r[4] === "json";
    if (r[0] !== "-p" || !PROJECT.test(r[1] || "") || !(up || cfg)) deny("compose");
    if (!cwd || !dataDir || !insideReal(cwd, path.join(dataDir, "servicios", "immich"))) deny("carpeta de compose");
    const dir = realPath(cwd);
    // primer filtro barato sobre los archivos (también donde no hay Docker para resolver el modelo)
    for (const f of fs.readdirSync(dir).filter(n => /^(docker-)?compose.*\.ya?ml$/.test(n))) {
      const y = fs.readFileSync(path.join(dir, f), "utf8");
      if (/privileged\s*:\s*true|docker\.sock|cap_add|pid\s*:\s*["']?host|network_mode\s*:|devices\s*:|security_opt|userns_mode|ipc\s*:\s*["']?host|^\s*build\s*:|^\s*extends\s*:|^include\s*:/im.test(y)) deny(f + " pide permisos peligrosos");
      for (const m of y.matchAll(/^\s*-\s*['"]?([A-Za-z]:[\\/][^:'"\n]+|\/[^:'"\n]+):(\/[^\s'":]*)(:ro)?/gm))
        if (!insideReal(m[1], dataDir) && !(m[1] === "/etc/localtime" && m[3])) deny(f + " monta una carpeta fuera de los datos");
    }
    const envf = path.join(dir, ".env");
    if (fs.existsSync(envf)) for (const l of fs.readFileSync(envf, "utf8").split(/\r?\n/)) {
      const m = /^\s*(UPLOAD_LOCATION|DB_DATA_LOCATION)\s*=\s*(.+?)\s*$/.exec(l);
      if (m && !insideReal(path.resolve(dir, m[2].replace(/^["']|["']$/g, "")), dataDir)) deny(".env pone " + m[1] + " fuera de los datos");
    }
    if (up && resolveCompose) { // el modelo efectivo manda: anclas, variables, archivos override y forma larga ya resueltos
      let model; try { model = resolveCompose(dir, r[1]); } catch (e) { deny("no se pudo validar el compose (" + String(e.message || e).slice(0, 120) + ")"); }
      validateComposeModel(model, { dataDir, allowNetwork });
    }
    return true;
  }
  if (cmd === "exec") {
    if (r[0] === "immich_postgres" && r[1] === "pg_dumpall" && r.slice(2, 5).join(" ") === "--clean --if-exists -U" && /^[a-z_][a-z0-9_]{0,62}$/i.test(r[5] || "") && r.length === 6) return true;
    deny("exec");
  }
  deny("comando «" + String(cmd).slice(0, 20) + "»");
}

/** resolver real del modelo efectivo (solo donde hay Docker: modo directo o el ayudante) */
export async function makeComposeResolver() {
  const { execFileSync } = await import("node:child_process");
  return (dir, project) => JSON.parse(execFileSync("docker", ["compose", "-p", project, "config", "--format", "json"], { cwd: dir, timeout: 30_000, windowsHide: true, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 }));
}
