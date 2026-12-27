/* ============================================================
   Sotos — identidad moderna: inicio de sesión con OpenID Connect (Authentik, Authelia,
   Keycloak, Pocket ID, Zitadel…) y con passkeys (WebAuthn). Sin dependencias: las firmas
   se comprueban con node:crypto y las respuestas de WebAuthn se leen con un CBOR mínimo.
     GET  /api/auth/methods                 cómo se puede entrar (para la pantalla de acceso)
     GET  /api/auth/oidc/start              va al proveedor
     GET  /api/auth/oidc/callback           vuelve del proveedor y abre la sesión
     GET|PUT /api/auth/oidc/config          (administrador)   POST /api/auth/oidc/config/prueba
     POST /api/auth/passkey/register-options · /register      (con sesión)
     POST /api/auth/passkey/login-options · /login
     GET  /api/auth/passkeys · DELETE /api/auth/passkeys/:id
   © 2026 Sebastian Sotomontes
   ============================================================ */
import crypto from "node:crypto";
import { db, now, rid, getSetting, setSetting, secret } from "./db.mjs";
import { fail, json, readJson, cookies, clientIp, rateLimit, jwtSign, jwtVerify } from "./http.mjs";
import { seal, unseal, isSealed } from "./secretos.mjs";
import { publicUrl } from "./mail.mjs";
import { startSession, publicUser, requireUser, defaultQuota, AVATARS, verifyPassword } from "./auth.mjs";

db.exec(`CREATE TABLE IF NOT EXISTS user_identities (
  provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT, created INTEGER NOT NULL, last_used INTEGER, PRIMARY KEY (provider, subject));
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  jwk TEXT NOT NULL, alg INTEGER NOT NULL, counter INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL,
  transports TEXT, created INTEGER NOT NULL, last_used INTEGER);
CREATE INDEX IF NOT EXISTS idx_passkeys_user ON passkeys(user_id);`);

const isHttps = (req) => !!req.socket.encrypted || (process.env.TRUST_PROXY && req.headers["x-forwarded-proto"] === "https");
/** dirección con la que la persona ve Sotos (la pública configurada, o la de esta petición) */
export const baseUrl = (req) => publicUrl() || `${isHttps(req) ? "https" : "http"}://${req.headers.host}`;
const b64u = (b) => Buffer.from(b).toString("base64url");
const sha256 = (b) => crypto.createHash("sha256").update(b).digest();
const site = () => getSetting("siteName", "Sotos");

/* ======================== OpenID Connect ======================== */
const OIDC_PURPOSE = "sotos:oidc:secreto:v1";
const OIDC_DEFAULTS = { enabled: false, name: "SSO", issuer: "", clientId: "", clientSecret: null, scopes: "openid email profile", autoCreate: false, linkByEmail: true,
  groupsClaim: "groups", allowedGroup: "", adminGroup: "", hidePassword: false };
export const oidcConfig = () => ({ ...OIDC_DEFAULTS, ...(getSetting("oidc", {}) || {}) });
const oidcPublic = (c) => { const { clientSecret, ...rest } = c; return { ...rest, hasSecret: !!clientSecret }; };
const oidcReady = (c) => c.enabled && c.issuer && c.clientId;

