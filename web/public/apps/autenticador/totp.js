/* ============================================================
   Sotos — Autenticador: códigos de un solo uso por tiempo (TOTP, RFC 6238) con Web Crypto
   SotosTotp.parse(texto)  → cuenta desde un enlace otpauth://totp/… o una clave suelta en base32
   SotosTotp.code(cuenta, ms) → { code, left } (código vigente y segundos que le quedan)
   Funciona en el navegador y en Node (las pruebas lo cargan tal cual).
   © 2026 Sebastian Sotomontes
   ============================================================ */
(function (root) {
  "use strict";
  var ALG = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };
  var B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  function cleanSecret(s) { return String(s || "").toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, ""); }
  function base32(s) {
    s = cleanSecret(s);
    if (!s || /[^A-Z2-7]/.test(s)) throw new Error("La clave tiene caracteres que no son de una clave de autenticador (A-Z y 2-7)");
    var out = new Uint8Array(Math.floor(s.length * 5 / 8)), bits = 0, val = 0, k = 0;
    for (var i = 0; i < s.length; i++) { val = (val << 5) | B32.indexOf(s[i]); bits += 5; if (bits >= 8) { out[k++] = (val >>> (bits - 8)) & 255; bits -= 8; } }
    if (out.length < 10) throw new Error("La clave es muy corta: revisa que esté completa");
    return out;
  }
  /** «otpauth://totp/Banco:ana@correo?secret=…&issuer=Banco» o la clave sola */
  function parse(text) {
    text = String(text || "").trim();
    if (/^otpauth-migration:/i.test(text)) throw new Error("Ese QR es una exportación de Google Authenticator (varias cuentas juntas): en esa app elige exportar una por una o usa la clave de cada sitio");
    if (!/^otpauth:/i.test(text)) { base32(text); return { issuer: "", label: "", secret: cleanSecret(text), algorithm: "SHA1", digits: 6, period: 30 }; }
    var u; try { u = new URL(text); } catch (e) { throw new Error("El enlace otpauth:// está incompleto"); }
    var type = (u.host || u.pathname.replace(/^\/+/, "").split("/")[0]).toLowerCase();
    if (type === "hotp") throw new Error("Esa cuenta usa códigos por contador (HOTP); el Autenticador maneja los de tiempo (TOTP), que son los que usan casi todos los sitios");
    if (type !== "totp") throw new Error("No es un enlace de autenticador");
    var path = decodeURIComponent(u.host ? u.pathname.replace(/^\//, "") : u.pathname.replace(/^\/+totp\/?/i, ""));
    var p = u.searchParams, secret = cleanSecret(p.get("secret")); base32(secret);
    var issuer = p.get("issuer") || "", label = path;
    var c = path.indexOf(":"); if (c >= 0) { if (!issuer) issuer = path.slice(0, c).trim(); label = path.slice(c + 1).trim(); }
    var algorithm = String(p.get("algorithm") || "SHA1").toUpperCase().replace("-", ""); if (!ALG[algorithm]) throw new Error("Algoritmo no soportado: " + algorithm);
    var digits = Number(p.get("digits") || 6); if (digits !== 6 && digits !== 7 && digits !== 8) throw new Error("Solo se manejan códigos de 6, 7 u 8 cifras");
    var period = Number(p.get("period") || 30); if (!(period >= 10 && period <= 300)) throw new Error("Periodo no válido");
    return { issuer: issuer.slice(0, 80), label: label.slice(0, 120), secret: secret, algorithm: algorithm, digits: digits, period: period };
  }
  var keys = new Map();
  async function hmac(acc, msg) {
    var id = acc.algorithm + ":" + acc.secret, k = keys.get(id);
    if (!k) { k = await crypto.subtle.importKey("raw", base32(acc.secret), { name: "HMAC", hash: ALG[acc.algorithm || "SHA1"] }, false, ["sign"]); keys.set(id, k); }
    return new Uint8Array(await crypto.subtle.sign("HMAC", k, msg));
  }
  /** código vigente en el instante ms (por defecto, ahora) */
  async function code(acc, ms) {
    var t = ms == null ? Date.now() : ms, period = acc.period || 30, digits = acc.digits || 6;
    var counter = Math.floor(t / 1000 / period), msg = new Uint8Array(8), c = counter;
    for (var i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
    var h = await hmac(acc, msg), o = h[h.length - 1] & 15;
    var bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
    return { code: String(bin % Math.pow(10, digits)).padStart(digits, "0"), left: period - Math.floor(t / 1000) % period, period: period };
  }
  /** enlace otpauth:// de una cuenta (para pasarla a otro teléfono) */
  function uri(acc) {
    var name = (acc.issuer ? acc.issuer + ":" : "") + (acc.label || "cuenta");
    var q = "secret=" + acc.secret + (acc.issuer ? "&issuer=" + encodeURIComponent(acc.issuer) : "") + (acc.algorithm && acc.algorithm !== "SHA1" ? "&algorithm=" + acc.algorithm : "") + (acc.digits && acc.digits !== 6 ? "&digits=" + acc.digits : "") + (acc.period && acc.period !== 30 ? "&period=" + acc.period : "");
    return "otpauth://totp/" + encodeURIComponent(name).replace(/%3A/g, ":") + "?" + q;
  }
  root.SotosTotp = { parse: parse, code: code, uri: uri, base32: base32 };
})(typeof window !== "undefined" ? window : globalThis);
