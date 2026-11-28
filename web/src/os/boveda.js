/* ============================================================
   Sotos — Bóveda de extremo a extremo (v2): todo el cifrado ocurre aquí, en el navegador
   · clave = scrypt(NFC(contraseña), salt, N=2^15, r=8, p=1) con el scrypt de SOTO (verificado con RFC 7914)
   · de ella salen, por HMAC-SHA256 (de un solo sentido):
       verificador  → el servidor lo guarda con hash y solo sirve para autorizar la sesión
       cifrado      → AES-256-GCM para contenido y nombres
       carpetas     → huellas de las rutas con contraseña (el servidor las hace cumplir sin saber cuáles son)
   · nombres: base64(iv ‖ cifrado+etiqueta) de un JSON { n: ruta }
   · contenido (SOTV v1): cabecera 16 B «SOTV»·1·000·prefijo(8) y bloques de 1 MiB + 16 B;
     nonce = prefijo ‖ índice (u32 BE), AAD = cabecera ‖ índice ‖ final
   Necesita WebCrypto: HTTPS o el propio equipo (localhost).
   © 2026 Sebastian Sotomontes
   ============================================================ */
const te = new TextEncoder(), td = new TextDecoder();
const CH = 1 << 20, TAG = 16, HEAD = 16;
export const secure = () => !!(globalThis.isSecureContext && globalThis.crypto && crypto.subtle);
let sotoP = null;
const loadSoto = () => sotoP ||= new Promise((ok, bad) => {
  if (window.SotoCrypto) return ok(window.SotoCrypto);
  const s = document.createElement("script"); s.src = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/") + "apps/comun/soto.js";
  s.onload = () => window.SotoCrypto ? ok(window.SotoCrypto) : bad(new Error("No se pudo cargar el cifrado")); s.onerror = () => { sotoP = null; bad(new Error("No se pudo cargar el cifrado")); }; document.head.appendChild(s);
});
export const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = (u8) => [...u8].map(b => b.toString(16).padStart(2, "0")).join("");
const hmacRaw = async (keyBytes, msg) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), te.encode(msg)));
export const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

/** deriva las tres llaves de la bóveda (tarda 1-2 s: scrypt es lento a propósito) */
export async function deriveKeys(password, saltB64, onProgress) {
  if (!secure()) throw new Error("La bóveda cifra en tu navegador y para eso necesita HTTPS (o abrir Sotos en este mismo equipo).");
  const S = await loadSoto();
  const K = await S.scrypt(te.encode(String(password).normalize("NFC")), unb64(saltB64), 32768, 8, 1, 32, onProgress);
  const [ver, encRaw, lockRaw] = await Promise.all([hmacRaw(K, "sotos-boveda/v2/verificador"), hmacRaw(K, "sotos-boveda/v2/cifrado"), hmacRaw(K, "sotos-boveda/v2/carpetas")]);
  return { verifier: hex(ver), aes: await crypto.subtle.importKey("raw", encRaw, "AES-GCM", false, ["encrypt", "decrypt"]), lockKey: await crypto.subtle.importKey("raw", lockRaw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]) };
}
export async function encMeta(keys, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, keys.aes, te.encode(JSON.stringify(obj)))); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out); }
export async function decMeta(keys, s) { const u = unb64(s); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, keys.aes, u.subarray(12)))); }
export const lidOf = async (keys, path) => hex(new Uint8Array(await crypto.subtle.sign("HMAC", keys.lockKey, te.encode("carpeta:" + path))));
const ancestors = (p) => { const s = String(p).split("/"); const out = []; for (let i = 1; i < s.length; i++) out.push(s.slice(0, i).join("/")); return out; };
export const lidsFor = (keys, path) => Promise.all(ancestors(path).map(a => lidOf(keys, a)));

