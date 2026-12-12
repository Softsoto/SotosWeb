/* ============================================================
   Sotos — Almacenamiento (interfaz del Sotos Storage Engine)
   Discos y su salud (SMART), volúmenes, RAID y pools, carpetas compartidas (SMB/SFTP), usuarios y grupos
   del NAS, instantáneas, copias y replicación, alertas y el registro de operaciones.
   Todo pasa por /api/almacen/op: la interfaz solo pide operaciones de la lista del motor.
   Lo que borra datos pide escribir el nombre del disco o del elemento (confirmación del motor).
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, Modal, toast } from "./ui.jsx";
import { api } from "./api.js";
import { fmtSize, fmtDate } from "./vfs.js";
import "./almacen.css";

const { useState, useEffect, useCallback } = React;

const TABS = [
  { id: "resumen", label: "Resumen", icon: "monitor_heart" },
  { id: "discos", label: "Discos", icon: "hard_drive" },
  { id: "raid", label: "RAID y pools", icon: "stacks" },
  { id: "compartidos", label: "Compartidos", icon: "folder_shared" },
  { id: "usuarios", label: "Usuarios", icon: "group" },
  { id: "instantaneas", label: "Instantáneas", icon: "history" },
  { id: "copias", label: "Copias", icon: "backup" },
  { id: "registro", label: "Registro", icon: "receipt_long" },
];

/* ---------- llamada al motor con confirmación en dos pasos ---------- */
let askConfirm = null; // lo instala <AlmacenApp>
async function op(name, args = {}) {
  try { return (await api("POST", "almacen/op", { op: name, args })).data; }
  catch (e) {
    const c = e.data?.confirmar;
    if (e.status !== 428 || !c) throw e;
    const texto = await askConfirm(c); if (texto == null) return null;
    return (await api("POST", "almacen/op", { op: name, args, confirmacion: c.token, texto })).data;
  }
}
function useOp(name, args, deps = []) {
  const [st, set] = useState({ loading: true, data: null, error: null });
  const load = useCallback(() => { set(s => ({ ...s, loading: true })); op(name, args).then(d => set({ loading: false, data: d, error: null }), e => set({ loading: false, data: null, error: e.message })); }, deps); // eslint-disable-line
  useEffect(load, [load]);
  return [st, load];
}
const run = async (name, args, okMsg, after) => { try { const r = await op(name, args); if (r != null) { toast(okMsg, { icon: "check_circle" }); after?.(r); } return r; } catch (e) { toast(e.message, { icon: "error" }); } };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function Bar({ value, total, warn = 85, bad = 95 }) {
  const p = pct(value, total);
  return <div className="alm-bar" role="meter" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i className={p >= bad ? "bad" : p >= warn ? "warn" : ""} style={{ width: p + "%" }} /></div>;
}
const Health = ({ h }) => <span className={"alm-health " + (h || "nd")}>{h === "bien" ? "Sano" : h === "atencion" ? "Atención" : h === "falla" ? "Fallando" : "Sin datos"}</span>;
const Loading = ({ st, children }) => st.loading && !st.data ? <div className="faint alm-pad">Cargando…</div> : st.error ? <div className="admin-warn alm-pad">{st.error}</div> : children;

/* ================= Resumen ================= */
function Resumen({ go }) {
  const [al, reloadAl] = useOp("alertas"), [vols] = useOp("volumenes"), [inv] = useOp("inventario");
  const disks = (inv.data || []).filter(d => d.type === "disk");
  return <div className="alm-stack">
    <section>
      <h3>Alertas</h3>
      <Loading st={al}>{!al.data?.length ? <div className="alm-ok"><Ic name="verified" size={20} /> Todo en orden: discos, RAID y espacio sin problemas.</div> :
        al.data.map(a => <div key={a.key} className={"alm-alert " + a.level}>
          <Ic name={a.level === "critico" ? "error" : "warning"} size={20} />
          <div><b>{a.title}</b><span>{a.detail}</span><span className="faint">Desde {fmtDate(a.first)}</span></div>
          <button className="tb-btn" onClick={() => run("alerta.descartar", { clave: a.key }, "Alerta ocultada", reloadAl)}>Ocultar</button>
        </div>)}</Loading>
    </section>
    <section>
      <h3>Volúmenes</h3>
      <Loading st={vols}>{!vols.data?.length ? <p className="faint">Aún no hay volúmenes. Ve a <button className="alm-link" onClick={() => go("discos")}>Discos</button> para preparar y montar uno.</p> :
        <div className="alm-cards">{vols.data.map(v => <div key={v.name} className="alm-card">
          <div className="alm-card-h"><Ic name={v.fstype === "btrfs" ? "stacks" : "hard_drive"} size={20} /><b>{v.name}</b><span className="faint">{v.fstype}</span></div>
          <Bar value={v.used} total={v.size} /><span className="faint">{fmtSize(v.used)} de {fmtSize(v.size)} · quedan {fmtSize(v.avail)}</span>
        </div>)}</div>}</Loading>
    </section>
    <section>
      <h3>Discos</h3>
      <Loading st={inv}><div className="alm-cards">{disks.map(d => <button key={d.path} className="alm-card alm-click" onClick={() => go("discos")}>
        <div className="alm-card-h"><Ic name={d.tran === "usb" ? "usb" : d.rota ? "album" : "memory"} size={20} /><b>{d.model || d.name}</b></div>
        <span className="faint">{d.path} · {fmtSize(d.size)}{d.system ? " · sistema" : ""}</span>
      </button>)}</div></Loading>
    </section>
  </div>;
}

