/* ============================================================
   Sotos Storage Engine — lectores (convierten la salida de las herramientas de Linux en datos)
   lsblk -J, findmnt -J, smartctl -j, /proc/mdstat, mdadm --detail --export, btrfs, smbstatus -j.
   Funciones puras: se prueban con las muestras de storage/muestras.
   © 2026 Sebastian Sotomontes
   ============================================================ */

/** lsblk -J -b -O → lista plana de dispositivos con su disco padre */
export function parseLsblk(text) {
  const root = JSON.parse(text);
  const out = [];
  const walk = (d, parent) => {
    const mps = (d.mountpoints || [d.mountpoint]).filter(Boolean);
    const dev = {
      name: d.name, path: d.path || "/dev/" + d.name, type: d.type, size: Number(d.size) || 0,
      model: (d.model || "").trim() || null, serial: (d.serial || "").trim() || null, vendor: (d.vendor || "").trim() || null,
      rota: d.rota === true || d.rota === "1" || d.rota === 1, tran: d.tran || null, removable: d.rm === true || d.rm === "1" || d.rm === 1,
      fstype: d.fstype || null, label: d.label || null, uuid: d.uuid || null, mountpoints: mps,
      parent: parent?.path || null, children: (d.children || []).map(c => c.path || "/dev/" + c.name),
    };
    out.push(dev);
    (d.children || []).forEach(c => walk(c, dev));
  };
  (root.blockdevices || []).forEach(d => walk(d, null));
  return out;
}

/** findmnt -J -b -l → montajes */
export function parseFindmnt(text) {
  const r = JSON.parse(text);
  return (r.filesystems || []).map(f => ({ target: f.target, source: f.source, fstype: f.fstype, size: Number(f.size) || 0, used: Number(f.used) || 0, avail: Number(f.avail) || 0, options: f.options || "" }));
}

/** smartctl -j -a → salud resumida (ATA y NVMe) */
export function parseSmart(text) {
  const s = JSON.parse(text);
  const attrs = Object.fromEntries((s.ata_smart_attributes?.table || []).map(a => [a.id, Number(a.raw?.value) || 0]));
  const nv = s.nvme_smart_health_information_log;
  const realloc = attrs[5] ?? 0, pending = attrs[197] ?? 0, uncorrectable = attrs[198] ?? 0;
  const problems = [];
  if (s.smart_status && s.smart_status.passed === false) problems.push("El disco reporta falla inminente (SMART)");
  if (realloc > 0) problems.push(`${realloc} sectores reasignados`);
  if (pending > 0) problems.push(`${pending} sectores pendientes`);
  if (uncorrectable > 0) problems.push(`${uncorrectable} sectores ilegibles`);
  if (nv?.critical_warning) problems.push("Aviso crítico del NVMe");
  if (nv?.media_errors > 0) problems.push(`${nv.media_errors} errores de medio`);
  if (nv?.percentage_used >= 90) problems.push(`Desgaste del ${nv.percentage_used} %`);
  const temp = s.temperature?.current ?? nv?.temperature ?? null;
  return {
    model: s.model_name || s.model_family || null, serial: s.serial_number || null, firmware: s.firmware_version || null,
    capacity: s.user_capacity?.bytes || s.nvme_total_capacity || null,
    passed: s.smart_status ? s.smart_status.passed !== false : null,
    temperature: temp, hours: s.power_on_time?.hours ?? nv?.power_on_hours ?? null,
    reallocated: realloc, pending, uncorrectable, wear: nv?.percentage_used ?? null,
    health: problems.length ? (s.smart_status?.passed === false || uncorrectable > 0 ? "falla" : "atencion") : "bien",
    problems,
  };
}

