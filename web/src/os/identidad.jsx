/* ============================================================
   Sotos — passkeys y proveedor de identidad (OpenID Connect) en el escritorio
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React, { useEffect, useState } from "react";
import { Ic, Modal, toast } from "./ui.jsx";
import { api } from "./api.js";

const toBuf = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0)).buffer;
const toB64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** ¿este navegador puede usar passkeys aquí? (hace falta HTTPS o localhost) */
export const passkeysHere = () => typeof window !== "undefined" && !!window.PublicKeyCredential && window.isSecureContext;
export const passkeyWhyNot = () => !window.PublicKeyCredential ? "Este navegador no admite passkeys." : !window.isSecureContext ? "Las passkeys necesitan que Sotos se abra con https:// (o desde localhost)." : "";
const niceErr = (e) => e?.name === "NotAllowedError" ? "Se canceló o se acabó el tiempo." : e?.name === "InvalidStateError" ? "Esa passkey ya está registrada en esta cuenta." : e?.message || String(e);

/** entra con una passkey (sin escribir el correo: el navegador ofrece las que tiene) */
export async function passkeyLogin() {
  const { ticket, options } = await api("POST", "auth/passkey/login-options");
  let cred; try { cred = await navigator.credentials.get({ publicKey: { ...options, challenge: toBuf(options.challenge), allowCredentials: [] } }); } catch (e) { throw new Error(niceErr(e)); }
  const r = cred.response;
  return api("POST", "auth/passkey/login", { ticket, credential: { id: cred.id, type: cred.type, response: { clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature), userHandle: r.userHandle ? toB64u(r.userHandle) : null } } });
}
async function passkeyRegister(password, name) {
  const { ticket, options } = await api("POST", "auth/passkey/register-options", { password });
  let cred; try { cred = await navigator.credentials.create({ publicKey: { ...options, challenge: toBuf(options.challenge), user: { ...options.user, id: toBuf(options.user.id) }, excludeCredentials: options.excludeCredentials.map(c => ({ ...c, id: toBuf(c.id) })) } }); } catch (e) { throw new Error(niceErr(e)); }
  return api("POST", "auth/passkey/register", { ticket, name, credential: { id: cred.id, type: cred.type, transports: cred.response.getTransports?.() || [], response: { clientDataJSON: toB64u(cred.response.clientDataJSON), attestationObject: toB64u(cred.response.attestationObject) } } });
}
const guessName = () => { const u = navigator.userAgent; return /iPhone|iPad/.test(u) ? "iPhone o iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "Este equipo"; };

/** Ajustes → Cuenta: mis passkeys */
export function PasskeysPanel() {
  const [st, setSt] = useState(null), [add, setAdd] = useState(false), [pw, setPw] = useState(""), [name, setName] = useState(guessName()), [busy, setBusy] = useState(false);
  const load = () => api("GET", "auth/passkeys").then(setSt).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!st) return null;
  const create = async () => { setBusy(true); try { await passkeyRegister(pw, name); toast("Passkey creada: ya puedes entrar sin contraseña", { icon: "passkey" }); setAdd(false); setPw(""); load(); } catch (e) { toast(e.message, { error: true }); } setBusy(false); };
  const del = async (p) => { if (!confirm(`¿Borrar la passkey «${p.name}»? Ya no servirá para entrar.`)) return; try { await api("DELETE", "auth/passkeys/" + encodeURIComponent(p.id)); load(); } catch (e) { toast(e.message, { error: true }); } };
  const when = (t) => t ? new Date(t).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : "nunca";
  return <div style={{ padding: "16px 0", borderBottom: "1px solid var(--border)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}><Ic name="passkey" size={17} /> Passkeys</div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>Entra con la huella, la cara o el PIN de tu equipo o celular, sin escribir la contraseña. Nadie puede robarla con una página falsa.</div></div>
      <button className="tb-btn primary" disabled={!passkeysHere()} title={passkeyWhyNot()} onClick={() => setAdd(true)}><Ic name="add" /> Crear passkey</button>
    </div>
    {!passkeysHere() && <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>{passkeyWhyNot()}</div>}
    {st.items.length > 0 && <div className="pk-list">{st.items.map(p => <div key={p.id} className="pk-row"><Ic name="key" size={18} /><div style={{ flex: 1 }}><div>{p.name}</div><div className="faint" style={{ fontSize: 12 }}>Creada el {when(p.created)} · último uso: {when(p.last_used)}</div></div>
      <button className="tb-btn" onClick={() => del(p)} title="Borrar"><Ic name="delete" /></button></div>)}</div>}
    {st.identities?.length > 0 && <div className="faint" style={{ fontSize: 12, marginTop: 8 }}>También entras con tu proveedor de identidad{st.identities[0].email ? ` (${st.identities[0].email})` : ""}.</div>}
    {add && <Modal title="Crear una passkey" icon="passkey" onClose={() => setAdd(false)} width={420}
      actions={<><button className="tb-btn" onClick={() => setAdd(false)}>Cancelar</button><button className="tb-btn primary" disabled={busy || (st.hasPassword && !pw)} onClick={create}>{busy ? "Esperando al equipo…" : "Continuar"}</button></>}>
      <div style={{ fontSize: 13, marginBottom: 10 }}>Tu navegador te pedirá la huella, la cara o el PIN. La passkey se guarda en este equipo o en tu gestor de contraseñas.</div>
      <label className="pk-label">Nombre<input className="sc-input" value={name} onChange={e => setName(e.target.value)} maxLength={60} style={{ margin: 0, width: "100%", boxSizing: "border-box" }} /></label>
      {st.hasPassword && <label className="pk-label">Tu contraseña de Sotos<input className="sc-input" type="password" autoFocus value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === "Enter" && pw && create()} style={{ margin: 0, width: "100%", boxSizing: "border-box" }} /></label>}
    </Modal>}
  </div>;
}

/** Administración → Inicio de sesión: proveedor OpenID Connect */
export function OidcSettings() {
  const [c, setC] = useState(null), [secret, setSecret] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const load = () => api("GET", "auth/oidc/config").then(setC).catch(e => setMsg(e.message));
  useEffect(() => { load(); }, []);
  if (!c) return <div className="faint" style={{ padding: 10 }}>{msg || "Cargando…"}</div>;
  const set = (k) => (e) => setC(s => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const chip = (k, v, label) => <button className={"chip" + (c[k] === v ? " on" : "")} onClick={() => setC(s => ({ ...s, [k]: v }))}>{label}</button>;
  const test = async () => { setBusy(true); setMsg(""); try { const r = await api("POST", "auth/oidc/config/prueba", { issuer: c.issuer }); setMsg(`Proveedor encontrado: ${r.issuer}.${r.pkce ? "" : " Ojo: no anuncia PKCE (S256)."}`); } catch (e) { setMsg(e.message); } setBusy(false); };
  const save = async (extra = {}) => { setBusy(true); setMsg(""); try { const { redirectUri, hasSecret, ...rest } = c; const r = await api("PUT", "auth/oidc/config", { ...rest, ...(secret ? { clientSecret: secret } : {}), ...extra }); setC(s => ({ ...s, ...r })); setSecret(""); toast("Inicio de sesión guardado", { icon: "check" }); } catch (e) { setMsg(e.message); } setBusy(false); };
  const W = { width: 320, margin: 0 };
  return <>
    <div className="admin-sub">Proveedor de identidad (OpenID Connect)</div>
    <div className="faint" style={{ fontSize: 12.5, marginBottom: 10, maxWidth: 660 }}>Permite entrar con la cuenta de Authentik, Authelia, Keycloak, Pocket ID, Zitadel u otro proveedor compatible. En el proveedor crea una aplicación de tipo <b>confidencial</b> con esta dirección de regreso:</div>
    <div className="admin-line"><span>Dirección de regreso</span><code className="oidc-uri">{c.redirectUri}</code><button className="tb-btn" onClick={() => navigator.clipboard.writeText(c.redirectUri).then(() => toast("Copiada", { icon: "content_copy" }))}><Ic name="content_copy" /></button></div>
    <div className="admin-line"><span>Nombre del botón</span><input className="sc-input" value={c.name} onChange={set("name")} placeholder="Authentik" style={{ width: 200, margin: 0 }} /></div>
    <div className="admin-line"><span>Dirección del proveedor</span><input className="sc-input" value={c.issuer} onChange={set("issuer")} placeholder="https://auth.midominio.com/application/o/sotos" style={W} />
      <button className="tb-btn" disabled={busy || !c.issuer} onClick={test}>Comprobar</button></div>
    <div className="admin-line"><span>ID de cliente</span><input className="sc-input" value={c.clientId} onChange={set("clientId")} style={W} autoComplete="off" /></div>
    <div className="admin-line"><span>Secreto de cliente</span><input className="sc-input" type="password" value={secret} onChange={e => setSecret(e.target.value)} placeholder={c.hasSecret ? "•••••••• (guardado, cifrado)" : ""} style={W} autoComplete="new-password" /></div>
    <div className="admin-line"><span>Permisos (scopes)</span><input className="sc-input" value={c.scopes} onChange={set("scopes")} style={W} /></div>
    <div className="admin-line"><span>Personas sin cuenta</span>{chip("autoCreate", false, "No pueden entrar")}{chip("autoCreate", true, "Se les crea una cuenta")}</div>
    <div className="admin-line"><span>Unir por correo</span>{chip("linkByEmail", true, "Sí, si el proveedor lo confirmó")}{chip("linkByEmail", false, "No")}</div>
    <div className="admin-line"><span>Grupos</span><input className="sc-input" value={c.groupsClaim} onChange={set("groupsClaim")} placeholder="groups" title="Nombre del dato con los grupos" style={{ width: 110, margin: 0 }} />
      <input className="sc-input" value={c.allowedGroup} onChange={set("allowedGroup")} placeholder="grupo con acceso (vacío: todos)" style={{ width: 200, margin: 0 }} />
      <input className="sc-input" value={c.adminGroup} onChange={set("adminGroup")} placeholder="grupo de administradores" style={{ width: 190, margin: 0 }} /></div>
    <div className="admin-line"><span>Contraseña de Sotos</span>{chip("hidePassword", false, "También se puede usar")}{chip("hidePassword", true, "Ocultarla en la pantalla de acceso")}</div>
    <div className="admin-line"><span>Estado</span>{chip("enabled", true, "Activado")}{chip("enabled", false, "Desactivado")}</div>
    <div className="admin-line"><span /><button className="tb-btn primary" disabled={busy} onClick={() => save()}>Guardar</button>
      {c.hasSecret && <button className="tb-btn" disabled={busy} onClick={() => save({ clientSecret: null })}>Borrar el secreto</button>}</div>
    {msg && <div className="faint" style={{ fontSize: 12.5, marginTop: 6 }}>{msg}</div>}
    <div className="faint" style={{ fontSize: 12, marginTop: 12, maxWidth: 660 }}>Las passkeys no necesitan configuración: cada persona las crea en Ajustes → Cuenta. Funcionan cuando Sotos se abre con https:// o desde localhost.</div>
  </>;
}
