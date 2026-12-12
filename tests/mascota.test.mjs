// Pruebas de la mascota: recursos del kit, plan de parpadeo y resortes del cabello.
// © 2026 Sebastian Sotomontes
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  esperaParpadeo, pasosParpadeo, tocaDoble, crearResorte, pasoResorte, enReposo, AJUSTES, saludoEn, SALUDO,
} from "../web/src/os/mascota/logica.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MASCOTA = path.join(ROOT, "web/public/assets/mascot");
const ARCHIVOS = ["Blink_Open", "Blink_Half", "Blink_Closed", "Base_NoHairMove", "Hair_TailLeft", "Hair_TailRight", "Hair_Bangs"]
  .map(n => `SotoOS_Mascot_${n}.png`);

test("mascota: están los 7 PNG del kit, de 2048 × 2048 y con canal alfa", () => {
  for (const f of ARCHIVOS) {
    const p = path.join(MASCOTA, f);
    assert.ok(fs.existsSync(p), "falta " + f);
    const b = fs.readFileSync(p).subarray(0, 32);
    assert.equal(b.toString("latin1", 1, 4), "PNG", f + " no es PNG");
    assert.equal(b.readUInt32BE(16), 2048, f + " ancho");
    assert.equal(b.readUInt32BE(20), 2048, f + " alto");
    assert.equal(b[25], 6, f + " no es RGBA");
  }
});

test("mascota: el código usa cada PNG del kit exactamente una vez", () => {
  const capas = fs.readFileSync(path.join(ROOT, "web/src/os/mascota/capas.ts"), "utf8");
  for (const f of ARCHIVOS) assert.equal(capas.split(`"${f}"`).length - 1, 1, f);
});

test("mascota: la espera entre parpadeos va de 2,6 a 5,8 s", () => {
  assert.equal(esperaParpadeo(() => 0), 2600);
  assert.equal(esperaParpadeo(() => 0.999999), 5800);
  for (let i = 0; i < 500; i++) { const e = esperaParpadeo(Math.random); assert.ok(e >= 2600 && e <= 5800, String(e)); }
});

test("mascota: un parpadeo pasa por half y closed y vuelve a open", () => {
  const p = pasosParpadeo(false).map(x => x.fotograma);
  assert.deepEqual(p, ["half", "closed", "half", "open"]);
  const total = pasosParpadeo(false).reduce((s, x) => s + x.ms, 0);
  assert.ok(total >= 150 && total <= 260, "dura " + total + " ms");
});

test("mascota: el parpadeo doble cierra los ojos dos veces", () => {
  const p = pasosParpadeo(true).map(x => x.fotograma);
  assert.equal(p.filter(f => f === "closed").length, 2);
  assert.equal(p.at(-1), "open");
  assert.equal(tocaDoble(() => 0.1), true);
  assert.equal(tocaDoble(() => 0.5), false);
});

const simular = (r, objetivo, seg, dt = 1 / 60) => { const tray = []; for (let t = 0; t < seg; t += dt) { pasoResorte(r, objetivo, dt); tray.push(r.angulo); } return tray; };

test("mascota: tras un empujón, la coleta oscila y vuelve sola al reposo", () => {
  const a = AJUSTES.coletaIzq, r = crearResorte(a.rigidez, a.amortiguacion, a.limite);
  r.velocidad = 30;
  const tray = simular(r, 0, 8);
  assert.ok(Math.max(...tray) > 2, "se mueve");
  assert.ok(Math.min(...tray) < 0, "pasa al otro lado (inercia)");
  assert.ok(enReposo(r, 0), `en reposo: ${r.angulo} ${r.velocidad}`);
});

