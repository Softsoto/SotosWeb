// Sotos — política de Docker y ayudante: lo único que Sotos puede pedirle a Docker
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process";
import { execFileSync } from "node:child_process";
import { checkDockerArgs, NEKO_SCRIPT, validateComposeModel, makeComposeResolver, insideReal } from "../server/docker-politica.mjs";
const hasCompose = (() => { try { execFileSync("docker", ["compose", "version"], { stdio: "ignore", timeout: 15000 }); return true; } catch { return false; } })();

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-docker-")), ok = (a, o = {}) => checkDockerArgs(a, { dataDir: DATA, ...o }), no = (a, o = {}) => assert.throws(() => ok(a, o), /no permitida/, a.join(" "));
const run = (name, ...rest) => ["run", "-d", "--name", name, "--restart", "unless-stopped", ...rest];

test("política: lo que los servicios de Sotos necesitan, pasa", () => {
  assert.ok(ok(["info", "--format", "{{.ServerVersion}}"]));
  assert.ok(ok(["pull", "onlyoffice/documentserver:9.1.0"]));
  assert.ok(ok(["rm", "-f", "sotos-docs"]));
  assert.ok(ok(run("sotos-docs", "-p", "8099:80", "--add-host=host.docker.internal:host-gateway", "-e", "JWT_ENABLED=true", "-e", "JWT_SECRET=abc123", "onlyoffice/documentserver:9.1.0")));
  assert.ok(ok(run("sotos-neko", "--shm-size=2g", "-p", "8098:8080", "-p", "52000-52020:52000-52020/udp", "-e", "NEKO_WEBRTC_NAT1TO1=192.168.2.80", "ghcr.io/m1k1o/neko/firefox:3.0.8")));
  assert.ok(ok(run("sotos-jellyfin", "--network", "sotos-red", "-v", path.join(DATA, "servicios", "jellyfin", "config") + ":/config", "-v", path.join(DATA, "biblioteca") + ":/media:ro", "jellyfin/jellyfin:10.10.7")));
  assert.ok(ok(["exec", "immich_postgres", "pg_dumpall", "--clean", "--if-exists", "-U", "postgres"]));
  assert.ok(ok(["exec", "-u", "neko", "-e", "DISPLAY=:99.0", "sotos-neko", "sh", "-c", NEKO_SCRIPT, "sh", "https://example.com/a?b=1"]));
});
test("política: lo peligroso o ajeno se rechaza", () => {
  no(run("sotos-docs", "--privileged", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "-v", "/var/run/docker.sock:/var/run/docker.sock", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "-v", "/:/host", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "-v", path.join(DATA, "..") + ":/x", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "--network", "host", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "--cap-add", "SYS_ADMIN", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "--pid=host", "onlyoffice/documentserver:9.1.0"));
  no(run("sotos-docs", "alpine:latest"));
  no(run("cualquiera", "jgraph/drawio:32.6.9"));
  no(["pull", "alpine"]); no(["rm", "-f", "portainer"]); no(["ps"]); no(["exec", "sotos-neko", "sh"]);
  no(["exec", "-u", "neko", "-e", "DISPLAY=:99.0", "sotos-neko", "sh", "-c", "rm -rf /", "sh", "https://x"]);
  no(["exec", "-u", "neko", "-e", "DISPLAY=:99.0", "sotos-neko", "sh", "-c", NEKO_SCRIPT, "sh", "https://x/$(id)"]);
  no(["exec", "immich_postgres", "psql", "-c", "drop database immich"]);
});
test("política: compose de Immich solo con archivos sin permisos peligrosos y dentro de los datos", () => {
  const dir = path.join(DATA, "servicios", "immich"); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "docker-compose.yml"), "services:\n  s:\n    volumes:\n      - ${UPLOAD_LOCATION}:/data\n      - /etc/localtime:/etc/localtime:ro\n");
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=./library\n");
  const args = ["compose", "-p", "sotos-immich", "up", "-d"];
  assert.ok(ok(args, { cwd: dir }));
  no(args, { cwd: os.tmpdir() });
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=/etc\n"); no(args, { cwd: dir });
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=./library\n");
  fs.writeFileSync(path.join(dir, "docker-compose.override.yml"), "services:\n  s:\n    privileged: true\n"); no(args, { cwd: dir });
  fs.writeFileSync(path.join(dir, "docker-compose.override.yml"), "services:\n  s:\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n"); no(args, { cwd: dir });
  fs.writeFileSync(path.join(dir, "docker-compose.override.yml"), "services:\n  s:\n    volumes:\n      - /home:/h\n"); no(args, { cwd: dir });
});
test("ayudante: token, política y salida en vivo", async () => {
  const port = 18900 + Math.floor(Math.random() * 90), token = "t".repeat(32), B = `http://127.0.0.1:${port}/docker`;
  const p = spawn(process.execPath, [new URL("../server/docker-ayudante.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")], { env: { ...process.env, SOTOS_DATA: DATA, SOTOS_DOCKER_HELPER_TOKEN: token, SOTOS_DOCKER_HELPER_PORT: String(port) }, stdio: "ignore" });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(B, { method: "POST" }); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const call = (args, tok = token) => fetch(B, { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify({ args }) });
    assert.equal((await call(["info", "--format", "{{.ServerVersion}}"], "malo")).status, 401, "sin el token correcto no hace nada");
    const r = await call(run("sotos-docs", "--privileged", "onlyoffice/documentserver:9.1.0")); assert.equal(r.status, 403); assert.match(await r.text(), /no permitida/);
    const ok2 = await call(["info", "--format", "{{.ServerVersion}}"]); assert.equal(ok2.status, 200, "lo permitido se ejecuta");
    const lines = (await ok2.text()).trim().split("\n").map(l => JSON.parse(l)); assert.ok(lines.some(l => l.code != null), "termina con el código de salida de docker");
  } finally { p.kill(); }
});