/** /proc/mdstat → arreglos RAID con estado y avance de reconstrucción */
export function parseMdstat(text) {
  const arrays = [];
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^(md\d+)\s*:\s*(active|inactive)(?:\s+\((?:auto-)?read-only\))?\s*(raid\d+|linear)?\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const members = [...m[4].matchAll(/(\w+)\[(\d+)\](\((F|S)\))?/g)].map(x => ({ dev: "/dev/" + x[1], slot: +x[2], failed: x[4] === "F", spare: x[4] === "S" }));
    const a = { name: m[1], path: "/dev/" + m[1], active: m[2] === "active", level: m[3] || null, members, total: null, working: null, map: null, sync: null };
    for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j++) {
      const st = /\[(\d+)\/(\d+)\]\s+\[([U_]+)\]/.exec(lines[j]);
      if (st) { a.total = +st[1]; a.working = +st[2]; a.map = st[3]; }
      const sy = /(resync|recovery|reshape|check|repair)\s*=\s*([\d.]+)%.*?finish=([\d.]+)min/.exec(lines[j]);
      if (sy) a.sync = { action: sy[1], percent: +sy[2], minutesLeft: +sy[3] };
    }
    a.degraded = a.total != null && a.working < a.total;
    a.state = !a.active ? "inactivo" : a.degraded ? (a.sync ? "reconstruyendo" : "degradado") : a.sync ? "sincronizando" : "bien";
    arrays.push(a);
  }
  return arrays;
}

/** mdadm --detail --export /dev/mdX → clave=valor */
export function parseMdadmExport(text) {
  return Object.fromEntries(String(text).split(/\r?\n/).filter(l => l.includes("=")).map(l => { const k = l.indexOf("="); return [l.slice(0, k).trim(), l.slice(k + 1).trim()]; }));
}

/** btrfs filesystem show --raw → pools Btrfs */
export function parseBtrfsShow(text) {
  const pools = []; let cur = null;
  for (const l of String(text).split(/\r?\n/)) {
    const h = /^Label:\s*(?:'([^']*)'|none)\s+uuid:\s*([0-9a-f-]+)/i.exec(l);
    if (h) { cur = { label: h[1] || null, uuid: h[2], devices: [], used: 0 }; pools.push(cur); continue; }
    if (!cur) continue;
    const t = /Total devices\s+(\d+)\s+FS bytes used\s+(\d+)/.exec(l); if (t) { cur.total = +t[1]; cur.used = +t[2]; }
    const d = /devid\s+(\d+)\s+size\s+(\d+)\s+used\s+(\d+)\s+path\s+(\S+)/.exec(l); if (d) cur.devices.push({ id: +d[1], size: +d[2], used: +d[3], path: d[4] });
    if (/\*\*\*\s*Some devices missing/i.test(l)) cur.missing = true;
  }
  return pools.map(p => ({ ...p, size: p.devices.reduce((s, d) => s + d.size, 0), degraded: !!p.missing || (p.total != null && p.devices.length < p.total) }));
}

/** btrfs device stats → errores por dispositivo */
export function parseBtrfsStats(text) {
  const out = {};
  for (const l of String(text).split(/\r?\n/)) {
    const m = /^\[([^\]]+)\]\.(\w+)\s+(\d+)/.exec(l.trim()); if (!m) continue;
    (out[m[1]] ||= {})[m[2]] = +m[3];
  }
  return Object.entries(out).map(([dev, c]) => ({ dev, ...c, errors: Object.values(c).reduce((s, v) => s + v, 0) }));
}

/** btrfs subvolume list -o --sort=-gen → instantáneas (rutas relativas al volumen) */
export function parseSubvolumes(text) {
  return String(text).split(/\r?\n/).map(l => /ID\s+(\d+).*?path\s+(.+)$/.exec(l)).filter(Boolean).map(m => ({ id: +m[1], path: m[2].trim() }));
}

/** smbstatus -j → sesiones y carpetas abiertas */
export function parseSmbstatus(text) {
  const s = JSON.parse(text);
  const sessions = Object.values(s.sessions || {}).map(x => ({ id: x.session_id, user: x.username, machine: x.remote_machine || x.hostname, protocol: x.session_dialect || null, encrypted: !!(x.encryption && x.encryption.cipher && x.encryption.cipher !== "-") }));
  const shares = Object.values(s.tcons || {}).map(x => ({ share: x.service, machine: x.machine, since: x.connected_at || null, session: x.session_id }));
  return { sessions, shares };
}

/** getfacl -c -p → entradas */
export function parseGetfacl(text) {
  return String(text).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#")).map(l => {
    const d = l.startsWith("default:"); const [type, name, perms] = (d ? l.slice(8) : l).split(":");
    return { default: d, type, name: name || null, perms };
  });
}
