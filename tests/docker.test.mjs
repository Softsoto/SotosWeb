// Sotos — política de Docker y ayudante: lo único que Sotos puede pedirle a Docker
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process";
import { checkDockerArgs, NEKO_SCRIPT } from "../server/docker-politica.mjs";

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
