// Pruebas del intérprete de la Terminal (sotos-sh): comillas, variables, operadores y comodines.
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize, parse, globRe } from "../web/src/os/sh-parse.js";

const words = (s, env) => tokenize(s, env).map(t => t.w ?? t.op);

test("comillas simples, dobles y barra invertida", () => {
  assert.deepEqual(words(`echo "hola mundo" 'a b' c\\ d`), ["echo", "hola mundo", "a b", "c d"]);
  assert.deepEqual(words(`tr " " "\\n"`), ["tr", " ", "\\n"]); // dentro de "" la barra solo escapa " \\ $ `
  assert.deepEqual(words(`echo "dice \\"hola\\""`), ["echo", `dice "hola"`]);
});

test("variables: se expanden fuera y dentro de comillas dobles, no en simples", () => {
  const env = { USER: "ana", HOME: "/" };
  assert.deepEqual(words(`echo $USER "$USER" '$USER' \${USER}x $NADA.`, env), ["echo", "ana", "ana", "$USER", "anax", "."]);
});

test("operadores sin espacios", () => {
  assert.deepEqual(words("a&&b||c;d|e>f>>g<h"), ["a", "&&", "b", "||", "c", ";", "d", "|", "e", ">", "f", ">>", "g", "<", "h"]);
});

test("parse: secuencias, tuberías y redirecciones", () => {
  const seq = parse(tokenize("mkdir -p x && cd x || echo no; ls *.txt | grep a > r.txt"));
  assert.equal(seq.length, 4);
  assert.deepEqual(seq.map(s => s.then), ["&&", "||", ";", ";"]);
  const last = seq[3].pipeline;
  assert.equal(last.length, 2);
  assert.deepEqual(last[1].argv.map(t => t.w), ["grep", "a"]);
  assert.equal(last[1].out, "r.txt"); assert.equal(last[1].append, false);
  assert.equal(parse(tokenize("cat < a.txt"))[0].pipeline[0].in, "a.txt");
});

test("parse: errores de sintaxis", () => {
  assert.throws(() => parse(tokenize("ls >")), /falta el archivo/);
  assert.throws(() => parse(tokenize("| grep a")), /tubería sin comando/);
  assert.throws(() => parse(tokenize("&& ls")), /sintaxis/);
});

test("las palabras entre comillas no se expanden como comodín", () => {
  const [, a, b] = tokenize(`ls *.txt "*.md"`);
  assert.equal(a.quoted, false); assert.equal(b.quoted, true);
});

test("comodines", () => {
  assert.ok(globRe("*.txt").test("Nota.TXT"));
  assert.ok(globRe("f?.csv").test("f1.csv"));
  assert.ok(!globRe("f?.csv").test("f10.csv"));
  assert.ok(globRe("a(1)+b.txt").test("a(1)+b.txt")); // caracteres especiales literales
});