test("D-01: rutas canónicas: un enlace dentro de los datos que apunta afuera no sirve para montar", () => {
  const fuera = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-fuera-")), enlace = path.join(DATA, "servicios", "enlace-trampa");
  fs.mkdirSync(path.dirname(enlace), { recursive: true }); fs.symlinkSync(fuera, enlace, process.platform === "win32" ? "junction" : "dir");
  assert.equal(insideReal(path.join(enlace, "x"), DATA), false, "el enlace se resuelve a su destino real");
  no(run("sotos-jellyfin", "-v", enlace + ":/config", "jellyfin/jellyfin:10.10.7"));
  no(run("sotos-jellyfin", "-v", path.join(enlace, "sub") + ":/config", "jellyfin/jellyfin:10.10.7"));
  no(run("sotos-jellyfin", "-v", "relativa/carpeta:/config", "jellyfin/jellyfin:10.10.7"));
  no(run("sotos-jellyfin", "-v", path.join(DATA, "a", "..", "..") + ":/config", "jellyfin/jellyfin:10.10.7"));
  assert.ok(ok(run("sotos-jellyfin", "-v", path.join(DATA, "nueva", "carpeta") + ":/config", "jellyfin/jellyfin:10.10.7")), "una carpeta que aún no existe, dentro de los datos");
  const dir = path.join(DATA, "servicios", "immich"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "docker-compose.yml"), "services: {}\n");
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=../enlace-trampa\n"); no(["compose", "-p", "sotos-immich", "up", "-d"], { cwd: dir });
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=./library\n");
});