/* ================= Discos ================= */
function Discos() {
  const [inv, reload] = useOp("inventario"), [vols, reloadV] = useOp("volumenes");
  const [sel, setSel] = useState(null), [smart, setSmart] = useState(null), [mount, setMount] = useState(null), [fmt, setFmt] = useState(null);
  useEffect(() => { setSmart(null); if (sel?.type === "disk") op("smart", { dev: sel.path }).then(setSmart, e => setSmart({ error: e.message })); }, [sel?.path]);
  const all = inv.data || [], disks = all.filter(d => d.type === "disk");
  const parts = (d) => all.filter(x => x.parent === d.path);
  const refresh = () => { reload(); reloadV(); };
  return <div className="alm-split">
    <div className="alm-list">
      <Loading st={inv}>{disks.map(d => <React.Fragment key={d.path}>
        <button className={"alm-item" + (sel?.path === d.path ? " on" : "")} onClick={() => setSel(d)}>
          <Ic name={d.tran === "usb" ? "usb" : d.rota ? "album" : "memory"} size={22} />
          <span className="alm-txt"><b>{d.model || d.name}</b><span className="faint">{d.path} · {fmtSize(d.size)}</span></span>
          {d.system && <span className="alm-tag">Sistema</span>}
        </button>
        {parts(d).map(p => <button key={p.path} className={"alm-item sub" + (sel?.path === p.path ? " on" : "")} onClick={() => setSel(p)}>
          <Ic name="subdirectory_arrow_right" size={18} />
          <span className="alm-txt"><b>{p.name}</b><span className="faint">{fmtSize(p.size)} · {p.fstype || "sin formato"}{p.mountpoints[0] ? " · " + p.mountpoints[0] : ""}</span></span>
        </button>)}
      </React.Fragment>)}</Loading>
    </div>
    <div className="alm-detail">
      {!sel ? <p className="faint alm-pad">Elige un disco para ver su salud y prepararlo.</p> : <>
        <h3>{sel.model || sel.path}</h3>
        <dl className="alm-facts">
          <dt>Dispositivo</dt><dd>{sel.path}</dd><dt>Tamaño</dt><dd>{fmtSize(sel.size)}</dd>
          {sel.serial && <><dt>Serie</dt><dd>{sel.serial}</dd></>}
          <dt>Tipo</dt><dd>{sel.type === "disk" ? (sel.rota ? "Disco duro" : "Estado sólido") + (sel.tran ? ` (${sel.tran.toUpperCase()})` : "") : sel.type}</dd>
          <dt>Formato</dt><dd>{sel.fstype || "ninguno"}{sel.label ? ` · «${sel.label}»` : ""}</dd>
          <dt>Montado en</dt><dd>{sel.mountpoints.join(", ") || "no"}</dd>
        </dl>
        {sel.type === "disk" && <section className="alm-smart">
          <h4>Salud</h4>
          {!smart ? <span className="faint">Leyendo SMART…</span> : smart.error ? <span className="faint">{smart.error}</span> : <>
            <div className="alm-row"><Health h={smart.health} />{smart.temperature != null && <span><Ic name="thermostat" size={16} /> {smart.temperature} °C</span>}{smart.hours != null && <span><Ic name="schedule" size={16} /> {Math.round(smart.hours / 24)} días encendido</span>}{smart.wear != null && <span>Desgaste {smart.wear} %</span>}</div>
            {smart.problems.map(p => <div key={p} className="admin-warn soft">{p}</div>)}
          </>}
        </section>}
        {sel.system ? <div className="admin-warn soft">Es el disco del sistema: Sotos nunca lo modifica.</div> : <div className="alm-actions">
          {sel.type === "disk" && <button className="tb-btn" onClick={() => run("disco.particionar", { dev: sel.path }, "Disco preparado con una partición", refresh)}><Ic name="splitscreen" size={17} /> Preparar (una partición)</button>}
          <button className="tb-btn" onClick={() => setFmt(sel)}><Ic name="format_paint" size={17} /> Formatear…</button>
          {["ext4", "btrfs", "xfs"].includes(sel.fstype) && !sel.mountpoints.length && <button className="tb-btn primary" onClick={() => setMount(sel)}><Ic name="drive_file_move" size={17} /> Montar como volumen…</button>}
          <button className="tb-btn danger" onClick={() => run("disco.limpiar", { dev: sel.path }, "Firmas borradas", refresh)}><Ic name="mop" size={17} /> Limpiar</button>
        </div>}
        <section><h4>Volúmenes montados</h4>
          <Loading st={vols}>{(vols.data || []).map(v => <div key={v.name} className="alm-row"><b>{v.name}</b><span className="faint">{v.source} · {fmtSize(v.size)}</span>
            <button className="tb-btn" onClick={() => run("volumen.desmontar", { nombre: v.name }, "Volumen desmontado", refresh)}>Desmontar</button></div>)}</Loading>
        </section>
      </>}
    </div>
    {fmt && <FormFormat d={fmt} onClose={() => setFmt(null)} done={refresh} />}
    {mount && <FormMount d={mount} onClose={() => setMount(null)} done={refresh} />}
  </div>;
}
function FormFormat({ d, onClose, done }) {
  const [fs, setFs] = useState("ext4"), [label, setLabel] = useState("sotos");
  return <Modal title={`Formatear ${d.path}`} icon="format_paint" onClose={onClose} width={420} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button>
    <button className="tb-btn danger" onClick={() => { onClose(); run("disco.formatear", { dev: d.path, fs, etiqueta: label }, "Formateado", done); }}>Formatear</button></>}>
    <label className="field">Sistema de archivos<select className="sc-input" value={fs} onChange={e => setFs(e.target.value)}><option value="ext4">ext4 — simple y probado</option><option value="btrfs">Btrfs — instantáneas, compresión, pools</option></select></label>
    <label className="field">Etiqueta<input className="sc-input" value={label} maxLength={16} onChange={e => setLabel(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""))} /></label>
    <p className="faint">Se borrará todo lo que haya en {d.path}. Te pediremos escribir su nombre para confirmar.</p>
  </Modal>;
}
function FormMount({ d, onClose, done }) {
  const [name, setName] = useState((d.label || "datos").toLowerCase().replace(/[^a-z0-9_]/g, "").replace(/^[^a-z]+/, "") || "datos");
  return <Modal title={`Montar ${d.path}`} icon="drive_file_move" onClose={onClose} width={400} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button>
    <button className="tb-btn primary" onClick={() => { onClose(); run("volumen.montar", { dev: d.path, nombre: name }, `Volumen ${name} listo`, done); }}>Montar</button></>}>
    <label className="field">Nombre del volumen<input className="sc-input" value={name} maxLength={32} onChange={e => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} /></label>
    <p className="faint">Se monta siempre al arrancar (aunque el disco falte, el equipo arranca igual).</p>
  </Modal>;
}

