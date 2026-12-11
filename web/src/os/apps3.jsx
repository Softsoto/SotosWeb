/* ============================================================
   Sotos OS — Mail, Chat, Browser, Terminal
   ============================================================ */
import React from "react";
import { RealMail } from "./mail.jsx";
import { NativeWhatsApp, useNativeWa } from "./whatsapp.jsx";
import { BusinessWhatsApp, useBizWa } from "./whatsapp-business.jsx"; // API oficial de Meta (bandeja de la empresa)
import { useVfs } from "./vfs.js";
import { APPS, APP_BY_ID, WEB_SERVICES, MAIL, CHATS } from "./data.jsx";
import { Ic, SideItem, Toolbar, EmptyState, copyText } from "./ui.jsx";
import { DEMO, openExternal } from "./config.js";
const { useState: useS3, useRef: useR3, useEffect: useE3 } = React;

/* -------------------- Mail (funcional) -------------------- */
// con cuenta de Sotos: correo real (IMAP/SMTP); como invitado o en el demo: buzón de ejemplo
function MailApp(props) {
  const mode = useVfs(s => s.mode);
  return mode === "cloud" && !DEMO ? <RealMail /> : <DemoMail {...props} />;
}
function DemoMail({ openApp }) {
  const [mails, setMails] = useS3(() => { try { return JSON.parse(localStorage.getItem("sotos_mail")) || MAIL.map(m => ({ ...m, folder: "in" })); } catch { return MAIL.map(m => ({ ...m, folder: "in" })); } });
  const [sel, setSel] = useS3(MAIL[0].id);
  const [folder, setFolder] = useS3("in");
  const [compose, setCompose] = useS3(null);
  useE3(() => { try { localStorage.setItem("sotos_mail", JSON.stringify(mails)); } catch (e) {} }, [mails]);

  const inFolder = (m) => folder === "fav" ? m.fav : folder === "sent" ? m.folder === "sent" : (!m.folder || m.folder === "in");
  const list = mails.filter(inFolder);
  const cur = mails.find(m => m.id === sel);
  const unread = mails.filter(m => (!m.folder || m.folder === "in") && m.unread).length;
  const openMail = (m) => { setSel(m.id); setMails(ms => ms.map(x => x.id === m.id ? { ...x, unread: false } : x)); };
  const send = () => {
    if (!compose.to.trim() && !compose.subject.trim()) { setCompose(null); return; }
    const now = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    const m = { id: Date.now(), from: "Yo → " + (compose.to || "destinatario"), addr: compose.to || "—", subject: compose.subject || "(sin asunto)", time: now, unread: false, fav: false, folder: "sent", body: compose.body || "" };
    setMails(ms => [m, ...ms]); setCompose(null); setFolder("sent"); setSel(m.id);
  };
  const del = () => { if (!cur) return; setMails(ms => ms.filter(x => x.id !== cur.id)); setSel(null); };
  const star = (id) => setMails(ms => ms.map(x => x.id === id ? { ...x, fav: !x.fav } : x));

  return (
    <div className="app">
      <div className="app-side" style={{ width: 170, flexBasis: 170 }}>
        <button className="tb-btn primary" style={{ width: "100%", justifyContent: "center", marginBottom: 12 }}
          onClick={() => setCompose({ to: "", subject: "", body: "" })}><Ic name="edit" /> Redactar</button>
        <SideItem icon="inbox" label={`Recibidos${unread ? "  ·  " + unread : ""}`} active={folder === "in"} color="#2f6fed" onClick={() => setFolder("in")} />
        <SideItem icon="star" label="Destacados" active={folder === "fav"} color="#febc2e" onClick={() => setFolder("fav")} />
        <SideItem icon="send" label="Enviados" active={folder === "sent"} color="#34c759" onClick={() => setFolder("sent")} />
        <SideItem icon="delete" label="Papelera" color="#7d8590" onClick={() => setFolder("trash")} />
        <div className="side-group" style={{ marginTop: 14 }}>
          <div className="side-label">Cuentas</div>
          <SideItem icon="mail" label="Gmail" color="#ea4335" onClick={() => openExternal("https://mail.google.com")} />
          <SideItem icon="mail" label="Outlook" color="#0a78d4" onClick={() => openExternal("https://outlook.live.com/mail")} />
          <SideItem icon="cloud" label="iCloud" color="#3b8ee0" onClick={() => openExternal("https://www.icloud.com/mail")} />
        </div>
      </div>
      <div style={{ width: 280, flex: "0 0 280px", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", background: "var(--surface)" }}>
        <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)", fontWeight: 800, fontSize: 15 }}>
          {folder === "fav" ? "Destacados" : folder === "sent" ? "Enviados" : folder === "trash" ? "Papelera" : "Recibidos"}</div>
        <div className="scroll" style={{ flex: 1 }}>
          {list.map(m => (
            <div key={m.id} onClick={() => openMail(m)}
              style={{ padding: "11px 14px", borderBottom: "1px solid var(--border)", cursor: "default",
                background: sel === m.id ? "color-mix(in srgb,var(--accent) 14%,transparent)" : "transparent",
                borderLeft: sel === m.id ? "3px solid var(--accent)" : "3px solid transparent" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontWeight: m.unread ? 800 : 600, fontSize: 13.5, display: "flex", alignItems: "center", gap: 6 }}>
                  {m.unread && <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--accent)" }} />}{m.from}</span>
                <span className="faint" style={{ fontSize: 11 }}>{m.time}</span>
              </div>
              <div style={{ fontSize: 13, fontWeight: m.unread ? 700 : 500, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.subject}</div>
              <div className="faint" style={{ fontSize: 12, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(m.body || "").split("\n")[0]}</div>
            </div>
          ))}
          {!list.length && <EmptyState icon="mail" text="Sin mensajes" />}
        </div>
      </div>
      <div className="app-main">
        {cur ? (
          <div className="scroll" style={{ flex: 1, padding: "26px 30px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-.02em", marginBottom: 16, flex: 1 }}>{cur.subject}</div>
              <button className="tb-btn icon" onClick={() => star(cur.id)} title="Destacar"><Ic name={cur.fav ? "star" : "star_border"} style={{ color: cur.fav ? "#febc2e" : "var(--text-dim)" }} /></button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 18, borderBottom: "1px solid var(--border)" }}>
              <div style={{ width: 42, height: 42, borderRadius: "50%", background: "var(--accent)", color: "var(--accent-ink)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 16 }}>{cur.from[0]}</div>
              <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{cur.from}</div>
                <div className="faint" style={{ fontSize: 12.5 }}>{cur.addr} · {cur.time}</div></div>
              <button className="tb-btn icon" title="Responder" onClick={() => setCompose({ to: cur.addr, subject: "RE: " + cur.subject, body: "\n\n———\n" + cur.body })}><Ic name="reply" /></button>
              <button className="tb-btn icon" title="Eliminar" onClick={del}><Ic name="delete" /></button>
            </div>
            <div style={{ marginTop: 18, fontSize: 14.5, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{cur.body}</div>
          </div>
        ) : <EmptyState icon="mail" text="Selecciona un mensaje" />}
      </div>
      {compose && (
        <div className="compose">
          <div className="compose-head"><span>Nuevo mensaje</span><Ic name="close" size={18} style={{ cursor: "pointer" }} onClick={() => setCompose(null)} /></div>
          <input className="compose-in" placeholder="Para" value={compose.to} onChange={e => setCompose({ ...compose, to: e.target.value })} />
          <input className="compose-in" placeholder="Asunto" value={compose.subject} onChange={e => setCompose({ ...compose, subject: e.target.value })} />
          <textarea className="compose-body" placeholder="Escribe tu mensaje…" value={compose.body} onChange={e => setCompose({ ...compose, body: e.target.value })} />
          <div className="compose-foot"><button className="tb-btn primary" onClick={send}><Ic name="send" size={16} /> Enviar</button></div>
        </div>
      )}
    </div>
  );
}

/* -------------------- Chat -------------------- */
function ChatApp() {
  const [chats, setChats] = useS3(CHATS);
  const [sel, setSel] = useS3(CHATS[0].id);
  const [text, setText] = useS3("");
  const endRef = useR3(null);
  const cur = chats.find(c => c.id === sel);
  useE3(() => { endRef.current?.parentElement?.scrollTo(0, 9e6); }, [cur, chats]);

  const send = () => {
    if (!text.trim()) return;
    const now = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    setChats(cs => cs.map(c => c.id === sel ? { ...c, messages: [...c.messages, { me: true, who: "Tú", text, time: now }], last: "Tú: " + text } : c));
    setText("");
    setTimeout(() => {
      const reply = "Recibido 👍";
      setChats(cs => cs.map(c => c.id === sel ? { ...c, messages: [...c.messages, { me: false, who: c.name.split(" ")[0], text: reply, time: now }] } : c));
    }, 1100);
  };

  const [shown, setShown] = useS3(false); // celular/ventana angosta: lista o conversación
  const open = (id) => { setSel(id); setShown(true); setChats(cs => cs.map(c => c.id === id ? { ...c, unread: 0 } : c)); };

  return (
    <div className={"app chat-app" + (shown ? " has-chat" : "")}>
      <div className="chat-side" style={{ width: 240, flex: "0 0 240px", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", background: "var(--surface)" }}>
        <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center" }}>
          <span style={{ fontWeight: 800, fontSize: 15, flex: 1 }}>Mensajes</span>
          <button className="tb-btn icon"><Ic name="edit_square" /></button>
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          {chats.map(c => (
            <div key={c.id} onClick={() => open(c.id)}
              style={{ padding: "11px 14px", display: "flex", gap: 11, cursor: "default",
                background: sel === c.id ? "var(--hover)" : "transparent" }}>
              <div style={{ width: 42, height: 42, borderRadius: "50%", background: c.color, color: "#fff", flex: "0 0 42px",
                display: "grid", placeItems: "center" }}><Ic name={c.group ? "group" : "person"} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                  <span className="faint" style={{ fontSize: 11 }}>{c.time}</span>
                </div>
                <div className="faint" style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.last}</div>
              </div>
              {c.unread > 0 && <span style={{ background: "var(--accent)", color: "var(--accent-ink)", fontSize: 11, fontWeight: 700,
                minWidth: 18, height: 18, borderRadius: 9, display: "grid", placeItems: "center", padding: "0 5px" }}>{c.unread}</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="app-main chat-main">
        <div style={{ flex: "0 0 52px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 10, padding: "0 16px" }}>
          <button className="tb-btn icon chat-back" title="Volver" aria-label="Volver a los chats" onClick={() => setShown(false)}><Ic name="arrow_back" /></button>
          <div style={{ flex: "none", width: 34, height: 34, borderRadius: "50%", background: cur.color, color: "#fff", display: "grid", placeItems: "center" }}>
            <Ic name={cur.group ? "group" : "person"} size={20} /></div>
          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cur.name}</div>
            <div className="faint" style={{ fontSize: 11.5 }}>{cur.group ? "3 participantes" : "En línea"}</div></div>
          <div className="tb-spacer" />
          <button className="tb-btn icon"><Ic name="call" /></button>
          <button className="tb-btn icon"><Ic name="videocam" /></button>
        </div>
        <div className="scroll" style={{ flex: 1, padding: "16px 18px", background: "var(--surface-2)", display: "flex", flexDirection: "column", gap: 8 }}>
          {cur.messages.map((m, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.me ? "flex-end" : "flex-start" }}>
              {cur.group && !m.me && <span className="faint" style={{ fontSize: 11, margin: "0 0 2px 12px", fontWeight: 600 }}>{m.who}</span>}
              <div style={{ maxWidth: "min(70%, 520px)", minWidth: 0, overflowWrap: "anywhere", padding: "9px 13px", borderRadius: 16,
                background: m.me ? "var(--accent)" : "var(--surface)", color: m.me ? "var(--accent-ink)" : "var(--text)",
                borderBottomRightRadius: m.me ? 5 : 16, borderBottomLeftRadius: m.me ? 16 : 5,
                fontSize: 14, lineHeight: 1.4, boxShadow: "var(--shadow-card)" }}>{m.text}</div>
              <span className="faint" style={{ fontSize: 10.5, margin: "2px 8px 0" }}>{m.time}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div style={{ flex: "0 0 60px", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 10, padding: "0 16px" }}>
          <button className="tb-btn icon"><Ic name="add" /></button>
          <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
            placeholder="Escribe un mensaje…"
            style={{ flex: 1, minWidth: 0, height: 38, borderRadius: 19, border: "1px solid var(--border)", background: "var(--surface-2)",
              padding: "0 16px", font: "inherit", fontSize: 14, color: "var(--text)", outline: "none" }} />
          <button className="tb-btn icon" style={{ background: "var(--accent)", color: "var(--accent-ink)", borderColor: "transparent", width: 38, height: 38 }}
            onClick={send}><Ic name="send" /></button>
        </div>
      </div>
    </div>
  );
}

// WhatsApp: personal (servicio integrado), Business (API oficial) o, si no hay ninguno, WhatsApp Web en una pestaña
function WhatsAppApp() {
  const mode = useVfs(s => s.mode);
  const native = useNativeWa(mode === "cloud" && !DEMO);
  const biz = useBizWa(mode === "cloud" && !DEMO); const [personal, setPersonal] = useS3(false);
  // los hooks van SIEMPRE antes de cualquier return: si no, React se cae al cambiar de estado
  const [waited, setWaited] = useS3(false);
  useE3(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t); }, []);
  if (native === null || biz === null) return <div className="app"><EmptyState icon="hourglass_empty" text="Preparando WhatsApp…" /></div>;
  if (biz.allowed && !(personal && native.enabled)) return <BusinessWhatsApp info={biz} onPersonal={native.enabled ? () => setPersonal(true) : null} />;
  if (native.enabled) return <NativeWhatsApp />;
  const open = () => openExternal("https://web.whatsapp.com");
  if (!waited && mode === "cloud" && !DEMO) return <div className="app"><EmptyState icon="hourglass_empty" text="Preparando WhatsApp…" /></div>;
  return (
    <div className="app webview-launch" style={{ flex: 1 }}>
      <div className="wl-card">
        <div className="lp-svc" style={{ background: "#4f7a3a", width: 72, height: 72, borderRadius: 20 }}><Ic name="chat" size={38} /></div>
        <div className="wl-title">WhatsApp</div>
        <div className="wl-sub">{!DEMO && mode !== "cloud" ? <>WhatsApp en Sotos va unido a tu <b>cuenta</b>: en modo invitado no se puede vincular. Inicia sesión con tu cuenta de Sotos y ábrelo de nuevo. Mientras tanto, puedes usar WhatsApp Web en una pestaña aparte.</> : <>WhatsApp Web no permite abrirse dentro de otra página, así que se abre en una pestaña aparte. {DEMO ? "Con Sotos instalado, se usa aquí dentro." : "Para usarlo aquí dentro, el administrador lo enciende en Administración → Servicios → WhatsApp personal."}</>}</div>
        <div className="wl-btns"><button className="tb-btn primary" onClick={open}><Ic name="open_in_new" /> Abrir WhatsApp Web</button></div>
      </div>
    </div>
  );
}

export { MailApp, ChatApp, WhatsAppApp };