const nonce = (h, i) => { const n = new Uint8Array(12); n.set(h.subarray(8, 16)); new DataView(n.buffer).setUint32(8, i); return n; };
const aad = (h, i, fin) => { const a = new Uint8Array(HEAD + 5); a.set(h); new DataView(a.buffer).setUint32(HEAD, i); a[HEAD + 4] = fin ? 1 : 0; return a; };
/** cifra un archivo por bloques (no carga el archivo entero en memoria de una vez) */
export async function encFile(keys, blob, onProgress) {
  const h = new Uint8Array(HEAD); h.set(te.encode("SOTV")); h[4] = 1; h.set(crypto.getRandomValues(new Uint8Array(8)), 8);
  const parts = [h], n = Math.max(1, Math.ceil(blob.size / CH));
  for (let i = 0; i < n; i++) {
    const chunk = new Uint8Array(await blob.slice(i * CH, (i + 1) * CH).arrayBuffer());
    parts.push(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(h, i), additionalData: aad(h, i, i === n - 1) }, keys.aes, chunk)));
    onProgress && onProgress((i + 1) / n);
  }
  return new Blob(parts, { type: "application/octet-stream" });
}
/** descifra (falla si la clave no es la correcta o si alguien cambió un solo byte) */
export async function decFile(keys, blob, type = "application/octet-stream", onProgress) {
  const h = new Uint8Array(await blob.slice(0, HEAD).arrayBuffer());
  if (td.decode(h.subarray(0, 4)) !== "SOTV" || h[4] !== 1) throw new Error("No es un archivo de la bóveda");
  const total = blob.size - HEAD, n = Math.max(1, Math.ceil(total / (CH + TAG))), parts = [];
  for (let i = 0; i < n; i++) {
    const s = HEAD + i * (CH + TAG), c = new Uint8Array(await blob.slice(s, Math.min(blob.size, s + CH + TAG)).arrayBuffer());
    try { parts.push(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(h, i), additionalData: aad(h, i, i === n - 1) }, keys.aes, c))); }
    catch { throw new Error("El archivo está dañado o fue modificado"); }
    onProgress && onProgress((i + 1) / n);
  }
  return new Blob(parts, { type });
}