const discoCache = new Map(), jwksCache = new Map();
async function getJson(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r) throw new Error(`No se pudo conectar con ${new URL(url).host}`);
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error(`${new URL(url).host} no respondió JSON (${r.status})`); }
  if (!r.ok) throw new Error(j.error_description || j.error || `${new URL(url).host} respondió ${r.status}`);
  return j;
}
export async function discover(issuer, force = false) {
  const iss = issuer.replace(/\/+$/, ""), hit = discoCache.get(iss);
  if (hit && !force && Date.now() - hit.at < 3600_000) return hit.d;
  const d = await getJson(iss + "/.well-known/openid-configuration");
  if (!d.authorization_endpoint || !d.token_endpoint || !d.jwks_uri) throw new Error("La configuración del proveedor está incompleta");
  if (d.issuer && d.issuer.replace(/\/+$/, "") !== iss) throw new Error(`El proveedor dice ser «${d.issuer}», no «${iss}»`);
  discoCache.set(iss, { d, at: Date.now() }); return d;
}
async function keyFor(jwksUri, kid, alg) {
  for (const force of [false, true]) {
    let hit = jwksCache.get(jwksUri);
    if (!hit || force || Date.now() - hit.at > 3600_000) { hit = { keys: (await getJson(jwksUri)).keys || [], at: Date.now() }; jwksCache.set(jwksUri, hit); }
    const k = hit.keys.find(k => (!kid || k.kid === kid) && (!k.use || k.use === "sig") && (!k.alg || k.alg === alg));
    if (k) return crypto.createPublicKey({ key: k, format: "jwk" });
  }
  throw new Error("El proveedor no publicó la clave con la que firmó");
}
/** comprueba la firma y los datos de un id_token (RS256/RS384/RS512, PS256, ES256/ES384, EdDSA) */
export async function verifyIdToken(token, { jwksUri, issuer, clientId, nonce }) {
  const [h, p, s] = String(token).split("."); if (!h || !p || !s) throw new Error("id_token no válido");
  const header = JSON.parse(Buffer.from(h, "base64url")), claims = JSON.parse(Buffer.from(p, "base64url"));
  const ALG = { RS256: ["sha256"], RS384: ["sha384"], RS512: ["sha512"], PS256: ["sha256", { padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }],
    ES256: ["sha256", { dsaEncoding: "ieee-p1363" }], ES384: ["sha384", { dsaEncoding: "ieee-p1363" }], EdDSA: [null] };
  const a = ALG[header.alg]; if (!a) throw new Error(`Algoritmo de firma no admitido: ${header.alg}`);
  const key = await keyFor(jwksUri, header.kid, header.alg);
  const ok = crypto.verify(a[0], Buffer.from(`${h}.${p}`), a[1] ? { key, ...a[1] } : key, Buffer.from(s, "base64url"));
  if (!ok) throw new Error("La firma del id_token no es válida");
  const t = Date.now() / 1000;
  if (String(claims.iss).replace(/\/+$/, "") !== issuer.replace(/\/+$/, "")) throw new Error("El id_token es de otro proveedor");
  const aud = [].concat(claims.aud); if (!aud.includes(clientId)) throw new Error("El id_token es para otra aplicación");
  if (aud.length > 1 && claims.azp && claims.azp !== clientId) throw new Error("El id_token es para otra aplicación");
  if (!claims.exp || claims.exp + 60 < t) throw new Error("El id_token caducó");
  if (claims.iat && claims.iat - 300 > t) throw new Error("El id_token viene del futuro (revisa la hora del servidor)");
  if (nonce && claims.nonce !== nonce) throw new Error("El id_token no corresponde a este inicio de sesión");
  if (!claims.sub) throw new Error("El id_token no trae «sub»");
  return claims;
}
const groupsOf = (claims, c) => { const v = claims[c.groupsClaim || "groups"]; return Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(/[,\s]+/).filter(Boolean) : []; };
const admins = () => db.prepare("SELECT COUNT(*) n FROM users WHERE role = 'admin' AND disabled = 0").get().n;

