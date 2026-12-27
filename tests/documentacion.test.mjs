// Sotos — la versión que anuncian los README debe ser la del archivo VERSION
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const leer = (ruta) => fs.readFileSync(new URL("../" + ruta, import.meta.url), "utf8");
const version = leer("VERSION").trim();

for (const [ruta, fila] of [
  ["README.md", /^\| \*\*Version\*\* \| (\d+\.\d+\.\d+)/m],
  ["README.es.md", /^\| \*\*Versión\*\* \| (\d+\.\d+\.\d+)/m],
  ["docs/README.en.md", /^\| Version \| (\d+\.\d+\.\d+)/m],
]) {
  test(`${ruta} anuncia la versión actual`, () => {
    assert.equal(leer(ruta).match(fila)?.[1], version);
  });
}