/* ================= RAID y pools ================= */
function Raid() {
  const [raid, reloadR] = useOp("raid"), [pools, reloadP] = useOp("pools"), [inv, reloadI] = useOp("inventario"), [vols] = useOp("volumenes");
  const [mk, setMk] = useState(null);
  const free = (inv.data || []).filter(d => (d.type === "disk" || d.type === "part") && !d.system && !d.mountpoints.length && !d.raid && (d.type === "part" || !(inv.data || []).some(x => x.parent === d.path)));
  const refresh = () => { reloadR(); reloadP(); reloadI(); };
  return <div className="alm-stack">
    <div className="alm-actions"><button className="tb-btn primary" onClick={() => setMk("raid")}><Ic name="add" size={17} /> Nuevo RAID</button><button className="tb-btn" onClick={() => setMk("pool")}><Ic name="add" size={17} /> Nuevo pool Btrfs</button></div>
    <section><h3>RAID (mdadm)</h3>
      <Loading st={raid}>{!raid.data?.length ? <p className="faint">No hay arreglos RAID.</p> : raid.data.map(a => <div key={a.name} className="alm-card">
        <div className="alm-card-h"><Ic name="stacks" size={20} /><b>{a.detail?.MD_DEVNAME || a.name}</b><span className="faint">{a.level?.toUpperCase()} · {a.path}</span><span className={"alm-health " + (a.state === "bien" ? "bien" : a.state === "degradado" ? "falla" : "atencion")}>{a.state}</span></div>
        {a.sync && <><Bar value={a.sync.percent} total={100} warn={101} /><span className="faint">{a.sync.action === "recovery" ? "Reconstruyendo" : "Sincronizando"} · faltan {Math.round(a.sync.minutesLeft)} min</span></>}
        <div className="alm-members">{a.members.map(m => <span key={m.dev} className={"alm-member" + (m.failed ? " bad" : m.spare ? " spare" : "")}>{m.dev.replace("/dev/", "")}{m.failed ? " (falló)" : m.spare ? " (repuesto)" : ""}
          {!m.spare && <button className="alm-x" title="Sacar del arreglo" onClick={() => run("raid.quitar", { raid: a.path, dev: m.dev }, "Disco retirado", refresh)}><Ic name="close" size={14} /></button>}</span>)}</div>
        <div className="alm-actions"><RaidAdd a={a} free={free} done={refresh} /><button className="tb-btn" onClick={() => run("raid.verificar", { raid: a.path }, "Verificación iniciada")}>Verificar</button></div>
      </div>)}</Loading>
    </section>
    <section><h3>Pools Btrfs</h3>
      <Loading st={pools}>{!pools.data?.length ? <p className="faint">No hay pools Btrfs.</p> : pools.data.map(p => <div key={p.uuid} className="alm-card">
        <div className="alm-card-h"><Ic name="layers" size={20} /><b>{p.label || p.uuid.slice(0, 8)}</b><span className="faint">{p.devices.length} discos{p.volume ? " · volumen " + p.volume : " · sin montar"}</span>{p.degraded && <span className="alm-health falla">falta un disco</span>}</div>
        <Bar value={p.used} total={p.size} /><span className="faint">{fmtSize(p.used)} de {fmtSize(p.size)}</span>
        {p.stats?.some(s => s.errors) && <div className="admin-warn soft">Errores de lectura o datos dañados: {p.stats.filter(s => s.errors).map(s => `${s.dev} (${s.errors})`).join(", ")}. Lanza una verificación.</div>}
        {p.volume && <div className="alm-actions"><button className="tb-btn" onClick={() => run("pool.verificar", { volumen: p.volume }, "Verificación (scrub) iniciada")}>Verificar datos</button><PoolAdd vol={p.volume} free={free} done={refresh} /></div>}
      </div>)}</Loading>
    </section>
    {mk && <FormArray kind={mk} free={free} onClose={() => setMk(null)} done={refresh} />}
  </div>;
}
function Pick({ free, value, onChange, label = "Añadir disco" }) { return <select className="sc-input" value={value} onChange={e => onChange(e.target.value)} aria-label={label}><option value="">{label}…</option>{free.map(d => <option key={d.path} value={d.path}>{d.path} · {fmtSize(d.size)}{d.model ? " · " + d.model : ""}</option>)}</select>; }
function RaidAdd({ a, free, done }) { const [v, set] = useState(""); return <><Pick free={free} value={v} onChange={set} label="Añadir disco" />{v && <button className="tb-btn" onClick={() => run("raid.agregar", { raid: a.path, dev: v }, "Disco añadido", () => { set(""); done(); })}>Añadir</button>}</>; }
function PoolAdd({ vol, free, done }) { const [v, set] = useState(""); return <><Pick free={free} value={v} onChange={set} label="Ampliar con" />{v && <button className="tb-btn" onClick={() => run("pool.agregar", { volumen: vol, dev: v }, "Disco añadido; repartiendo datos", () => { set(""); done(); })}>Ampliar</button>}</>; }
function FormArray({ kind, free, onClose, done }) {
  const [name, setName] = useState(kind === "raid" ? "espejo" : "datos"), [level, setLevel] = useState(kind === "raid" ? "1" : "raid1"), [devs, setDevs] = useState([]);
  const MIN = kind === "raid" ? { 1: 2, 5: 3, 6: 4, 10: 4 } : { single: 1, raid1: 2, raid1c3: 3, raid10: 4 };
  const toggle = (p) => setDevs(d => d.includes(p) ? d.filter(x => x !== p) : [...d, p]);
  const ok = devs.length >= MIN[level];
  return <Modal title={kind === "raid" ? "Nuevo RAID" : "Nuevo pool Btrfs"} icon="stacks" onClose={onClose} width={480} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button>
    <button className="tb-btn danger" disabled={!ok} onClick={() => { onClose(); run(kind === "raid" ? "raid.crear" : "pool.crear", kind === "raid" ? { nombre: name, nivel: +level, devs } : { nombre: name, perfil: level, devs }, "Creado", done); }}>Crear</button></>}>
    <label className="field">Nombre<input className="sc-input" value={name} maxLength={32} onChange={e => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} /></label>
    <label className="field">{kind === "raid" ? "Nivel" : "Perfil"}<select className="sc-input" value={level} onChange={e => setLevel(e.target.value)}>
      {kind === "raid" ? <><option value="1">RAID 1 — espejo (2+ discos)</option><option value="5">RAID 5 — aguanta 1 falla (3+)</option><option value="6">RAID 6 — aguanta 2 fallas (4+)</option><option value="10">RAID 10 — rápido y espejo (4+)</option></>
        : <><option value="single">Sin redundancia</option><option value="raid1">raid1 — espejo (2+)</option><option value="raid1c3">raid1c3 — tres copias (3+)</option><option value="raid10">raid10 (4+)</option></>}
    </select></label>
    <div className="field">Discos<div className="alm-checks">{!free.length ? <span className="faint">No hay discos libres (sin montar ni en uso).</span> : free.map(d => <label key={d.path}><input type="checkbox" checked={devs.includes(d.path)} onChange={() => toggle(d.path)} /> {d.path} · {fmtSize(d.size)} {d.model || ""}</label>)}</div></div>
    <p className="faint">{ok ? "Se borrará todo lo que haya en los discos elegidos." : `Elige al menos ${MIN[level]} discos.`} RAID no reemplaza las copias de seguridad.</p>
  </Modal>;
}