/** de los datos del proveedor a una cuenta de Sotos (la vincula o la crea según la configuración) */
export function accountFromClaims(claims, c) {
  const provider = c.issuer.replace(/\/+$/, ""), groups = groupsOf(claims, c);
  if (c.allowedGroup && !groups.includes(c.allowedGroup)) throw new Error(`Tu usuario no está en el grupo «${c.allowedGroup}», que es el que tiene acceso a ${site()}`);
  const email = String(claims.email || "").trim().toLowerCase();
  let link = db.prepare("SELECT user_id FROM user_identities WHERE provider = ? AND subject = ?").get(provider, String(claims.sub));
  let u = link && db.prepare("SELECT * FROM users WHERE id = ?").get(link.user_id);
  // solo si el proveedor CONFIRMA el correo: si no lo dice, alguien podría poner el correo de otra persona en su perfil
  if (!u && email && c.linkByEmail && (claims.email_verified === true || claims.email_verified === "true")) {
    u = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (u && db.prepare("SELECT 1 FROM user_identities WHERE provider = ? AND user_id = ?").get(provider, u.id)) u = null; // esa cuenta ya va unida a otro usuario del mismo proveedor
  }
  if (!u) {
    if (!c.autoCreate) throw new Error(email ? `No hay una cuenta de ${site()} con el correo ${email}. Pide al administrador que la cree o que permita crear cuentas al entrar.` : `No hay una cuenta de ${site()} para este usuario.`);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("El proveedor no envió un correo válido: no se puede crear la cuenta");
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) throw new Error(`Ya existe una cuenta con ${email}, pero el proveedor no confirmó ese correo`);
    const id = rid(12), name = String(claims.name || claims.preferred_username || email.split("@")[0]).slice(0, 60);
    db.prepare("INSERT INTO users(id,email,name,pass,quota,created,role,avatar) VALUES(?,?,?,?,?,?,?,?)").run(id, email, name, "!", defaultQuota(), now(), "user", "def:" + AVATARS[crypto.randomInt(AVATARS.length)]);
    u = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  }
  if (u.disabled) throw new Error("Esta cuenta está desactivada. Habla con el administrador.");
  db.prepare("INSERT INTO user_identities(provider,subject,user_id,email,created,last_used) VALUES(?,?,?,?,?,?) ON CONFLICT(provider,subject) DO UPDATE SET user_id = excluded.user_id, email = excluded.email, last_used = excluded.last_used")
    .run(provider, String(claims.sub), u.id, email || null, now(), now());
  if (c.adminGroup) { // el rol sigue al grupo del proveedor (sin dejar el servidor sin administrador)
    const want = groups.includes(c.adminGroup) ? "admin" : "user";
    if (want !== u.role && !(want === "user" && u.role === "admin" && admins() <= 1)) { db.prepare("UPDATE users SET role = ? WHERE id = ?").run(want, u.id); u.role = want; }
  }
  return u;
}

const OIDC_COOKIE = "sotos_oidc";
async function oidcStart(req, res) {
  const c = oidcConfig(); if (!oidcReady(c)) fail(404, "El inicio de sesión externo no está activado");
  rateLimit("oidc:" + clientIp(req), 30, 600_000);
  const d = await discover(c.issuer).catch(e => fail(502, e.message));
  const state = b64u(crypto.randomBytes(18)), nonce = b64u(crypto.randomBytes(18)), verifier = b64u(crypto.randomBytes(32));
  const redirect = baseUrl(req) + "/api/auth/oidc/callback";
  const u = new URL(d.authorization_endpoint);
  for (const [k, v] of Object.entries({ response_type: "code", client_id: c.clientId, redirect_uri: redirect, scope: c.scopes || "openid email profile", state, nonce,
    code_challenge: b64u(sha256(verifier)), code_challenge_method: "S256" })) u.searchParams.set(k, v);
  const ticket = jwtSign({ k: "oidc", state, nonce, verifier, redirect }, secret("auth_oidc"), 600);
  res.writeHead(302, { location: u.toString(), "cache-control": "no-store", "set-cookie": `${OIDC_COOKIE}=${ticket}; Path=/api/auth/oidc; HttpOnly; SameSite=Lax; Max-Age=600${isHttps(req) ? "; Secure" : ""}` });
  res.end();
}
async function oidcCallback(req, res) {
  const back = (err) => { res.writeHead(302, { location: "/" + (err ? "?acceso_error=" + encodeURIComponent(String(err).slice(0, 300)) : ""), "cache-control": "no-store", "set-cookie": `${OIDC_COOKIE}=; Path=/api/auth/oidc; HttpOnly; SameSite=Lax; Max-Age=0${isHttps(req) ? "; Secure" : ""}` }); res.end(); };
  try {
    const c = oidcConfig(); if (!oidcReady(c)) throw new Error("El inicio de sesión externo no está activado");
    rateLimit("oidc:" + clientIp(req), 30, 600_000);
    const q = new URL(req.url, "http://x").searchParams;
    if (q.get("error")) throw new Error(q.get("error_description") || "El proveedor no permitió el inicio de sesión (" + q.get("error") + ")");
    let t; try { t = jwtVerify(cookies(req)[OIDC_COOKIE], secret("auth_oidc")); } catch { throw new Error("El inicio de sesión caducó o se abrió en otro navegador. Inténtalo de nuevo."); }
    if (t.k !== "oidc" || !q.get("state") || q.get("state") !== t.state) throw new Error("El inicio de sesión no coincide. Inténtalo de nuevo.");
    const d = await discover(c.issuer);
    const sec = c.clientSecret && isSealed(c.clientSecret) ? unseal(OIDC_PURPOSE, c.clientSecret) : "";
    const body = new URLSearchParams({ grant_type: "authorization_code", code: q.get("code") || "", redirect_uri: t.redirect, code_verifier: t.verifier, client_id: c.clientId });
    const headers = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
    if (sec) headers.authorization = "Basic " + Buffer.from(encodeURIComponent(c.clientId) + ":" + encodeURIComponent(sec)).toString("base64");
    const tok = await getJson(d.token_endpoint, { method: "POST", headers, body });
    if (!tok.id_token) throw new Error("El proveedor no devolvió id_token (¿falta el permiso «openid»?)");
    let claims = await verifyIdToken(tok.id_token, { jwksUri: d.jwks_uri, issuer: c.issuer, clientId: c.clientId, nonce: t.nonce });
    if (d.userinfo_endpoint && tok.access_token && (!claims.email || !(c.groupsClaim in claims))) { // algunos proveedores solo dan correo y grupos en userinfo
      const info = await getJson(d.userinfo_endpoint, { headers: { authorization: "Bearer " + tok.access_token } }).catch(() => null);
      if (info && info.sub === claims.sub) claims = { ...info, ...claims, email: claims.email || info.email, email_verified: claims.email_verified ?? info.email_verified, [c.groupsClaim]: claims[c.groupsClaim] ?? info[c.groupsClaim] };
    }
    const u = accountFromClaims(claims, c);
    startSession(req, res, u.id);
    res.writeHead(302, { location: "/", "cache-control": "no-store" }); // la cookie de sesión ya va puesta
    res.end();
  } catch (e) { back(e.message); }
}

