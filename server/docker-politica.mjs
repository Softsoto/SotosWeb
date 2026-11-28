/* ============================================================
   Sotos — política de Docker: lo ÚNICO que Sotos le puede pedir a Docker
   La comparten Sotos (modo directo) y el ayudante (docker-ayudante.mjs). Todo lo que no está aquí se rechaza:
   imágenes fuera de la lista, contenedores ajenos, --privileged, --cap-add, red o PID del equipo, dispositivos,
   montar docker.sock o carpetas fuera de los datos de Sotos, compose con opciones peligrosas, exec arbitrarios.
   Sin dependencias. © 2026 Sebastian Sotomontes
   ============================================================ */
import fs from "node:fs";
import path from "node:path";

export const IMAGES = new Set(["onlyoffice/documentserver:9.1.0", "ghcr.io/euro-office/documentserver:v9.3.1", "jgraph/drawio:32.6.9",
  "ghcr.io/m1k1o/neko/firefox:3.0.8", "jellyfin/jellyfin:10.10.7"]);
const NAME = /^[a-z0-9][a-z0-9_.-]{0,40}-(docs|drawio|neko|jellyfin)$/;
const NETWORK = /^[a-z0-9][a-z0-9_.-]{0,62}$/;
const PORT = /^(127\.0\.0\.1:)?\d{2,5}(-\d{2,5})?:\d{2,5}(-\d{2,5})?(\/udp)?$/;
const ENV = /^[A-Z][A-Z0-9_]{0,63}=[^\n\r\0]{0,400}$/;
// guion fijo que abre una dirección en el Firefox de Neko (la dirección va como argumento aparte, nunca dentro del guion)
export const NEKO_SCRIPT = `xdotool search --onlyvisible --class firefox windowactivate --sync %@ >/dev/null 2>&1; xdotool key --clearmodifiers ctrl+t; sleep 0.3; xdotool type --delay 6 -- "$1"; xdotool key Return`;
const deny = (m) => { throw Object.assign(new Error("Docker: operación no permitida (" + m + ")"), { status: 403 }); };
const inside = (p, root) => { const r = path.resolve(root), x = path.resolve(p); return x === r || x.startsWith(r + path.sep); };

/** revisa los argumentos de «docker …»; dataDir = carpeta de datos de Sotos (la única que se puede montar) */
export function checkDockerArgs(args, { dataDir, cwd } = {}) {
  if (!Array.isArray(args) || !args.length || args.some(a => typeof a !== "string" || a.length > 2000 || /[\0]/.test(a))) deny("argumentos");
  const [cmd, ...r] = args;
  if (cmd === "info") { if (r.join(" ") !== "--format {{.ServerVersion}}") deny("info"); return true; }
  if (cmd === "pull") { if (r.length !== 1 || !IMAGES.has(r[0])) deny("imagen fuera de la lista"); return true; }
  if (cmd === "rm") { if (r.length !== 2 || r[0] !== "-f" || !NAME.test(r[1])) deny("rm"); return true; }
  if (cmd === "run") {
    const head = ["-d", "--name"]; if (r[0] !== head[0] || r[1] !== head[1] || !NAME.test(r[2] || "") || r[3] !== "--restart" || r[4] !== "unless-stopped") deny("run");
    const rest = r.slice(5), image = rest[rest.length - 1]; if (!IMAGES.has(image)) deny("imagen fuera de la lista");
    for (let i = 0; i < rest.length - 1; i++) {
      const a = rest[i], v = rest[i + 1];
      if (a === "--network") { if (!NETWORK.test(v) || /^(host|none)$/.test(v)) deny("red"); i++; }
      else if (a === "-p") { if (!PORT.test(v)) deny("puerto"); i++; }
      else if (a === "-e") { if (!ENV.test(v)) deny("variable"); i++; }
      else if (a === "-v") {
        const m = /^(.+):(\/[A-Za-z0-9_./-]+)(:ro)?$/.exec(v); if (!m) deny("volumen");
        const host = m[1]; if (/docker\.sock/i.test(v) || !dataDir || !inside(host, dataDir)) deny("solo se montan carpetas dentro de los datos de Sotos"); i++;
      }
      else if (/^--shm-size=\d{1,4}[mg]$/.test(a) || a === "--add-host=host.docker.internal:host-gateway") { /* permitido */ }
      else deny("opción «" + a.slice(0, 40) + "»");
    }
    return true;
  }
  if (cmd === "compose") { // solo «compose -p <prefijo>-immich up -d» en la carpeta de Immich, con archivos sin opciones peligrosas
    if (r.length !== 4 || r[0] !== "-p" || !/^[a-z0-9][a-z0-9_.-]{0,40}-immich$/.test(r[1]) || r[2] !== "up" || r[3] !== "-d") deny("compose");
    const dir = cwd && path.resolve(cwd); if (!dir || !dataDir || !inside(dir, path.join(dataDir, "servicios", "immich"))) deny("carpeta de compose");
    for (const f of fs.readdirSync(dir).filter(n => /^docker-compose.*\.ya?ml$/.test(n))) {
      const y = fs.readFileSync(path.join(dir, f), "utf8");
      if (/privileged\s*:\s*true|docker\.sock|cap_add|pid\s*:\s*["']?host|network_mode\s*:\s*["']?host|devices\s*:|security_opt|userns_mode|ipc\s*:\s*["']?host/i.test(y)) deny(f + " pide permisos peligrosos");
      for (const m of y.matchAll(/^\s*-\s*['"]?([A-Za-z]:[\\/][^:'"\n]+|\/[^:'"\n]+):(\/[^\s'":]*)(:ro)?/gm)) if (!inside(m[1], dataDir) && !(m[1] === "/etc/localtime" && m[3])) deny(f + " monta una carpeta fuera de los datos"); // /etc/localtime de solo lectura: la hora del equipo
    }
    const envf = path.join(dir, ".env"); if (fs.existsSync(envf)) for (const l of fs.readFileSync(envf, "utf8").split(/\r?\n/)) { const m = /^\s*(UPLOAD_LOCATION|DB_DATA_LOCATION)\s*=\s*(.+?)\s*$/.exec(l); if (m && !inside(path.resolve(dir, m[2].replace(/^["']|["']$/g, "")), dataDir)) deny(".env pone " + m[1] + " fuera de los datos");
    }
    return true;
  }
  if (cmd === "exec") {
    if (r[0] === "immich_postgres" && r[1] === "pg_dumpall" && r.slice(2, 5).join(" ") === "--clean --if-exists -U" && /^[a-z_][a-z0-9_]{0,62}$/i.test(r[5] || "") && r.length === 6) return true;
    if (r.slice(0, 4).join(" ") === "-u neko -e DISPLAY=:99.0" && NAME.test(r[4] || "") && /-neko$/.test(r[4]) && r[5] === "sh" && r[6] === "-c" && r[7] === NEKO_SCRIPT && r[8] === "sh" && /^https?:\/\/[^\s"'`$\\]{1,2000}$/.test(r[9] || "") && r.length === 10) return true;
    deny("exec");
  }
  deny("comando «" + String(cmd).slice(0, 20) + "»");
}