/* ================= Compartidos ================= */
function Compartidos() {
  const [sh, reload] = useOp("compartidos"), [ses] = useOp("sesiones"), [vols] = useOp("volumenes"), [us] = useOp("usuarios");
  const [edit, setEdit] = useState(null);
  return <div className="alm-stack">
    <div className="alm-actions"><button className="tb-btn primary" onClick={() => setEdit({})} disabled={!vols.data?.length}><Ic name="add" size={17} /> Compartir una carpeta</button></div>
    <Loading st={sh}>{!sh.data?.length ? <p className="faint">Nada compartido todavía. Las carpetas compartidas se abren desde Windows (\\servidor\nombre), macOS (smb://servidor/nombre) y por SFTP.</p> :
      <div className="alm-cards">{sh.data.map(s => <div key={s.name} className="alm-card">
        <div className="alm-card-h"><Ic name="folder_shared" size={20} /><b>{s.name}</b><span className="faint">{s.volume}/{s.folder}</span></div>
        {s.comment && <span>{s.comment}</span>}
        <span className="faint">Leen: {s.read.join(", ") || "—"} · Escriben: {s.write.join(", ") || "—"}{s.recycle ? " · con papelera" : ""}</span>
        <div className="alm-actions"><button className="tb-btn" onClick={() => setEdit(s)}>Editar</button><button className="tb-btn danger" onClick={() => run("smb.borrar", { nombre: s.name }, "Ya no se comparte", reload)}>Dejar de compartir</button></div>
      </div>)}</div>}</Loading>
    <section><h3>Conectados ahora</h3>
      <Loading st={ses}>{!ses.data?.sessions?.length ? <p className="faint">Nadie conectado.</p> : <table className="alm-table"><thead><tr><th>Usuario</th><th>Equipo</th><th>Protocolo</th><th>Cifrado</th></tr></thead>
        <tbody>{ses.data.sessions.map(s => <tr key={s.id}><td>{s.user}</td><td>{s.machine}</td><td>{s.protocol}</td><td>{s.encrypted ? "Sí" : "No"}</td></tr>)}</tbody></table>}</Loading>
    </section>
    {edit && <FormShare s={edit} vols={vols.data || []} who={us.data} onClose={() => setEdit(null)} done={reload} />}
  </div>;
}
function FormShare({ s, vols, who, onClose, done }) {
  const [f, setF] = useState({ nombre: s.name || "", volumen: s.volume || vols[0]?.name || "", carpeta: s.folder || "", comentario: s.comment || "", lectura: s.read || [], escritura: s.write || [], papelera: s.recycle ?? true });
  const subj = [...(who?.users || []).map(u => u.name), ...(who?.groups || []).map(g => "@" + g.name)];
  const cycle = (x) => setF(v => { const r = v.lectura.includes(x), w = v.escritura.includes(x); const lectura = v.lectura.filter(y => y !== x), escritura = v.escritura.filter(y => y !== x);
    return !r && !w ? { ...v, lectura: [...lectura, x], escritura } : r ? { ...v, lectura, escritura: [...escritura, x] } : { ...v, lectura, escritura }; });
  return <Modal title={s.name ? `Editar «${s.name}»` : "Compartir una carpeta"} icon="folder_shared" onClose={onClose} width={500} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button>
    <button className="tb-btn primary" disabled={!f.nombre || !f.volumen} onClick={() => { onClose(); run("smb.guardar", f, "Guardado", done); }}>Guardar</button></>}>
    <label className="field">Nombre en la red<input className="sc-input" value={f.nombre} disabled={!!s.name} maxLength={32} onChange={e => setF({ ...f, nombre: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} /></label>
    <div className="alm-two"><label className="field">Volumen<select className="sc-input" value={f.volumen} onChange={e => setF({ ...f, volumen: e.target.value })}>{vols.map(v => <option key={v.name}>{v.name}</option>)}</select></label>
      <label className="field">Carpeta<input className="sc-input" value={f.carpeta} placeholder="(raíz del volumen)" onChange={e => setF({ ...f, carpeta: e.target.value })} /></label></div>
    <label className="field">Descripción<input className="sc-input" value={f.comentario} maxLength={120} onChange={e => setF({ ...f, comentario: e.target.value })} /></label>
    <div className="field">Quién entra (toca para cambiar: sin acceso → lee → lee y escribe)<div className="alm-chips">{subj.map(x => { const st = f.escritura.includes(x) ? "w" : f.lectura.includes(x) ? "r" : ""; return <button key={x} className={"alm-chip " + st} onClick={() => cycle(x)}>{x.startsWith("@") ? <Ic name="group" size={15} /> : <Ic name="person" size={15} />}{x.replace(/^@/, "")}<em>{st === "w" ? "escribe" : st === "r" ? "lee" : ""}</em></button>; })}</div></div>
    <label className="alm-check"><input type="checkbox" checked={f.papelera} onChange={e => setF({ ...f, papelera: e.target.checked })} /> Papelera: lo que se borre desde la red va a .papelera</label>
  </Modal>;
}

/* ================= Usuarios ================= */
function Usuarios() {
  const [us, reload] = useOp("usuarios");
  const [nu, setNu] = useState(null), [pw, setPw] = useState(null), [ng, setNg] = useState("");
  return <div className="alm-stack">
    <div className="alm-actions"><button className="tb-btn primary" onClick={() => setNu({ usuario: "", nombre: "" })}><Ic name="person_add" size={17} /> Nuevo usuario</button>
      <input className="sc-input" style={{ maxWidth: 180 }} placeholder="nuevo grupo" value={ng} onChange={e => setNg(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
      {ng && <button className="tb-btn" onClick={() => run("grupo.crear", { grupo: ng }, "Grupo creado", () => { setNg(""); reload(); })}>Crear grupo</button>}</div>
    <p className="faint">Cuentas para entrar a las carpetas compartidas (SMB) y por SFTP. No pueden iniciar sesión en el equipo.</p>
    <Loading st={us}><table className="alm-table"><thead><tr><th>Usuario</th><th>Grupos</th><th>SFTP</th><th /></tr></thead><tbody>
      {us.data?.users.map(u => <tr key={u.name}><td><b>{u.name}</b>{u.fullName && u.fullName !== u.name && <span className="faint"> · {u.fullName}</span>}</td>
        <td><div className="alm-chips">{us.data.groups.filter(g => g.name !== "sotos-nas").map(g => { const on = u.groups.includes(g.name); return <button key={g.name} className={"alm-chip" + (on ? " w" : "")} onClick={() => run("grupo.miembro", { grupo: g.name, usuario: u.name, accion: on ? "quitar" : "agregar" }, "Listo", reload)}>{g.name}</button>; })}</div></td>
        <td><input type="checkbox" aria-label={"SFTP para " + u.name} checked={u.sftp} onChange={e => run("sftp.permitir", { usuario: u.name, activo: e.target.checked }, e.target.checked ? "SFTP activado" : "SFTP desactivado", reload)} /></td>
        <td className="alm-right"><button className="tb-btn" onClick={() => setPw(u.name)}>Clave…</button><button className="tb-btn icon danger" title="Eliminar" onClick={() => run("usuario.borrar", { usuario: u.name }, "Usuario eliminado", reload)}><Ic name="delete" size={17} /></button></td></tr>)}
    </tbody></table></Loading>
    {nu && <Modal title="Nuevo usuario del NAS" icon="person_add" onClose={() => setNu(null)} actions={<><button className="tb-btn" onClick={() => setNu(null)}>Cancelar</button><button className="tb-btn primary" disabled={!nu.usuario} onClick={() => { const n = nu; setNu(null); run("usuario.crear", n, "Usuario creado; ponle una clave", () => { reload(); setPw(n.usuario); }); }}>Crear</button></>}>
      <label className="field">Usuario<input className="sc-input" value={nu.usuario} maxLength={32} onChange={e => setNu({ ...nu, usuario: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} /></label>
      <label className="field">Nombre<input className="sc-input" value={nu.nombre} maxLength={60} onChange={e => setNu({ ...nu, nombre: e.target.value })} /></label>
    </Modal>}
    {pw && <FormPw user={pw} onClose={() => setPw(null)} />}
  </div>;
}
function FormPw({ user, onClose }) {
  const [a, setA] = useState(""), [b, setB] = useState("");
  const ok = a.length >= 10 && a === b && !/[\r\n:]/.test(a);
  return <Modal title={`Clave de ${user}`} icon="key" onClose={onClose} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" disabled={!ok} onClick={() => { onClose(); run("usuario.clave", { usuario: user, clave: a }, "Clave guardada"); }}>Guardar</button></>}>
    <label className="field">Nueva clave<input className="sc-input" type="password" autoComplete="new-password" value={a} onChange={e => setA(e.target.value)} /></label>
    <label className="field">Repítela<input className="sc-input" type="password" autoComplete="new-password" value={b} onChange={e => setB(e.target.value)} /></label>
    <p className="faint">{a && a.length < 10 ? "Mínimo 10 caracteres." : b && a !== b ? "No coinciden." : "Sirve para SMB y SFTP."}</p>
  </Modal>;
}

/* ================= Instantáneas ================= */
function Instantaneas() {
  const [vols] = useOp("volumenes"); const btr = (vols.data || []).filter(v => v.fstype === "btrfs");
  const [vol, setVol] = useState(""); useEffect(() => { if (!vol && btr[0]) setVol(btr[0].name); }, [btr.length]);
  const [snaps, reload] = useOp("instantaneas", { volumen: vol }, [vol]);
  const [cada, setCada] = useState("dia"), [keep, setKeep] = useState(14), [rest, setRest] = useState(null);
  if (vols.data && !btr.length) return <p className="faint alm-pad">Las instantáneas necesitan un volumen Btrfs. Formatea un disco como Btrfs o crea un pool en «RAID y pools».</p>;
  return <div className="alm-stack">
    <div className="alm-actions"><select className="sc-input" style={{ maxWidth: 200 }} value={vol} onChange={e => setVol(e.target.value)} aria-label="Volumen">{btr.map(v => <option key={v.name}>{v.name}</option>)}</select>
      <button className="tb-btn primary" onClick={() => run("instantanea.crear", { volumen: vol }, "Instantánea creada", reload)}><Ic name="add_a_photo" size={17} /> Tomar ahora</button></div>
    <div className="alm-card"><b>Automáticas</b><div className="alm-actions">
      <select className="sc-input" value={cada} onChange={e => setCada(e.target.value)} aria-label="Frecuencia"><option value="hora">Cada hora</option><option value="dia">Cada día</option><option value="semana">Cada semana</option><option value="nunca">Nunca</option></select>
      <label className="alm-inline">Conservar <input className="sc-input" type="number" min={1} max={500} value={keep} onChange={e => setKeep(e.target.value)} style={{ width: 80 }} /></label>
      <button className="tb-btn" onClick={() => run("instantanea.programar", { volumen: vol, cada, conservar: +keep }, "Programado")}>Guardar</button></div>
      <span className="faint">Una instantánea guarda cómo estaba todo en ese momento sin ocupar espacio extra (solo lo que cambia después).</span></div>
    <Loading st={snaps}>{!snaps.data?.length ? <p className="faint">Aún no hay instantáneas.</p> : <table className="alm-table"><thead><tr><th>Fecha</th><th /></tr></thead><tbody>
      {snaps.data.map(s => <tr key={s.id}><td>{s.name.replace("T", " ").replace(/-(\d\d)-(\d\d)$/, ":$1:$2")}</td><td className="alm-right">
        <button className="tb-btn" onClick={() => setRest(s.name)}>Recuperar…</button>
        <button className="tb-btn icon danger" title="Borrar" onClick={() => run("instantanea.borrar", { volumen: vol, instantanea: s.name }, "Instantánea borrada", reload)}><Ic name="delete" size={17} /></button></td></tr>)}
    </tbody></table>}</Loading>
    {rest && <FormRestore vol={vol} snap={rest} onClose={() => setRest(null)} />}
  </div>;
}
function FormRestore({ vol, snap, onClose }) {
  const [p, setP] = useState("");
  return <Modal title="Recuperar de una instantánea" icon="restore" onClose={onClose} width={440} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" disabled={!p} onClick={() => { onClose(); run("instantanea.restaurar", { volumen: vol, instantanea: snap, ruta: p }, "Recuperado", r => toast(`Quedó como «${r.restored}»`, { icon: "restore" })); }}>Recuperar</button></>}>
    <label className="field">Archivo o carpeta (dentro del volumen)<input className="sc-input" value={p} placeholder="familia/Fotos/2025" onChange={e => setP(e.target.value)} /></label>
    <p className="faint">Se recupera al lado del actual con «(restaurado …)» en el nombre: nunca se sobrescribe nada.</p>
  </Modal>;
}

/* ================= Copias ================= */
function Copias() {
  const [cp, reload] = useOp("copias"), [vols] = useOp("volumenes"), [est] = useOp("estado");
  const [dest, setDest] = useState(null), [prog, setProg] = useState(null);
  useEffect(() => { if (!cp.data?.running?.length) return; const t = setInterval(reload, 5000); return () => clearInterval(t); }, [cp.data?.running?.length]);
  return <div className="alm-stack">
    <div className="alm-actions"><button className="tb-btn primary" onClick={() => setDest({ tipo: "volumen" })}><Ic name="add" size={17} /> Destino</button></div>
    <p className="faint">Regla 3-2-1: tres copias, en dos medios distintos, una fuera de casa. Copia a otro volumen o a otro NAS por SSH; cada copia queda con fecha y lo que no cambió no ocupa de nuevo. Para la nube (S3) usa Administración → Copias.</p>
    <Loading st={cp}>{<>
      {cp.data?.running?.map(j => <div key={j.id} className="alm-card"><b><Ic name="sync" size={17} /> Copiando {j.volume} → {j.target}</b><span className="faint">Desde {fmtDate(j.started)}</span></div>)}
      <div className="alm-cards">{cp.data?.targets.map(t => <div key={t.name} className="alm-card">
        <div className="alm-card-h"><Ic name={t.type === "remoto" ? "lan" : "hard_drive"} size={20} /><b>{t.name}</b><span className="faint">{t.type === "remoto" ? `${t.user}@${t.host}:${t.path}` : `${t.volume}/${t.folder}`}</span></div>
        <div className="alm-actions"><button className="tb-btn" onClick={() => setProg({ destino: t.name, now: true })}>Copiar ahora…</button><button className="tb-btn" onClick={() => setProg({ destino: t.name })}>Programar…</button></div>
      </div>)}</div>
      {!!cp.data?.history.length && <table className="alm-table"><thead><tr><th>Copia</th><th>Destino</th><th>Resultado</th></tr></thead><tbody>
        {cp.data.history.slice(0, 30).map(h => <tr key={h.target + h.name}><td>{fmtDate(h.started)}</td><td>{h.volume} → {h.target}</td><td>{h.ok ? "Bien" : <span className="alm-health falla">{h.error || "Falló"}</span>}</td></tr>)}</tbody></table>}
    </>}</Loading>
    {dest && <FormDest d={dest} vols={vols.data || []} sshKey={est.data?.sshKey} onClose={() => setDest(null)} done={reload} />}
    {prog && <FormProg p={prog} vols={vols.data || []} onClose={() => setProg(null)} done={reload} />}
  </div>;
}
function FormDest({ d, vols, sshKey, onClose, done }) {
  const [f, setF] = useState({ nombre: "", tipo: d.tipo, volumen: vols[0]?.name || "", carpeta: "copias", host: "", usuario: "", ruta: "/srv/copias", clavePublicaHost: "" });
  return <Modal title="Nuevo destino de copias" icon="backup" onClose={onClose} width={500} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" disabled={!f.nombre} onClick={() => { onClose(); run("copia.destino", f, "Destino guardado", done); }}>Guardar</button></>}>
    <label className="field">Nombre<input className="sc-input" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} /></label>
    <label className="field">Dónde<select className="sc-input" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="volumen">Otro volumen de este equipo</option><option value="remoto">Otro NAS o servidor (SSH)</option></select></label>
    {f.tipo === "volumen" ? <div className="alm-two"><label className="field">Volumen<select className="sc-input" value={f.volumen} onChange={e => setF({ ...f, volumen: e.target.value })}>{vols.map(v => <option key={v.name}>{v.name}</option>)}</select></label>
      <label className="field">Carpeta<input className="sc-input" value={f.carpeta} onChange={e => setF({ ...f, carpeta: e.target.value })} /></label></div> : <>
      <div className="alm-two"><label className="field">Servidor<input className="sc-input" value={f.host} placeholder="nas2.casa" onChange={e => setF({ ...f, host: e.target.value.trim() })} /></label>
        <label className="field">Usuario<input className="sc-input" value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value.trim() })} /></label></div>
      <label className="field">Carpeta en el destino<input className="sc-input" value={f.ruta} onChange={e => setF({ ...f, ruta: e.target.value.trim() })} /></label>
      <label className="field">Clave pública del servidor de destino<input className="sc-input" value={f.clavePublicaHost} placeholder="ssh-ed25519 AAAA…  (sale de: ssh-keyscan -t ed25519 servidor)" onChange={e => setF({ ...f, clavePublicaHost: e.target.value })} /></label>
      {sshKey && <div className="field">Autoriza esta clave en el destino (~/.ssh/authorized_keys)<textarea className="sc-input alm-key" readOnly value={sshKey} onFocus={e => e.target.select()} /></div>}
    </>}
  </Modal>;
}
function FormProg({ p, vols, onClose, done }) {
  const [f, setF] = useState({ origen: vols[0]?.name || "", carpeta: "", destino: p.destino, cada: "dia", conservar: 14 });
  const go = () => { onClose(); p.now ? run("copia.ejecutar", f, "Copia en marcha", done) : run("copia.programar", f, "Programado", done); };
  return <Modal title={p.now ? `Copiar a ${p.destino}` : `Programar copias a ${p.destino}`} icon="schedule" onClose={onClose} width={440} actions={<><button className="tb-btn" onClick={onClose}>Cancelar</button><button className="tb-btn primary" onClick={go}>{p.now ? "Copiar" : "Guardar"}</button></>}>
    <div className="alm-two"><label className="field">Volumen<select className="sc-input" value={f.origen} onChange={e => setF({ ...f, origen: e.target.value })}>{vols.map(v => <option key={v.name}>{v.name}</option>)}</select></label>
      <label className="field">Carpeta<input className="sc-input" value={f.carpeta} placeholder="(todo)" onChange={e => setF({ ...f, carpeta: e.target.value })} /></label></div>
    {!p.now && <div className="alm-two"><label className="field">Frecuencia<select className="sc-input" value={f.cada} onChange={e => setF({ ...f, cada: e.target.value })}><option value="hora">Cada hora</option><option value="dia">Cada día</option><option value="semana">Cada semana</option><option value="nunca">Nunca</option></select></label>
      <label className="field">Conservar<input className="sc-input" type="number" min={1} max={365} value={f.conservar} onChange={e => setF({ ...f, conservar: +e.target.value })} /></label></div>}
  </Modal>;
}

/* ================= Registro ================= */
function Registro() {
  const [a] = useOp("auditoria", { n: 300 });
  return <Loading st={a}>{a.data && <div className="alm-stack">
    <div className={a.data.chain.ok ? "alm-ok" : "admin-warn"}><Ic name={a.data.chain.ok ? "verified_user" : "gpp_bad"} size={20} /> {a.data.chain.ok ? `Registro íntegro: ${a.data.chain.n} operaciones, ninguna alterada.` : `¡El registro fue alterado! ${a.data.chain.error}`}</div>
    <table className="alm-table"><thead><tr><th>Cuándo</th><th>Quién</th><th>Operación</th><th>Resultado</th></tr></thead><tbody>
      {a.data.entries.map(e => <tr key={e.hash}><td>{fmtDate(Date.parse(e.t))}</td><td>{e.quien}</td><td><code>{e.op}</code> <span className="faint">{Object.entries(e.args).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? "…" : v}`).join(" · ")}</span></td><td>{e.ok ? "Bien" : <span className="alm-health falla" title={e.detalle}>{e.detalle || "Error"}</span>}</td></tr>)}
    </tbody></table></div>}</Loading>;
}

/* ================= aplicación ================= */
export function AlmacenApp() {
  const [tab, setTab] = useState("resumen"), [info, setInfo] = useState(null), [conf, setConf] = useState(null), [txt, setTxt] = useState("");
  useEffect(() => { api("GET", "almacen").then(setInfo, e => setInfo({ error: e.message })); }, []);
  useEffect(() => { askConfirm = (c) => new Promise(res => { setTxt(""); setConf({ ...c, res }); }); return () => { askConfirm = null; }; }, []);
  const close = (v) => { conf?.res(v); setConf(null); };
  const Body = { resumen: Resumen, discos: Discos, raid: Raid, compartidos: Compartidos, usuarios: Usuarios, instantaneas: Instantaneas, copias: Copias, registro: Registro }[tab];
  return <div className="alm-wrap"><div className="alm">
    <nav className="alm-nav" aria-label="Secciones">{TABS.map(t => <button key={t.id} className={tab === t.id ? "on" : ""} aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}><Ic name={t.icon} size={19} /><span>{t.label}</span></button>)}</nav>
    <main className="alm-main">
      {!info ? <p className="faint alm-pad">Conectando con el motor…</p> : !info.ok ? <div className="alm-pad alm-off">
        <Ic name="hard_drive" size={40} /><h3>El motor de almacenamiento no está activo</h3>
        <p>{info.error || "No se encontró el motor en este servidor."}</p>
        <p className="faint">Se instala en Debian 13 o en una Raspberry Pi (Raspberry Pi OS de 64 bits) con <code>sudo storage/instalar.sh</code>. Corre aparte, con sus propios permisos, y Sotos le habla por un socket local.</p>
      </div> : <Body go={setTab} />}
    </main>
    {conf && <Modal title="Confirma la operación" icon="warning" onClose={() => close(null)} width={440} actions={<><button className="tb-btn" onClick={() => close(null)}>Cancelar</button>
      <button className="tb-btn danger" disabled={txt !== conf.escribir} onClick={() => close(txt)}>Confirmar</button></>}>
      <p>{conf.resumen}</p>
      <label className="field">Para confirmar escribe <b>{conf.escribir}</b><input className="sc-input" autoFocus value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === "Enter" && txt === conf.escribir && close(txt)} /></label>
    </Modal>}
  </div></div>;
}