/* ======================== Passkeys (WebAuthn) ======================== */
/** CBOR mínimo (lo que usan WebAuthn y COSE: enteros, bytes, texto, listas, mapas, simples) */
export function cbor(buf) {
  let p = 0;
  const len = (ai) => { if (ai < 24) return ai; if (ai === 24) return buf[p++]; if (ai === 25) { const v = buf.readUInt16BE(p); p += 2; return v; } if (ai === 26) { const v = buf.readUInt32BE(p); p += 4; return v; }
    if (ai === 27) { const v = Number(buf.readBigUInt64BE(p)); p += 8; return v; } throw new Error("CBOR no admitido"); };
  const item = () => {
    if (p >= buf.length) throw new Error("CBOR incompleto");
    const b = buf[p++], mt = b >> 5, ai = b & 31;
    if (mt === 0) return len(ai);
    if (mt === 1) return -1 - len(ai);
    if (mt === 2) { const n = len(ai), v = buf.subarray(p, p + n); p += n; if (v.length !== n) throw new Error("CBOR incompleto"); return Buffer.from(v); }
    if (mt === 3) { const n = len(ai), v = buf.toString("utf8", p, p + n); p += n; return v; }
    if (mt === 4) { const n = len(ai), a = []; for (let i = 0; i < n; i++) a.push(item()); return a; }
    if (mt === 5) { const n = len(ai), m = new Map(); for (let i = 0; i < n; i++) { const k = item(); m.set(k, item()); } return m; }
    if (mt === 6) { len(ai); return item(); }
    if (mt === 7) return ai === 20 ? false : ai === 21 ? true : ai === 22 ? null : undefined;
    throw new Error("CBOR no admitido");
  };
  const v = item(); return { value: v, end: p };
}
/** clave COSE -> JWK (ES256 / RS256 / EdDSA) */
export function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && m.get(-1) === 1) return { alg: alg ?? -7, jwk: { kty: "EC", crv: "P-256", x: b64u(m.get(-2)), y: b64u(m.get(-3)) } };
  if (kty === 3) return { alg: alg ?? -257, jwk: { kty: "RSA", n: b64u(m.get(-1)), e: b64u(m.get(-2)) } };
  if (kty === 1 && m.get(-1) === 6) return { alg: alg ?? -8, jwk: { kty: "OKP", crv: "Ed25519", x: b64u(m.get(-2)) } };
  throw new Error("Tipo de passkey no admitido");
}
export function parseAuthData(ad) {
  if (ad.length < 37) throw new Error("Datos del autenticador incompletos");
  const out = { rpIdHash: ad.subarray(0, 32), flags: ad[32], counter: ad.readUInt32BE(33) };
  if (out.flags & 0x40) { // trae la credencial nueva
    const idLen = ad.readUInt16BE(53); out.credId = ad.subarray(55, 55 + idLen);
    out.cose = cbor(ad.subarray(55 + idLen)).value;
  }
  return out;
}
const rpIdOf = (req) => new URL(baseUrl(req)).hostname;
const originsOf = (req) => new Set([new URL(baseUrl(req)).origin, `${isHttps(req) ? "https" : "http"}://${req.headers.host}`]);
function checkClient(req, clientDataB64, type, challenge) {
  let cd; try { cd = JSON.parse(Buffer.from(clientDataB64, "base64url").toString("utf8")); } catch { fail(400, "Respuesta del navegador no válida"); }
  if (cd.type !== type) fail(400, "Respuesta del navegador no válida");
  if (cd.challenge !== challenge) fail(400, "La passkey respondió a otro pedido. Inténtalo de nuevo.");
  if (!originsOf(req).has(cd.origin)) fail(400, `La passkey se usó desde otra dirección (${cd.origin})`);
  return cd;
}
const PK_TTL = 300;
/* cada reto sirve una sola vez: una respuesta capturada no se puede reenviar (muchas passkeys no llevan contador) */
const usedChallenges = new Map();
function spendChallenge(c) {
  const t = Date.now(); for (const [k, exp] of usedChallenges) if (exp < t) usedChallenges.delete(k);
  if (usedChallenges.has(c)) fail(400, "Ese pedido ya se usó. Vuelve a intentarlo.");
  usedChallenges.set(c, t + (PK_TTL + 60) * 1000);
}
const verifySig = (alg, jwk, data, sig) => {
  const key = crypto.createPublicKey({ key: jwk, format: "jwk" });
  if (alg === -7) return crypto.verify("sha256", data, { key, dsaEncoding: "der" }, sig);
  if (alg === -257) return crypto.verify("sha256", data, key, sig);
  if (alg === -8) return crypto.verify(null, data, key, sig);
  return false;
};

