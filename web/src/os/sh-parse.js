/* ============================================================
   Sotos — sotos-sh: análisis de la línea de comandos
   Palabras con comillas simples (literal) y dobles (\" \\ \$ escapan; $VAR se expande),
   operadores ; && || | > >> < y comodines * ?.
   © 2026 Sebastian Sotomontes
   ============================================================ */

const OP = /^(&&|\|\||>>|[|;><])/;

/** separa en palabras y operadores. Cada palabra: { w, quoted (no se expanden comodines), vars (posiciones de $VAR válidas) } */
export function tokenize(s, env = {}) {
  const out = []; let i = 0;
  const expandVar = () => { // en s[i] hay un "$"
    const m = /^\$(\?|[A-Za-z_][A-Za-z0-9_]*|\{[A-Za-z_][A-Za-z0-9_]*\})/.exec(s.slice(i));
    if (!m) { i++; return "$"; }
    i += m[0].length; const k = m[1].replace(/[{}]/g, "");
    return env[k] != null ? String(env[k]) : "";
  };
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const op = OP.exec(s.slice(i));
    if (op) { out.push({ op: op[1] }); i += op[1].length; continue; }
    let w = "", quoted = false;
    while (i < s.length && !/\s/.test(s[i]) && !OP.test(s.slice(i))) {
      if (s[i] === "'") { quoted = true; i++; while (i < s.length && s[i] !== "'") w += s[i++]; i++; }
      else if (s[i] === '"') {
        quoted = true; i++;
        while (i < s.length && s[i] !== '"') {
          if (s[i] === "\\" && /["\\$`]/.test(s[i + 1] || "")) { w += s[i + 1]; i += 2; }
          else if (s[i] === "$") w += expandVar();
          else w += s[i++];
        }
        i++;
      }
      else if (s[i] === "\\" && i + 1 < s.length) { w += s[i + 1]; i += 2; quoted = true; }
      else if (s[i] === "$") w += expandVar();
      else w += s[i++];
    }
    out.push({ w, quoted });
  }
  return out;
}

/** tokens → lista de { pipeline: [{ argv, in, out, append }], then: ";" | "&&" | "||" } */
export function parse(tokens) {
  const seq = []; let pipe = [], cmd = { argv: [] };
  const endCmd = () => { if (!cmd.argv.length && (cmd.in || cmd.out)) throw new Error("falta el comando"); if (cmd.argv.length) pipe.push(cmd); cmd = { argv: [] }; };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.w !== undefined) { cmd.argv.push(t); continue; }
    if (t.op === ">" || t.op === ">>" || t.op === "<") {
      const f = tokens[++i]; if (!f || f.w === undefined) throw new Error(`falta el archivo después de ${t.op}`);
      if (t.op === "<") cmd.in = f.w; else { cmd.out = f.w; cmd.append = t.op === ">>"; } continue;
    }
    if (t.op === "|") { if (!cmd.argv.length) throw new Error("tubería sin comando"); endCmd(); continue; }
    if (!cmd.argv.length && !pipe.length) throw new Error(`error de sintaxis cerca de «${t.op}»`);
    endCmd(); if (pipe.length) seq.push({ pipeline: pipe, then: t.op }); pipe = [];
  }
  endCmd(); if (pipe.length) seq.push({ pipeline: pipe, then: ";" });
  return seq;
}

/** patrón con * y ? → expresión regular (sin distinguir mayúsculas) */
export const globRe = (p) => new RegExp("^" + p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");
export const hasGlob = (s) => /[*?]/.test(s);
