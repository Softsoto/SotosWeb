/* ============================================================
   Sotos OS — Terminal (sotos-sh 3) sobre el sistema de archivos real
   Encadena comandos con ; && ||, tuberías |, redirección > >> < , comodines * ? y ~.
   Cada comando lee una entrada (stdin) y escribe una salida (stdout) de texto.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { APPS, APP_BY_ID } from "./data.jsx";
import * as vfs from "./vfs.js";
import { ROOT, fmtSize } from "./vfs.js";
const { useState, useRef, useEffect } = React;

const HELP = `Comandos de sotos-sh:
 Moverse     cd [ruta|-|~]   pwd   ls [-l -a -h -R] [ruta…]   tree [ruta]
 Carpetas    mkdir [-p] <ruta…>   rmdir <carpeta…>
 Archivos    touch <arch…>   cat <arch…>   head/tail [-n N]   wc [-l -w -c]
             cp [-r] <origen…> <destino>   mv <origen…> <destino>   rename <ruta> <nombre>
             rm [-r] [-f] <ruta…>  (van a la papelera)   trash   restore <nombre>
             stat <ruta>   file <ruta>   du [-h] [ruta]   find [ruta] [-name patrón] [-type f|d]
 Texto       echo   grep [-i -n -v -c] <patrón> [arch…]   sort [-r -n -u]   uniq [-c]
             cut -d <sep> -f <n>   tr <de> <a>   rev   nl   seq <a> [b]   basename   dirname
 Comprimir   zip <destino.zip> <ruta…>   unzip [-l] <comprimido> [carpeta]  (zip, 7z, rar, tar, gz, iso…)
 Sotos       open <arch|app>   download <ruta>   apps   history   date   whoami   neofetch
             clear   help   alias nombre='comando'   unalias nombre
 Combinar    a ; b   a && b   a || b   a | b   a > f   a >> f   a < f   *.txt  ~/Documentos
Atajos: ↑/↓ historial · Tab autocompleta · Ctrl+L limpia · Ctrl+C cancela la línea`;

const CMDS = ["ls", "dir", "cd", "pwd", "tree", "mkdir", "rmdir", "touch", "cat", "head", "tail", "wc", "echo", "cp", "mv", "rename", "rm", "del", "trash", "restore", "stat", "file", "du", "find", "grep", "sort", "uniq", "cut", "tr", "rev", "nl", "seq", "basename", "dirname", "zip", "unzip", "open", "start", "download", "apps", "history", "clear", "help", "neofetch", "date", "whoami", "alias", "unalias", "true", "false"];

import { tokenize, parse, globRe, hasGlob } from "./sh-parse.js";

function TerminalApp({ openApp, openItem, profile }) {
  const [lines, setLines] = useState([{ t: "out", v: "Sotos Shell 3 — escribe 'help' para ver los comandos." }]);
  const [cmd, setCmd] = useState("");
  const [cwd, setCwd] = useState(ROOT);
  const [hist, setHist] = useState(() => { try { return JSON.parse(localStorage.getItem("sotos_sh_hist")) || []; } catch { return []; } });
  const hi = useRef(-1);
  const queue = useRef(Promise.resolve()); // comandos en orden, aunque sean asíncronos
  const cwdRef = useRef(ROOT), prevCwd = useRef(ROOT), lastCode = useRef(0);
  const aliases = useRef((() => { try { return JSON.parse(localStorage.getItem("sotos_sh_alias")) || { ll: "ls -l", la: "ls -a" }; } catch { return { ll: "ls -l", la: "ls -a" }; } })());
  const scroller = useRef(null), input = useRef(null);
  useEffect(() => { scroller.current?.scrollTo(0, 9e9); }, [lines]);
  useEffect(() => { try { localStorage.setItem("sotos_sh_hist", JSON.stringify(hist.slice(-200))); } catch {} }, [hist]);

  const user = (profile?.name || "invitado").toLowerCase().split(" ")[0].normalize("NFD").replace(/[^\w]/g, "") || "invitado";
  const pathLabel = (id) => id === ROOT ? "~" : "~" + vfs.pathString(id);
  // el prompt de las líneas viejas guarda el texto de su momento (la carpeta pudo cambiar de nombre o borrarse)
  const prompt = (label) => <><span className="t-user">{user}@sotos</span>:<span className="t-path">{label}</span>$ </>;

  const run = async (raw) => {
    if (!vfs.node(cwdRef.current)) cwdRef.current = ROOT; // la carpeta actual ya no existe
    const out = [{ t: "in", v: raw, label: pathLabel(cwdRef.current) }];
    if (raw.trim()) setHist(h => h[h.length - 1] === raw ? h : [...h, raw]);
    hi.current = -1;
    let cleared = false;
    try {
      const env = { "?": "\u0000?\u0000", HOME: "/", USER: user, PWD: cwdRef.current === ROOT ? "/" : vfs.pathString(cwdRef.current), SHELL: "sotos-sh" };
      let seq; try { seq = parse(tokenize(raw, env)); } catch (e) { out.push({ t: "err", v: "sotos-sh: " + e.message }); seq = []; lastCode.current = 2; }
      let last = 0;
      for (let k = 0; k < seq.length; k++) {
        const prevThen = k ? seq[k - 1].then : ";";
        if ((prevThen === "&&" && last !== 0) || (prevThen === "||" && last === 0)) continue;
        let stdin = null;
        for (let j = 0; j < seq[k].pipeline.length; j++) {
          const c = seq[k].pipeline[j], isLast = j === seq[k].pipeline.length - 1;
          const r = await exec(c, stdin);
          if (isLast) lastCode.current = r.code;
          if (r.clear) { cleared = true; out.length = 0; }
          r.err.forEach(v => out.push({ t: "err", v }));
          last = r.code;
          if (c.out) { // redirección a archivo
            const ok = await writeTo(c.out, r.out, c.append);
            if (ok !== true) { out.push({ t: "err", v: ok }); last = 1; }
            stdin = "";
          } else if (isLast) { if (r.out) out.push({ t: r.dim ? "dim" : "out", v: r.out.replace(/\n$/, "") }); }
          else stdin = r.out;
        }
        lastCode.current = last;
      }
    } catch (e) { out.push({ t: "err", v: "sotos-sh: " + e.message }); }
    setCwd(cwdRef.current);
    setLines(l => cleared ? out.filter(x => x.t !== "in") : [...l, ...out].slice(-1000));
  };

  /** escribe (o añade) texto en un archivo, creándolo si no existe */
  const writeTo = async (target, text, append) => {
    const cwd = cwdRef.current; let f = vfs.resolve(expandHome(target), cwd);
    if (f && f.type === "folder") return `sotos-sh: ${target}: es una carpeta`;
    if (!f) { const { parent, name } = splitPath(target); if (!parent || parent.type !== "folder") return `sotos-sh: ${target}: la carpeta no existe`; f = vfs.node(await vfs.create(parent.id, name, "")); }
    const prev = append ? await vfs.readText(f.id) : "";
    await vfs.write(f.id, prev + (text || ""));
    return true;
  };
  const expandHome = (p) => p === "~" ? "/" : p.startsWith("~/") ? p.slice(1) : p;
  const splitPath = (p) => { p = expandHome(p).replace(/\/+$/, ""); const i = p.lastIndexOf("/"); return { parent: i >= 0 ? vfs.resolve(p.slice(0, i) || "/", cwdRef.current) : vfs.node(cwdRef.current), name: p.slice(i + 1) }; };
  const show = (n) => n.id === ROOT ? "/" : vfs.pathString(n.id);

  /** comodines: "*.txt", "Docs/*.md" → las rutas que coinciden (si nada coincide, queda el texto tal cual) */
  const expandArgs = (argv) => argv.flatMap(t => {
    if (t.quoted) return [t.w];
    const w = expandHome(t.w);
    if (!hasGlob(w)) return [w];
    const i = w.lastIndexOf("/"), dirP = i >= 0 ? w.slice(0, i + 1) : "", pat = w.slice(i + 1);
    const dir = vfs.resolve(dirP || ".", cwdRef.current);
    if (!dir?.children || hasGlob(dirP)) return [w];
    const re = globRe(pat);
    const hits = dir.children.filter(c => re.test(c.name) && (pat.startsWith(".") || !c.name.startsWith("."))).map(c => dirP + c.name).sort((a, b) => a.localeCompare(b, "es"));
    return hits.length ? hits : [w];
  });

  /** ejecuta un comando: devuelve { out, err[], code } */
  const exec = async (c, stdinIn) => {
    c = { ...c, argv: c.argv.map(t => t.w.includes("\u0000?\u0000") ? { ...t, w: t.w.split("\u0000?\u0000").join(String(lastCode.current)) } : t) }; // $? = código del comando anterior
    let [name, ...rest] = c.argv.map(t => t.w);
    if (aliases.current[name] && !c.argv[0].quoted) { const extra = tokenize(aliases.current[name], { USER: user, HOME: "/" }).filter(t => t.w !== undefined); c = { ...c, argv: [...extra, ...c.argv.slice(1)] }; [name, ...rest] = c.argv.map(t => t.w); }
    const args = expandArgs(c.argv.slice(1));
    const R = { out: "", err: [], code: 0 };
    const print = (s) => { R.out += s + "\n"; };
    const err = (s) => { R.err.push(`${name}: ${s}`); R.code = 1; };
    // opciones: -abc → a, b, c; -n 5 se lee aparte
    const flags = new Set(), pos = [];
    const VALUED = { head: ["-n"], tail: ["-n"], cut: ["-d", "-f"], find: ["-name", "-type"] }[name] || [];
    for (let i = 0; i < args.length; i++) { const a = args[i]; if (VALUED.includes(a)) { pos.push(a, args[++i]); continue; } if (/^-[a-zA-Z]+$/.test(a) && name !== "echo" || (name === "echo" && a === "-n" && !pos.length)) [...a.slice(1)].forEach(f => flags.add(f)); else pos.push(a); }
    const opt = (o) => { const i = pos.indexOf(o); if (i < 0) return null; const v = pos[i + 1]; pos.splice(i, 2); return v; };
    const at = (p) => vfs.resolve(p || ".", cwdRef.current);
    const need = (p) => { const n = at(p); if (!n) err(`${p}: no existe el archivo o la carpeta`); return n; };
    let stdin = stdinIn;
    if (c.in) { const f = need(expandHome(c.in)); if (!f) return R; if (f.type === "folder") { err(`${c.in}: es una carpeta`); return R; } stdin = await vfs.readText(f.id); }
    // texto de entrada: archivos nombrados o, si no hay, lo que llega por la tubería
    const inputText = async (files) => {
      if (!files.length) return stdin ?? "";
      let t = ""; for (const p of files) { const n = need(p); if (!n) continue; if (n.type === "folder") { err(`${p}: es una carpeta`); continue; } if (!vfs.isText(n) && n.type !== "file" && n.type !== "code") { err(`${n.name}: archivo binario (${n.type}); usa 'open'`); continue; } t += await vfs.readText(n.id); }
      return t;
    };
    const linesOf = (t) => { const ls = t.split("\n"); if (ls[ls.length - 1] === "") ls.pop(); return ls; };
    try {
      switch (name) {
        case "help": print(HELP); break;
        case "clear": return { ...R, clear: true };
        case "true": break;
        case "false": R.code = 1; break;
        case "pwd": print(cwdRef.current === ROOT ? "/" : vfs.pathString(cwdRef.current)); break;
        case "whoami": print(user); break;
        case "date": print(new Date().toLocaleString("es-ES", { dateStyle: "full", timeStyle: "medium" })); break;
        case "history": hist.forEach((h, i) => print(String(i + 1).padStart(4) + "  " + h)); break;
        case "apps": print(APPS.filter(a => a.id !== "web" && !a.hidden).map(a => a.id.padEnd(12) + a.name).join("\n")); break;
        case "alias": {
          if (!pos.length) { Object.entries(aliases.current).forEach(([k, v]) => print(`alias ${k}='${v}'`)); break; }
          for (const a of pos) { const m = /^([\w.-]+)=(.*)$/s.exec(a); if (!m) { err(`uso: alias nombre='comando'`); continue; } aliases.current = { ...aliases.current, [m[1]]: m[2] }; }
          try { localStorage.setItem("sotos_sh_alias", JSON.stringify(aliases.current)); } catch {} break;
        }
        case "unalias": { const a = { ...aliases.current }; pos.forEach(k => delete a[k]); aliases.current = a; try { localStorage.setItem("sotos_sh_alias", JSON.stringify(a)); } catch {} break; }
        case "cd": {
          const p = pos[0];
          if (p === "-") { const prev = prevCwd.current; prevCwd.current = cwdRef.current; cwdRef.current = vfs.node(prev) ? prev : ROOT; print(show(vfs.node(cwdRef.current))); break; }
          const n = p ? need(p) : vfs.getState().root; if (!n) break;
          if (n.type !== "folder") { err(`${p}: no es una carpeta`); break; }
          prevCwd.current = cwdRef.current; cwdRef.current = n.id; break;
        }
        case "ls": case "dir": {
          const targets = pos.length ? pos : ["."];
          const human = flags.has("h") || flags.has("l");
          const fmt = (c) => {
            const shown = c.name + (c.type === "folder" ? "/" : "");
            if (!flags.has("l")) return shown;
            return `${c.type === "folder" ? "d" : "-"}  ${(c.type === "folder" ? `${(c.children || []).length} el.` : human ? fmtSize(c.size) : String(c.size || 0)).padStart(10)}  ${new Date(c.mtime || 0).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" }).padEnd(17)}  ${shown}`;
          };
          const list = (n, label) => {
            const kids = n.type === "folder" ? [...(n.children || [])].filter(c => flags.has("a") || !c.name.startsWith(".")).sort((a, b) => (b.type === "folder") - (a.type === "folder") || a.name.localeCompare(b.name, "es")) : [n];
            if (label) print(label + ":");
            if (flags.has("l")) kids.forEach(k => print(fmt(k))); else if (kids.length) print(kids.map(fmt).join("    ")); else if (!label) R.dim = true, print("(vacío)");
            if (flags.has("R")) kids.filter(k => k.type === "folder").forEach(k => { print(""); list(k, show(k)); });
          };
          targets.forEach((p, i) => { const n = need(p); if (!n) return; if (targets.length > 1 && n.type === "folder") { if (i) print(""); list(n, p); } else list(n); });
          break;
        }
        case "tree": {
          const n = need(pos[0]); if (!n) break;
          let count = 0, dirs = 0, files = 0;
          const go = (x, pre) => (x.children || []).forEach((c, i, arr) => { if (count++ > 2000) return; c.children ? dirs++ : files++; const last = i === arr.length - 1; print(pre + (last ? "└── " : "├── ") + c.name + (c.type === "folder" ? "/" : "")); if (c.children) go(c, pre + (last ? "    " : "│   ")); });
          print(n.id === ROOT ? "." : n.name); go(n, "");
          print(`\n${dirs} carpeta(s), ${files} archivo(s)`); break;
        }
        case "mkdir": {
          if (!pos.length) { err("falta el nombre"); break; }
          for (const p of pos) {
            const parts = expandHome(p).split("/").filter(Boolean);
            let cur = p.startsWith("/") || p.startsWith("~") ? vfs.getState().root : vfs.node(cwdRef.current);
            for (let i = 0; i < parts.length; i++) {
              const part = parts[i], lastPart = i === parts.length - 1;
              if (part === ".") continue; if (part === "..") { cur = vfs.parentOf(cur.id) || cur; continue; }
              const found = (cur.children || []).find(x => x.name.toLowerCase() === part.toLowerCase());
              if (found) {
                if (found.type !== "folder") { err(`${p}: «${part}» es un archivo`); cur = null; break; }
                if (lastPart && !flags.has("p")) { err(`${p}: ya existe`); cur = null; break; }
                cur = found; continue;
              }
              if (!lastPart && !flags.has("p")) { err(`${p}: la carpeta «${part}» no existe (usa mkdir -p)`); cur = null; break; }
              cur = vfs.node(vfs.mkdir(cur.id, part));
            }
          }
          break;
        }
        case "rmdir": for (const p of pos) { const n = need(p); if (!n) continue; if (n.type !== "folder") err(`${p}: no es una carpeta`); else if ((n.children || []).length) err(`${p}: la carpeta no está vacía (usa rm -r)`); else vfs.trash([n.id]); } break;
        case "touch": for (const p of pos) { const n = at(p); if (n) { if (n.type !== "folder") await vfs.write(n.id, await vfs.read(n.id)); continue; } const { parent, name: nm } = splitPath(p); if (!parent) err(`${p}: la carpeta no existe`); else await vfs.create(parent.id, nm, ""); } break;
        case "cat": { R.out = await inputText(pos); if (flags.has("n")) R.out = linesOf(R.out).map((l, i) => String(i + 1).padStart(6) + "  " + l).join("\n") + "\n"; break; }
        case "head": case "tail": {
          const short = pos.findIndex(p => /^-\d+$/.test(p)); const sn = short >= 0 ? pos.splice(short, 1)[0].slice(1) : null; // head -5
          const n = Number(opt("-n") ?? sn ?? 10) || 10; const ls = linesOf(await inputText(pos));
          R.out = (name === "head" ? ls.slice(0, n) : ls.slice(-n)).join("\n") + (ls.length ? "\n" : ""); break;
        }
        case "wc": {
          const any = flags.has("l") || flags.has("w") || flags.has("c"); const tot = [0, 0, 0];
          const row = (t, label) => { const v = [linesOf(t).length, t.trim() ? t.trim().split(/\s+/).length : 0, new Blob([t]).size]; v.forEach((x, i) => tot[i] += x); print([0, 1, 2].filter(i => !any || flags.has("lwc"[i])).map(i => String(v[i]).padStart(7)).join(" ") + (label ? " " + label : "")); };
          if (!pos.length) row(stdin ?? "", "");
          else { for (const p of pos) row(await inputText([p]), p); if (pos.length > 1) print([0, 1, 2].filter(i => !any || flags.has("lwc"[i])).map(i => String(tot[i]).padStart(7)).join(" ") + " total"); }
          break;
        }
        case "echo": print(pos.join(" ").replace(/\\n/g, "\n")); if (flags.has("n")) R.out = R.out.replace(/\n$/, ""); break;
        case "seq": { const a = Number(pos[0]) || 1, b = pos.length > 1 ? Number(pos[1]) : a; const from = pos.length > 1 ? a : 1; for (let i = from; i <= Math.min(b, from + 100000); i++) print(String(i)); break; }
        case "cp": case "mv": {
          if (pos.length < 2) { err(`uso: ${name} <origen…> <destino>`); break; }
          const destP = pos[pos.length - 1]; const srcs = pos.slice(0, -1).map(need).filter(Boolean); if (!srcs.length) break;
          if (name === "cp" && srcs.some(s => s.type === "folder") && !flags.has("r") && !flags.has("R")) { err("para copiar carpetas usa cp -r"); break; }
          const dest = at(destP);
          if (dest && dest.type === "folder") { if (name === "cp") await vfs.copy(srcs.map(s => s.id), dest.id); else if (!vfs.move(srcs.map(s => s.id), dest.id)) err("no se pudo mover (¿ya estaba ahí?)"); break; }
          if (srcs.length > 1) { err(`${destP}: no es una carpeta`); break; }
          if (dest) { err(`${destP}: ya existe`); break; }
          const { parent, name: nm } = splitPath(destP);
          if (!parent || parent.type !== "folder") { err(`${destP}: la carpeta de destino no existe`); break; }
          if (name === "mv") { if (vfs.parentOf(srcs[0].id)?.id !== parent.id) vfs.move([srcs[0].id], parent.id); vfs.rename(srcs[0].id, nm); }
          else { const before = new Set((parent.children || []).map(x => x.id)); await vfs.copy([srcs[0].id], parent.id); const copyN = (vfs.node(parent.id).children || []).find(x => !before.has(x.id)); if (copyN) vfs.rename(copyN.id, nm); }
          break;
        }
        case "rename": { if (pos.length !== 2) { err("uso: rename <ruta> <nombre nuevo>"); break; } const n = need(pos[0]); if (n && !vfs.rename(n.id, pos[1])) err("nombre no válido"); break; }
        case "rm": case "del": {
          if (!pos.length) { err("falta la ruta"); break; }
          let k = 0;
          for (const p of pos) { const n = at(p); if (!n) { if (!flags.has("f")) err(`${p}: no existe`); continue; } if (n.id === ROOT || n.id === vfs.DESKTOP) { err(`no se puede borrar ${n.name}`); continue; } if (n.type === "folder" && !flags.has("r") && !flags.has("R")) { err(`${p}: es una carpeta (usa rm -r)`); continue; } vfs.trash([n.id]); k++; }
          if (k) { R.dim = true; print(`(${k} elemento(s) a la papelera; recupéralos con 'restore')`); }
          break;
        }
        case "trash": { const t = vfs.getState().trash || []; if (!t.length) { R.dim = true; print("(la papelera está vacía)"); } t.forEach(x => print(`${new Date(x.at || 0).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}  ${x.node.name}${x.node.children ? "/" : ""}`)); break; }
        case "restore": {
          const t = vfs.getState().trash || []; if (!pos.length) { err("uso: restore <nombre|patrón>"); break; }
          const ids = t.filter(x => pos.some(p => globRe(p).test(x.node.name))).map(x => x.node.id);
          if (!ids.length) { err("nada en la papelera con ese nombre (mira 'trash')"); break; }
          vfs.restore(ids); R.dim = true; print(`(${ids.length} elemento(s) recuperado(s))`); break;
        }
        case "stat": for (const p of pos.length ? pos : ["."]) { const n = need(p); if (!n) continue; print(`  Nombre: ${n.name}\n    Ruta: ${show(n)}\n    Tipo: ${n.type === "folder" ? "carpeta" : n.type}\n  Tamaño: ${n.type === "folder" ? fmtSize(vfs.folderSize(n)) + ` (${(n.children || []).length} elementos)` : fmtSize(n.size || 0) + ` (${n.size || 0} bytes)`}\n  Creado: ${new Date(n.ctime || 0).toLocaleString("es-ES")}\nCambiado: ${new Date(n.mtime || 0).toLocaleString("es-ES")}`); } break;
        case "file": for (const p of pos) { const n = need(p); if (n) print(`${p}: ${n.type === "folder" ? "carpeta" : (vfs.mimeOf(n.name) || "datos") + ` (${n.type})`}`); } break;
        case "du": { const n = need(pos[0]); if (n) print(`${n.type === "folder" ? fmtSize(vfs.folderSize(n)) : fmtSize(n.size || 0)}\t${show(n)}`); break; }
        case "basename": print((pos[0] || "").replace(/\/+$/, "").split("/").pop()); break;
        case "dirname": { const s = (pos[0] || "").replace(/\/+$/, ""); const i = s.lastIndexOf("/"); print(i > 0 ? s.slice(0, i) : i === 0 ? "/" : "."); break; }
        case "find": {
          const pat = opt("-name"), type = opt("-type"); const base = pos[0] ? need(pos[0]) : at("."); if (!base) break;
          const re = pat ? globRe(pat) : pos[1] ? globRe("*" + pos[1] + "*") : null; let k = 0;
          vfs.walk(n => { if (n.id === base.id || k >= 2000) return; if (re && !re.test(n.name)) return; if (type === "f" && n.type === "folder") return; if (type === "d" && n.type !== "folder") return; k++; print(show(n) + (n.type === "folder" ? "/" : "")); }, base);
          if (!k) R.code = 1; break;
        }
        case "grep": {
          if (!pos.length) { err("uso: grep [-i -n -v -c] <patrón> [archivo…]"); break; }
          const [pat, ...files] = pos; let re; try { re = new RegExp(pat, flags.has("i") ? "i" : ""); } catch { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags.has("i") ? "i" : ""); }
          let k = 0; const many = files.length > 1;
          const scan = (t, label) => linesOf(t).forEach((l, i) => { if (re.test(l) !== flags.has("v")) { k++; if (!flags.has("c")) print((many ? label + ":" : "") + (flags.has("n") ? (i + 1) + ":" : "") + l); } });
          if (!files.length) scan(stdin ?? "", ""); else for (const f of files) { const n = need(f); if (!n || n.type === "folder") continue; scan(await vfs.readText(n.id), f); }
          if (flags.has("c")) print(String(k)); if (!k) R.code = 1; break;
        }
        case "sort": {
          let ls = linesOf(await inputText(pos));
          ls.sort(flags.has("n") ? (a, b) => parseFloat(a) - parseFloat(b) : (a, b) => a.localeCompare(b, "es", { numeric: true }));
          if (flags.has("r")) ls.reverse(); if (flags.has("u")) ls = [...new Set(ls)];
          R.out = ls.join("\n") + (ls.length ? "\n" : ""); break;
        }
        case "uniq": { const ls = linesOf(await inputText(pos)); const outL = []; for (const l of ls) { const last = outL[outL.length - 1]; if (last && last.l === l) last.n++; else outL.push({ l, n: 1 }); } outL.forEach(x => print(flags.has("c") ? String(x.n).padStart(7) + " " + x.l : x.l)); break; }
        case "cut": { const d = opt("-d") ?? "\t", f = String(opt("-f") || "1").split(",").map(Number); linesOf(await inputText(pos)).forEach(l => { const parts = l.split(d); print(f.map(i => parts[i - 1] ?? "").join(d)); }); break; }
        case "tr": { if (pos.length < 2) { err("uso: tr <caracteres> <reemplazo>"); break; } const esc = (s) => s.replace(/\\n/g, "\n").replace(/\\t/g, "\t"); const a = esc(pos[0]), b = esc(pos[1]); R.out = [...(stdin ?? "")].map(ch => { const i = a.indexOf(ch); return i < 0 ? ch : (b[Math.min(i, b.length - 1)] ?? ""); }).join(""); break; }
        case "rev": linesOf(await inputText(pos)).forEach(l => print([...l].reverse().join(""))); break;
        case "nl": linesOf(await inputText(pos)).forEach((l, i) => print(String(i + 1).padStart(6) + "  " + l)); break;
        case "zip": {
          if (pos.length < 2) { err("uso: zip <destino.zip> <ruta…>"); break; }
          const [destP, ...srcP] = pos; const srcs = srcP.map(need).filter(Boolean); if (!srcs.length) break;
          const { parent, name: nm } = splitPath(destP.toLowerCase().endsWith(".zip") ? destP : destP + ".zip");
          if (!parent) { err(`${destP}: la carpeta no existe`); break; }
          const id = await vfs.compress(srcs.map(s => s.id), parent.id, nm); R.dim = true; print(`(creado ${show(vfs.node(id))}, ${fmtSize(vfs.node(id)?.size || 0)})`); break;
        }
        case "unzip": {
          const n = need(pos[0]); if (!n) break;
          const dz = await import("./decompress.js");
          if (flags.has("l")) {
            if (!/\.(zip|cbz|docx|xlsx|pptx|epub)$/i.test(n.name)) { err("-l solo lista .zip; para ver otros formatos usa 'open'"); break; }
            const JSZip = (await import("jszip")).default; const z = await JSZip.loadAsync(await vfs.read(n.id));
            const ents = Object.values(z.files).filter(e => !e.dir && !/^__MACOSX\//.test(e.name)); ents.forEach(e => print(e.name)); print(`\n${ents.length} archivo(s)`); break;
          }
          if (!dz.isArchive(n)) { err(`${pos[0]}: no es un comprimido que se pueda extraer (zip, 7z, rar, tar, gz, bz2, xz, iso)`); break; }
          const parentDir = pos[1] ? need(pos[1]) : vfs.parentOf(n.id); if (!parentDir) break;
          const r = await dz.extract(n, parentDir.id);
          R.dim = true; print(`(${r.count} archivo(s) extraído(s) en ${show(vfs.node(r.fileId ? parentDir.id : r.folderId))})`); break;
        }
        case "open": case "start": {
          if (!pos[0]) { err("falta el archivo o la app"); break; }
          if (APP_BY_ID[pos[0]]) { openApp(pos[0]); R.dim = true; print(`Abriendo ${APP_BY_ID[pos[0]].name}…`); break; }
          for (const p of pos) { const n = need(p); if (n) { openItem(n); R.dim = true; print(`Abriendo ${n.name}…`); } }
          break;
        }
        case "download": for (const p of pos) { const n = need(p); if (n) { await vfs.download(n.id); R.dim = true; print(`Descargando ${n.name}${n.type === "folder" ? ".zip" : ""}…`); } } break;
        case "neofetch": {
          let files = 0, folders = 0; vfs.walk(n => n.children ? folders++ : files++);
          const est = await navigator.storage?.estimate?.().catch(() => null);
          print([
            "   ▄▄▄▄▄▄▄     " + user + "@sotos",
            "  █ ▄▄▄▄▄ █    ----------------",
            "  █ █   █ █    SO:        Sotos (web)",
            "  █ █▄▄▄█ █    Shell:     sotos-sh 3",
            "  █▄▄▄▄▄▄▄█    Navegador: " + (navigator.userAgentData?.brands?.find(b => !/Not/.test(b.brand))?.brand || "web"),
            "     ▄█▄       Núcleos:   " + (navigator.hardwareConcurrency || "?"),
            "               Archivos:  " + files + " en " + folders + " carpetas",
            "               Disco:     " + fmtSize(vfs.usedBytes()) + (est?.quota ? " / " + fmtSize(est.quota) : ""),
            "               Autor:     Sebastian Sotomontes © 2026",
          ].join("\n"));
          break;
        }
        default: R.err.push(`${name}: comando no encontrado. Escribe 'help'.`); R.code = 127;
      }
    } catch (e) { err(e.message); }
    return R;
  };

  const complete = () => {
    const m = /^(.*?)(\S*)$/.exec(cmd); const before = m[1], word = m[2];
    const atStart = !before.trim() || /(\|\||&&|[|;])\s*$/.test(before);
    if (atStart) { const c = [...new Set([...CMDS, ...Object.keys(aliases.current)])].filter(x => x.startsWith(word)).sort(); if (c.length === 1) setCmd(before + c[0] + " "); else if (c.length) setLines(l => [...l, { t: "out", v: c.join("  ") }]); return; }
    const i = word.lastIndexOf("/"); const dirP = i >= 0 ? word.slice(0, i + 1) : ""; const frag = word.slice(i + 1).replace(/^"/, "");
    const dir = vfs.resolve(expandHome(dirP) || ".", cwdRef.current); if (!dir || !dir.children) return;
    const c = dir.children.filter(x => x.name.toLowerCase().startsWith(frag.toLowerCase()));
    const q = (s) => /\s/.test(s) ? `"${s}"` : s;
    if (c.length === 1) setCmd(before + q(dirP + c[0].name) + (c[0].type === "folder" ? "/" : " "));
    else if (c.length) { setLines(l => [...l, { t: "out", v: c.map(x => x.name + (x.type === "folder" ? "/" : "")).join("  ") }]); const common = c.reduce((p, x) => { let k = 0; while (k < p.length && p[k].toLowerCase() === x.name[k]?.toLowerCase()) k++; return p.slice(0, k); }, c[0].name); if (common.length > frag.length) setCmd(before + dirP + common); }
  };
  const onKey = (e) => {
    if (e.key === "Enter") { const c = cmd; setCmd(""); queue.current = queue.current.then(() => run(c)).catch(() => {}); }
    else if (e.key === "Tab") { e.preventDefault(); complete(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (!hist.length) return; hi.current = hi.current < 0 ? hist.length - 1 : Math.max(0, hi.current - 1); setCmd(hist[hi.current]); }
    else if (e.key === "ArrowDown") { e.preventDefault(); if (hi.current < 0) return; hi.current++; if (hi.current >= hist.length) { hi.current = -1; setCmd(""); } else setCmd(hist[hi.current]); }
    else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); setLines([]); }
    else if (e.ctrlKey && e.key.toLowerCase() === "c" && !window.getSelection().toString()) { e.preventDefault(); setLines(l => [...l, { t: "in", v: cmd + "^C", label: pathLabel(cwdRef.current) }]); setCmd(""); }
  };

  return (
    <div className="app terminal" onMouseUp={() => { if (!window.getSelection().toString()) input.current?.focus(); }}>
      <div className="scroll" ref={scroller}>
        {lines.map((l, i) => (
          <div key={i} className={"t-line " + l.t}>
            {l.t === "in" ? <>{prompt(l.label)}{l.v}</> : l.v}
          </div>
        ))}
        <div className="t-line in" style={{ display: "flex" }}>
          <span style={{ whiteSpace: "pre" }}>{prompt(vfs.node(cwd) ? pathLabel(cwd) : "~")}</span>
          <input ref={input} value={cmd} onChange={e => setCmd(e.target.value)} onKeyDown={onKey} autoFocus spellCheck={false} aria-label="Comando" />
        </div>
      </div>
    </div>
  );
}

export { TerminalApp };