async function passkeys(req, res, rest) {
  const [, action] = rest;
  if (action === "register-options" && req.method === "POST") {
    const u = requireUser(req); const { password } = await readJson(req, 4096); rateLimit("pk:" + u.id, 20, 900_000);
    if (u.pass !== "!" && !(await verifyPassword(u.id, password))) fail(403, "Contraseña incorrecta");
    const challenge = b64u(crypto.randomBytes(32));
    const exclude = db.prepare("SELECT id, transports FROM passkeys WHERE user_id = ?").all(u.id).map(r => ({ type: "public-key", id: r.id, transports: JSON.parse(r.transports || "[]") }));
    return json(res, 200, { ticket: jwtSign({ k: "pkreg", u: u.id, c: challenge }, secret("auth_pk"), PK_TTL), options: {
      challenge, rp: { name: site(), id: rpIdOf(req) }, user: { id: b64u(Buffer.from(u.id)), name: u.email, displayName: u.name },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -8 }, { type: "public-key", alg: -257 }], timeout: PK_TTL * 1000, attestation: "none",
      authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" }, excludeCredentials: exclude } });
  }
  if (action === "register" && req.method === "POST") {
    const u = requireUser(req); const { ticket, credential, name } = await readJson(req, 64 * 1024); rateLimit("pk:" + u.id, 20, 900_000);
    let t; try { t = jwtVerify(ticket, secret("auth_pk")); } catch { fail(400, "Se acabó el tiempo. Vuelve a empezar."); }
    if (t.k !== "pkreg" || t.u !== u.id) fail(400, "Pedido no válido");
    const r = credential?.response || {};
    checkClient(req, r.clientDataJSON, "webauthn.create", t.c); spendChallenge(t.c);
    let att; try { att = cbor(Buffer.from(String(r.attestationObject || ""), "base64url")).value; } catch { fail(400, "Respuesta de la passkey no válida"); }
    const ad = parseAuthData(att.get("authData"));
    if (!ad.rpIdHash.equals(sha256(rpIdOf(req)))) fail(400, "La passkey es para otro sitio");
    if (!(ad.flags & 0x01)) fail(400, "La passkey no confirmó que estabas presente");
    if (!ad.credId || !ad.cose) fail(400, "La passkey no envió su clave");
    const id = b64u(ad.credId);
    if (credential.id && credential.id !== id) fail(400, "Respuesta de la passkey no válida");
    if (db.prepare("SELECT 1 FROM passkeys WHERE id = ?").get(id)) fail(409, "Esa passkey ya está registrada");
    const { alg, jwk } = coseToJwk(ad.cose);
    try { crypto.createPublicKey({ key: jwk, format: "jwk" }); } catch { fail(400, "La clave de la passkey no es válida"); }
    const nm = String(name || "").trim().slice(0, 60) || "Passkey";
    db.prepare("INSERT INTO passkeys(id,user_id,jwk,alg,counter,name,transports,created) VALUES(?,?,?,?,?,?,?,?)").run(id, u.id, JSON.stringify(jwk), alg, ad.counter, nm,
      JSON.stringify(Array.isArray(credential.transports) ? credential.transports.slice(0, 6).map(String) : []), now());
    return json(res, 201, { id, name: nm });
  }
  if (action === "login-options" && req.method === "POST") {
    rateLimit("pklogin:" + clientIp(req), 60, 900_000);
    const challenge = b64u(crypto.randomBytes(32));
    return json(res, 200, { ticket: jwtSign({ k: "pklogin", c: challenge }, secret("auth_pk"), PK_TTL), options: { challenge, rpId: rpIdOf(req), timeout: PK_TTL * 1000, userVerification: "required", allowCredentials: [] } });
  }
  if (action === "login" && req.method === "POST") {
    const { ticket, credential } = await readJson(req, 64 * 1024); rateLimit("pklogin:" + clientIp(req), 60, 900_000);
    let t; try { t = jwtVerify(ticket, secret("auth_pk")); } catch { fail(400, "Se acabó el tiempo. Vuelve a intentarlo."); }
    if (t.k !== "pklogin") fail(400, "Pedido no válido");
    const pk = db.prepare("SELECT * FROM passkeys WHERE id = ?").get(String(credential?.id || ""));
    if (!pk) fail(401, "Esa passkey no está registrada en este servidor");
    const r = credential.response || {};
    checkClient(req, r.clientDataJSON, "webauthn.get", t.c); spendChallenge(t.c);
    const authData = Buffer.from(String(r.authenticatorData || ""), "base64url"), ad = parseAuthData(authData);
    if (!ad.rpIdHash.equals(sha256(rpIdOf(req)))) fail(401, "La passkey es para otro sitio");
    if (!(ad.flags & 0x01)) fail(401, "La passkey no confirmó que estabas presente");
    // la passkey reemplaza contraseña y código de 2 pasos: tiene que haber pedido huella, cara o PIN
    if (!(ad.flags & 0x04)) fail(401, "La passkey no pidió tu huella, cara o PIN. Configúrale un PIN e inténtalo de nuevo.");
    if (r.userHandle && Buffer.from(r.userHandle, "base64url").toString() !== pk.user_id) fail(401, "La passkey no corresponde a la cuenta");
    const data = Buffer.concat([authData, sha256(Buffer.from(r.clientDataJSON, "base64url"))]);
    if (!verifySig(pk.alg, JSON.parse(pk.jwk), data, Buffer.from(String(r.signature || ""), "base64url"))) fail(401, "La firma de la passkey no es válida");
    if (pk.counter > 0 && ad.counter <= pk.counter) fail(401, "Esa passkey parece copiada (su contador retrocedió). Bórrala y crea otra.");
    const u = db.prepare("SELECT * FROM users WHERE id = ?").get(pk.user_id);
    if (!u) fail(401, "La cuenta ya no existe"); if (u.disabled) fail(403, "Esta cuenta está desactivada. Habla con el administrador.");
    db.prepare("UPDATE passkeys SET counter = ?, last_used = ? WHERE id = ?").run(ad.counter, now(), pk.id);
    startSession(req, res, u.id);
    return json(res, 200, { user: publicUser(u) });
  }
  fail(404, "No encontrado");
}

/* ======================== rutas ======================== */
export async function handleIdentity(req, res, rest) {
  const [sub, a, b] = rest;
  if (sub === "methods" && req.method === "GET") {
    const c = oidcConfig();
    return json(res, 200, { oidc: oidcReady(c) ? { name: c.name || "SSO" } : null, passkeys: true, password: !(oidcReady(c) && c.hidePassword) });
  }
  if (sub === "oidc") {
    if (a === "start" && req.method === "GET") return oidcStart(req, res);
    if (a === "callback" && req.method === "GET") return oidcCallback(req, res);
    if (a === "config") {
      const u = requireUser(req); if (u.role !== "admin") fail(403, "Solo el administrador configura el inicio de sesión");
      if (!b && req.method === "GET") return json(res, 200, { ...oidcPublic(oidcConfig()), redirectUri: baseUrl(req) + "/api/auth/oidc/callback" });
      if (!b && req.method === "PUT") {
        const x = await readJson(req, 16384), c = oidcConfig();
        for (const k of ["name", "issuer", "clientId", "scopes", "groupsClaim", "allowedGroup", "adminGroup"]) if (k in x) c[k] = String(x[k] || "").trim().slice(0, 300);
        for (const k of ["enabled", "autoCreate", "linkByEmail", "hidePassword"]) if (k in x) c[k] = !!x[k];
        if (c.issuer) { try { const p = new URL(c.issuer); if (!/^https?:$/.test(p.protocol)) throw 0; c.issuer = c.issuer.replace(/\/+$/, ""); } catch { fail(400, "La dirección del proveedor no es válida"); } }
        if (x.clientSecret === null) c.clientSecret = null; else if (typeof x.clientSecret === "string" && x.clientSecret.trim()) c.clientSecret = seal(OIDC_PURPOSE, x.clientSecret.trim());
        if (!/\bopenid\b/.test(c.scopes)) c.scopes = ("openid " + c.scopes).trim();
        if (c.enabled && (!c.issuer || !c.clientId)) fail(400, "Faltan la dirección del proveedor y el ID de cliente");
        if (c.enabled) await discover(c.issuer, true).catch(e => fail(400, "No se pudo leer el proveedor: " + e.message));
        if (c.hidePassword && !c.enabled) c.hidePassword = false;
        setSetting("oidc", c); return json(res, 200, oidcPublic(c));
      }
      if (b === "prueba" && req.method === "POST") {
        const x = await readJson(req, 4096).catch(() => ({})); const iss = String(x.issuer || oidcConfig().issuer || "").trim(); if (!iss) fail(400, "Escribe la dirección del proveedor");
        const d = await discover(iss, true).catch(e => fail(400, e.message));
        return json(res, 200, { ok: true, issuer: d.issuer, pkce: (d.code_challenge_methods_supported || []).includes("S256"), scopes: d.scopes_supported || [], claims: d.claims_supported || [] });
      }
    }
    fail(404, "No encontrado");
  }
  if (sub === "passkey") return passkeys(req, res, rest);
  if (sub === "passkeys") {
    const u = requireUser(req);
    if (!a && req.method === "GET") return json(res, 200, { items: db.prepare("SELECT id, name, created, last_used FROM passkeys WHERE user_id = ? ORDER BY created").all(u.id), hasPassword: u.pass !== "!",
      identities: db.prepare("SELECT provider, email, last_used FROM user_identities WHERE user_id = ?").all(u.id) });
    if (a && req.method === "DELETE") { const r = db.prepare("DELETE FROM passkeys WHERE id = ? AND user_id = ?").run(String(a), u.id); if (!r.changes) fail(404, "Esa passkey ya no existe"); return json(res, 200, { ok: true }); }
    if (a && req.method === "PUT") { const { name } = await readJson(req, 1024); const nm = String(name || "").trim().slice(0, 60); if (!nm) fail(400, "Escribe un nombre"); db.prepare("UPDATE passkeys SET name = ? WHERE id = ? AND user_id = ?").run(nm, String(a), u.id); return json(res, 200, { ok: true }); }
  }
  fail(404, "No encontrado");
}