test("mascota: las dos coletas no se mueven sincronizadas", () => {
  const ai = AJUSTES.coletaIzq, ad = AJUSTES.coletaDer;
  const i = crearResorte(ai.rigidez, ai.amortiguacion, ai.limite), d = crearResorte(ad.rigidez, ad.amortiguacion, ad.limite);
  i.velocidad = 20; d.velocidad = 20;
  const ti = simular(i, 0, 3), td = simular(d, 0, 3);
  const dif = Math.max(...ti.map((v, k) => Math.abs(v - td[k])));
  assert.ok(dif > 0.3, "con el mismo empujón responden distinto: " + dif);
  // el vaivén de ambiente de cada coleta tiene otra frecuencia y amplitud: en 20 s llegan a ir en contra
  const A = AJUSTES.ambiente, sen = (amp, hz, fase, t) => amp * Math.sin(2 * Math.PI * hz * t + fase);
  let contra = 0; for (let t = 0; t < 20; t += 0.05) if (Math.sign(sen(...A.coletaIzq, 0, t)) !== Math.sign(sen(...A.coletaDer, 1.7, t))) contra++;
  assert.ok(contra > 100, "momentos en contra: " + contra);
});

test("mascota: el giro nunca pasa del límite (no deforma ni despega la coleta)", () => {
  const a = AJUSTES.coletaDer, r = crearResorte(a.rigidez, a.amortiguacion, a.limite);
  r.velocidad = 500;
  const tray = simular(r, 0, 3);
  assert.ok(Math.max(...tray.map(Math.abs)) <= a.limite + 1e-9);
  const f = AJUSTES.flequillo, fl = crearResorte(f.rigidez, f.amortiguacion, f.limite);
  fl.velocidad = 50;
  assert.ok(Math.max(...simular(fl, 0, 2).map(Math.abs)) <= 0.7 + 1e-9, "flequillo dentro de 0,7°");
});

test("mascota: con la cabeza inclinada el pelo cuelga hacia el suelo", () => {
  const a = AJUSTES.coletaIzq, r = crearResorte(a.rigidez, a.amortiguacion, a.limite);
  const inclinacion = 6, objetivo = -inclinacion * AJUSTES.gravedadColetas;
  simular(r, objetivo, 8);
  assert.ok(Math.abs(r.angulo - objetivo) < 0.01 && r.angulo < 0, "ángulo final " + r.angulo);
});

test("mascota: el saludo empieza y termina en la postura normal", () => {
  assert.deepEqual(saludoEn(0), { inclinacion: 0, felices: false, fin: false });
  const fin = saludoEn(SALUDO.volverHastaMs);
  assert.equal(fin.inclinacion, 0); assert.equal(fin.fin, true); assert.equal(fin.felices, false);
  assert.ok(Math.abs(saludoEn(SALUDO.volverHastaMs - 1).inclinacion) < 0.01, "llega suave al final");
});

test("mascota: durante el saludo se inclina y sonríe con los ojos cerrados", () => {
  const medio = saludoEn((SALUDO.felizDesdeMs + SALUDO.felizHastaMs) / 2);
  assert.equal(medio.felices, true);
  assert.ok(medio.inclinacion < -2, "inclinado hacia la mano: " + medio.inclinacion);
  assert.equal(saludoEn(SALUDO.felizHastaMs + 10).felices, false, "abre los ojos antes de volver");
});

test("mascota: el saludo no da saltos (movimiento continuo y dentro de límites)", () => {
  let prev = 0, maxSalto = 0, maxInc = 0;
  for (let ms = 0; ms <= SALUDO.volverHastaMs; ms += 1000 / 60) {
    const e = saludoEn(ms); maxSalto = Math.max(maxSalto, Math.abs(e.inclinacion - prev)); maxInc = Math.max(maxInc, Math.abs(e.inclinacion)); prev = e.inclinacion;
  }
  assert.ok(maxSalto < 0.3, "salto máximo por cuadro " + maxSalto);
  assert.ok(maxInc <= Math.abs(SALUDO.inclinacion) + SALUDO.vaiven + 1e-9 && maxInc <= AJUSTES.inclinacionMax, "inclinación máxima " + maxInc);
});
