// Sotos — actualizador con git en dos fases (U-01): firma, etiqueta, compilado y arranque fallidos, éxito y vuelta atrás
// Monta un proyecto falso con su «origin» local; nunca toca este repositorio. © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto"; import { execFileSync } from "node:child_process";
process.env.SOTOS_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-upd-data-"));
const { updateGitAt, rollbackGitAt } = await import("../server/updates.mjs");

const T = fs.mkdtempSync(path.join(os.tmpdir(), "sotos-upd-")), ORIGIN = path.join(T, "origin.git"), DEV = path.join(T, "dev"), LOCAL = path.join(T, "local"), WORK = path.join(T, "work");
const env = { ...process.env, GIT_AUTHOR_NAME: "ci", GIT_AUTHOR_EMAIL: "ci@ci.test", GIT_COMMITTER_NAME: "ci", GIT_COMMITTER_EMAIL: "ci@ci.test" };
const git = (cwd, ...a) => execFileSync("git", a, { cwd, env, encoding: "utf8" }).trim();
const w = (root, f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
const BUILD_OK = `const fs = require("fs"); fs.mkdirSync("dist", { recursive: true }); fs.writeFileSync("dist/index.html", fs.readFileSync("../VERSION", "utf8").trim());`;
const SERVER_OK = `if (process.env.SOTOS_SMOKE === "1") process.exit(process.env.SOTOS_DATA && !process.env.SOTOS_DATA.includes("sotos-smoke-") ? 3 : 0);`; // la prueba de arranque usa datos temporales
const version = (v, { build = BUILD_OK, server = SERVER_OK } = {}) => {
  w(DEV, "VERSION", v + "\n"); w(DEV, "server/index.mjs", server); w(DEV, "web/build.js", build);
  git(DEV, "add", "-A"); git(DEV, "commit", "-qm", "v" + v); git(DEV, "tag", "v" + v); return git(DEV, "rev-parse", "HEAD");
};
const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519"), otra = crypto.generateKeyPairSync("ed25519").privateKey;
const signed = (lines, key = privateKey) => { const sums = lines.join("\n") + "\n"; return { sums, sig: crypto.sign(null, Buffer.from(sums), key).toString("base64") }; };
const upd = (v, s) => updateGitAt({ latest: v, sums: "sums", sig: "sig" }, () => {}, { root: LOCAL, work: WORK, pub: publicKey, text: async (u) => s[u] });
const head = () => git(LOCAL, "rev-parse", "HEAD"), dist = () => fs.readFileSync(path.join(LOCAL, "web", "dist", "index.html"), "utf8");

let c1, c2, c3, c4, c5;
test("preparación del proyecto falso", () => {
  git(T, "init", "-q", "--bare", ORIGIN); fs.mkdirSync(DEV); git(DEV, "init", "-q", "-b", "main");
  w(DEV, ".gitignore", "web/dist/\nweb/node_modules/\n"); w(DEV, "web/package.json", JSON.stringify({ name: "w", version: "1.0.0", private: true, scripts: { build: "node build.js" } }));
  w(DEV, "web/package-lock.json", JSON.stringify({ name: "w", version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: "w", version: "1.0.0" } } }));
  c1 = version("1.0.0");
  c2 = version("1.1.0");
  c3 = version("1.2.0", { build: "process.exit(1)" });        // el compilado falla
  c4 = version("1.3.0", { server: "process.exit(1)" });       // compila pero no arranca
  c5 = version("1.4.0", { server: `import fs from "node:fs"; if (process.env.SOTOS_SMOKE === "1") process.exit(fs.existsSync(new URL("../romper.flag", import.meta.url)) ? 1 : 0);` }); // falla solo ya activada
  git(DEV, "remote", "add", "origin", ORIGIN); git(DEV, "push", "-q", "origin", "main", "--tags");
  git(T, "clone", "-q", ORIGIN, LOCAL); git(LOCAL, "reset", "-q", "--hard", c1); // la instalación está en 1.0.0
  w(LOCAL, "web/dist/index.html", "1.0.0"); git(LOCAL, "tag", "-d", "v1.1.0", "v1.2.0", "v1.3.0", "v1.4.0");
  assert.equal(head(), c1);
});
test("firma de otra clave: no se toca nada", async () => {
  await assert.rejects(upd("1.1.0", signed([`${c2}  git:v1.1.0`], otra)), /no es de Sotos/); assert.equal(head(), c1); assert.equal(dist(), "1.0.0");
});
test("la etiqueta no es el commit firmado: no se toca nada", async () => {
  await assert.rejects(upd("1.1.0", signed([`${c3}  git:v1.1.0`])), /etiqueta/); assert.equal(head(), c1);
});
test("con cambios propios sin guardar ni se empieza", async () => {
  w(LOCAL, "VERSION", "editado\n");
  await assert.rejects(upd("1.1.0", signed([`${c2}  git:v1.1.0`])), /cambios propios/); assert.equal(fs.readFileSync(path.join(LOCAL, "VERSION"), "utf8"), "editado\n", "no pisó el cambio");
  git(LOCAL, "checkout", "--", "VERSION");
});
test("el compilado falla en el worktree: la versión activa sigue intacta", async () => {
  await assert.rejects(upd("1.2.0", signed([`${c3}  git:v1.2.0`])), /comprobaciones/); assert.equal(head(), c1); assert.equal(dist(), "1.0.0");
});
test("la versión nueva no arranca: la versión activa sigue intacta", async () => {
  await assert.rejects(upd("1.3.0", signed([`${c4}  git:v1.3.0`])), /comprobaciones/); assert.equal(head(), c1); assert.equal(dist(), "1.0.0");
});
test("actualización correcta: commit firmado exacto y escritorio nuevo", async () => {
  assert.equal(await upd("1.1.0", signed([`${c2}  git:v1.1.0`])), c2);
  assert.equal(head(), c2); assert.equal(dist(), "1.1.0"); assert.equal(git(LOCAL, "worktree", "list").split("\n").length, 1, "el worktree temporal se limpió");
});
test("falla al activar: vuelve sola al commit y escritorio anteriores", async () => {
  w(LOCAL, "romper.flag", "x"); // solo existe en la instalación, no en el worktree: pasa la preparación y falla ya activada
  await assert.rejects(upd("1.4.0", signed([`${c5}  git:v1.4.0`])), /se volvió a la anterior/);
  assert.equal(head(), c2); assert.equal(dist(), "1.1.0"); fs.rmSync(path.join(LOCAL, "romper.flag"));
});
test("vuelta atrás después de activar: commit y escritorio anteriores, sin perder datos", async () => {
  w(LOCAL, "server/data/mi-archivo.txt", "datos"); // ignorado por git en el proyecto real; aquí sin seguimiento
  const m = await rollbackGitAt({ root: LOCAL, work: WORK }); assert.equal(m.prev, c1);
  assert.equal(head(), c1); assert.equal(dist(), "1.0.0"); assert.equal(fs.readFileSync(path.join(LOCAL, "server/data/mi-archivo.txt"), "utf8"), "datos");
  await assert.rejects(rollbackGitAt({ root: LOCAL, work: WORK }), /No hay una actualización/, "una sola vez por actualización");
});