const OFICIAL = `name: immich
services:
  immich-server:
    container_name: immich_server
    image: ghcr.io/immich-app/immich-server:\${IMMICH_VERSION:-release}
    volumes:
      - \${UPLOAD_LOCATION}:/data
      - /etc/localtime:/etc/localtime:ro
    env_file: [.env]
    ports: ['2283:2283']
    depends_on: [redis, database]
    restart: always
  immich-machine-learning:
    container_name: immich_machine_learning
    image: ghcr.io/immich-app/immich-machine-learning:\${IMMICH_VERSION:-release}
    volumes: [model-cache:/cache]
    restart: always
  redis:
    container_name: immich_redis
    image: docker.io/valkey/valkey:9@sha256:${"4".repeat(64)}
    restart: always
  database:
    container_name: immich_postgres
    image: ghcr.io/immich-app/postgres:14-vectorchord0.4.3-pgvectors0.2.0@sha256:${"b".repeat(64)}
    volumes: ['\${DB_DATA_LOCATION}:/var/lib/postgresql/data']
    shm_size: 128mb
    restart: always
volumes:
  model-cache:
`;
test("D-02: Compose efectivo (anclas, variables, forma larga) contra la lista cerrada", { skip: !hasCompose && "sin docker compose en este equipo" }, async () => {
  const resolveCompose = await makeComposeResolver(), dir = path.join(DATA, "servicios", "immich"); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/compose/.test(f)) fs.rmSync(path.join(dir, f));
  const up = ["compose", "-p", "sotos-immich", "up", "-d"], chk = () => checkDockerArgs(up, { dataDir: DATA, cwd: dir, resolveCompose });
  fs.writeFileSync(path.join(dir, ".env"), "UPLOAD_LOCATION=./library\nDB_DATA_LOCATION=./postgres\nIMMICH_VERSION=v3.4.1\n");
  fs.writeFileSync(path.join(dir, "docker-compose.yml"), OFICIAL);
  assert.ok(chk(), "el compose oficial de Immich con datos dentro de SOTOS_DATA pasa");
  const trampa = (extra) => { fs.writeFileSync(path.join(dir, "docker-compose.override.yml"), extra); assert.throws(chk, /no permitida/, extra.slice(0, 80)); fs.rmSync(path.join(dir, "docker-compose.override.yml")); };
  trampa("x-m: &m\n  - /etc:/host-etc\nservices:\n  immich-server:\n    volumes: *m\n"); // ancla que monta /etc
  trampa("services:\n  immich-server:\n    volumes:\n      - type: bind\n        source: /\n        target: /raiz\n"); // forma larga
  trampa("services:\n  immich-server:\n    volumes:\n      - ${HOME_TRAMPA:-/root}:/x\n"); // variable que se expande fuera
  trampa("services:\n  immich-server:\n    image: alpine:latest\n"); // imagen ajena
  trampa("services:\n  otro:\n    image: ghcr.io/immich-app/immich-server:v3.4.1\n"); // servicio fuera de la lista
  trampa("services:\n  redis:\n    entrypoint: [sh, -c, 'cat /etc/shadow']\n"); // comando cambiado
  trampa("volumes:\n  model-cache:\n    driver_opts: {type: none, o: bind, device: /etc}\n"); // volumen con nombre que monta el equipo
  trampa("networks:\n  externa:\n    external: true\n    name: bridge\nservices:\n  redis:\n    networks: [externa]\n"); // red externa arbitraria
  // el filtro del texto sigue atrapando lo evidente aunque no haya modelo
  fs.writeFileSync(path.join(dir, "docker-compose.override.yml"), "services:\n  redis:\n    privileged: true\n"); no(up, { cwd: dir }); fs.rmSync(path.join(dir, "docker-compose.override.yml"));
});
test("D-02b: el validador del modelo rechaza claves peligrosas aunque el texto no las delate", () => {
  const base = () => ({ name: "x", services: { redis: { container_name: "immich_redis", image: "docker.io/valkey/valkey:9@sha256:" + "4".repeat(64), command: null, entrypoint: null } } });
  assert.ok(validateComposeModel(base(), { dataDir: DATA }));
  for (const [k, v] of [["privileged", true], ["cap_add", ["SYS_ADMIN"]], ["devices", ["/dev/sda"]], ["pid", "host"], ["network_mode", "host"], ["security_opt", ["seccomp:unconfined"]], ["build", "."], ["extends", { service: "a" }], ["user", "root"], ["volumes_from", ["otro"]]]) {
    const m = base(); m.services.redis[k] = v; assert.throws(() => validateComposeModel(m, { dataDir: DATA }), /no permitida/, k);
  }
  const m = base(); m.configs = { c: {} }; assert.throws(() => validateComposeModel(m, { dataDir: DATA }), /no permitida/, "configs");
  const p = base(); p.services.redis.ports = [{ target: 6379, published: "6379" }]; assert.throws(() => validateComposeModel(p, { dataDir: DATA }), /no permitida/, "puerto no previsto");
});
test("D-03: ayudante remoto por HTTP rechazado (sin enviar el token) y Docker directo cerrado en producción", async () => {
  const sub = (env) => new Promise((ok) => { const p = spawn(process.execPath, ["--input-type=module", "-e", `const d = await import(${JSON.stringify(new URL("../server/docker.mjs", import.meta.url).href)}); const r = await d.dockerRun(["info", "--format", "{{.ServerVersion}}"]); console.log(JSON.stringify({ mode: d.dockerMode(), ok: r.ok, err: r.err })); process.exit(0);`], { env: { ...process.env, SOTOS_DATA: fs.mkdtempSync(path.join(os.tmpdir(), "sotos-dm-")), SOTOS_DOCKER_HELPER: "", SOTOS_DOCKER_DIRECT: "", ...env } }); let o = ""; p.stdout.on("data", d => o += d); p.on("close", () => ok(JSON.parse(o.trim().split("\n").pop()))); });
  const { helperUrl } = await import("../server/docker.mjs");
  assert.ok(helperUrl("http://10.0.0.5:8793").error, "HTTP a otro equipo"); assert.ok(helperUrl("http://user:x@127.0.0.1:8793").error, "con credenciales en la URL");
  assert.ok(helperUrl("http://127.0.0.1:8793").url && helperUrl("https://docker.ejemplo.com").url);
  let r = await sub({ NODE_ENV: "production" }); assert.equal(r.mode, "cerrado"); assert.equal(r.ok, false); assert.match(r.err, /ayudante|SOTOS_DOCKER_DIRECT/);
  r = await sub({ NODE_ENV: "production", SOTOS_DOCKER_HELPER: "http://192.168.1.50:8793", SOTOS_DOCKER_HELPER_TOKEN: "t".repeat(32) }); assert.equal(r.mode, "mal-configurado"); assert.equal(r.ok, false); assert.match(r.err, /mismo equipo/);
  r = await sub({ NODE_ENV: "production", SOTOS_DOCKER_DIRECT: "1" }); assert.equal(r.mode, "directo", "el permiso explícito sí abre el modo directo");
});
