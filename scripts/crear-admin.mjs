// Sotos — crear una cuenta de administrador desde el propio servidor (por ejemplo, si se perdió el acceso)
// Uso, en una ventana de PowerShell o terminal del servidor:
//   node scripts/crear-admin.mjs correo@ejemplo.com "Nombre Apellido"
// La cuenta queda con una contraseña aleatoria que nadie conoce (ni se muestra). Después pon la tuya con:
//   node scripts/restablecer-clave.mjs correo@ejemplo.com
// Si ya existe una cuenta con ese correo, solo la vuelve administradora (y la reactiva si estaba desactivada).
// © 2026 Sebastian Sotomontes
import crypto from "node:crypto"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.resolve(process.env.SOTOS_DATA || path.join(ROOT, "server/data"));
const email = String(process.argv[2] || "").trim().toLowerCase(), name = String(process.argv[3] || "").trim().slice(0, 80);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.log('Uso: node scripts/crear-admin.mjs correo@ejemplo.com "Nombre"'); process.exit(1); }
const db = new DatabaseSync(path.join(DATA, "sotos.db")); db.exec("PRAGMA busy_timeout = 8000");
const old = db.prepare("SELECT id, name, role FROM users WHERE email = ?").get(email);
if (old) {
  db.prepare("UPDATE users SET role = 'admin', disabled = 0 WHERE id = ?").run(old.id);
  console.log(`La cuenta ${old.name} (${email}) ya existía: ahora es administradora. Si no recuerdas su contraseña: node scripts/restablecer-clave.mjs ${email}`);
  process.exit(0);
}
let quota = 2048 * 1048576; try { const s = db.prepare("SELECT value FROM settings WHERE key = 'defaultQuotaMb'").get(); if (s) quota = Math.round(JSON.parse(s.value)) * 1048576; } catch {}
if (process.env.SOTOS_QUOTA_MB) quota = Number(process.env.SOTOS_QUOTA_MB) * 1048576;
const salt = crypto.randomBytes(16), key = crypto.scryptSync(crypto.randomBytes(32), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }); // nadie conoce esta contraseña
db.prepare("INSERT INTO users(id, email, name, pass, quota, created, role, avatar) VALUES(?,?,?,?,?,?,?,?)")
  .run(crypto.randomBytes(16).toString("hex"), email, name || email.split("@")[0], `s1$${salt.toString("base64")}$${key.toString("base64")}`, quota, Date.now(), "admin", "def:perro");
console.log(`Cuenta de administrador creada: ${name || email} (${email}).`);
console.log(`Ponle tu contraseña con:  node scripts/restablecer-clave.mjs ${email}`);