/* ---------- la API de siempre, pero cifrando aquí: así la interfaz de la bóveda casi no cambia ---------- */
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav", pdf: "application/pdf", txt: "text/plain" };
export const mimeOf = (name) => MIME[(String(name).split(".").pop() || "").toLowerCase()] || "application/octet-stream";
export function vaultClient(keys, getToken) {
  const raw = (m, p, body, opts = {}) => fetch("/api/vault/e2e/" + p, { method: m, headers: { "x-sotos": "1", "x-vault": getToken() || "", ...(body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}) }, body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined, ...opts })
    .then(async r => { if (r.status === 423) throw Object.assign(new Error("La bóveda se cerró"), { locked: true }); if (opts.blob) { if (!r.ok) throw new Error("Error " + r.status); return r.blob(); } const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Error " + r.status); return j; });
  let last = { items: [] }; const urls = new Map();
  const list = async () => {
    const r = await raw("GET", "files");
    const items = (await Promise.all(r.items.map(async x => { try { const m = await decMeta(keys, x.meta); const dir = m.n.endsWith("/"); return { id: x.id, name: dir ? m.n.slice(0, -1) : m.n, size: x.size, created: x.created, ...(dir ? { dir: true } : {}) }; } catch { return null; } }))).filter(Boolean);
    const folders = new Set(); for (const it of items) { ancestors(it.name).forEach(f => folders.add(f)); if (it.dir) folders.add(it.name); }
    const byLid = new Map(await Promise.all([...folders].map(async f => [await lidOf(keys, f), f])));
    last = { items, locks: r.locks.map(l => byLid.has(l.lid) ? { path: byLid.get(l.lid), open: l.open, lid: l.lid } : null).filter(Boolean) };
    return last;
  };
  const meta = async (path, dir) => ({ meta: await encMeta(keys, { n: path + (dir ? "/" : "") }), lids: await lidsFor(keys, path) });
  const under = (p) => last.items.filter(it => it.name === p || it.name.startsWith(p + "/"));
  const folderPathsUnder = (p) => { const s = new Set([p]); for (const it of under(p)) { ancestors(it.name).filter(f => f === p || f.startsWith(p + "/")).forEach(f => s.add(f)); if (it.dir) s.add(it.name); } return [...s]; };
  const putMarker = async (p) => { const m = await meta(p, true); return raw("PUT", `files?meta=${encodeURIComponent(m.meta)}&lids=${encodeURIComponent(JSON.stringify(m.lids))}&size=0`, new Blob([])); };
  const ensureMarker = async (p) => { await list(); if (!last.items.some(it => it.dir && it.name === p)) await putMarker(p); };
  const api = {
    list, ensureMarker,
    async call(m, p, b = {}) {
      if (m === "GET" && p === "files") return list();
      if (m === "PATCH" && p.startsWith("files/")) { const it = last.items.find(x => x.id === p.slice(6)); return raw("PATCH", p, await meta(b.name, !!it?.dir)); }
      if (m === "DELETE" && p.startsWith("files/")) { urls.delete(p.slice(6)); return raw("DELETE", p); }
      if (p === "folders/new") { if (under(b.path).length) throw new Error("Ya existe una carpeta con ese nombre"); return putMarker(b.path); }
      if (p === "folders/delete") { const lids = await Promise.all(folderPathsUnder(b.path).map(f => lidOf(keys, f))); for (const it of under(b.path)) await raw("DELETE", "files/" + it.id); for (const lid of lids) await raw("POST", "locks/forget", { lid }).catch(() => {}); return { ok: true }; }
      if (p === "folders/rename") {
        if (b.to !== b.path && last.items.some(it => it.name === b.to || it.name.startsWith(b.to + "/"))) throw new Error("Ya existe una carpeta con ese nombre");
        const fps = folderPathsUnder(b.path);
        for (const it of under(b.path)) await raw("PATCH", "files/" + it.id, await meta(b.to + it.name.slice(b.path.length), !!it.dir));
        for (const f of fps) await raw("POST", "locks/rekey", { lid: await lidOf(keys, f), to: await lidOf(keys, b.to + f.slice(b.path.length)) }).catch(() => {});
        return { ok: true };
      }
      if (p === "folders/lock") { await ensureMarker(b.path); return raw("POST", "locks/lock", { lid: await lidOf(keys, b.path), password: b.password }); } // con la marca, la carpeta sigue viéndose aunque esté cerrada
      const op = { "folders/relock": "relock", "folders/unlock": "unlock", "folders/unlockremove": "unlockremove" }[p];
      if (op) return raw("POST", "locks/" + op, { lid: await lidOf(keys, b.path), password: b.password });
      throw new Error("Operación no disponible");
    },
    /** cifra y sube; onProgress(0..1): primero cifrar (40 %) y luego subir (60 %) */
    async upload(file, path, onProgress = () => {}) {
      const enc = await encFile(keys, file, f => onProgress(f * 0.4)); const m = await meta(path, false);
      return new Promise((ok, bad) => { const x = new XMLHttpRequest(); x.open("PUT", `/api/vault/e2e/files?meta=${encodeURIComponent(m.meta)}&lids=${encodeURIComponent(JSON.stringify(m.lids))}&size=${file.size}`);
        x.setRequestHeader("x-sotos", "1"); x.setRequestHeader("x-vault", getToken() || ""); x.upload.onprogress = (e) => onProgress(0.4 + 0.6 * e.loaded / e.total);
        x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText)) : bad(new Error(JSON.parse(x.responseText || "{}").error || "No se pudo subir")); x.onerror = () => bad(new Error("Sin conexión")); x.send(enc); });
    },
    async blob(it) { return decFile(keys, await raw("GET", "files/" + it.id, null, { blob: true }), mimeOf(it.name)); },
    /** dirección local (blob:) del archivo descifrado, con caché */
    async url(it) { if (!urls.has(it.id)) urls.set(it.id, api.blob(it).then(b => URL.createObjectURL(b))); try { return await urls.get(it.id); } catch (e) { urls.delete(it.id); throw e; } },
    forget() { for (const p of urls.values()) p.then(u => URL.revokeObjectURL(u)).catch(() => {}); urls.clear(); },
  };
  return api;
}
