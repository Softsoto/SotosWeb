/* ============================================================
   Sotos — mascota: lógica pura (sin React ni DOM) para poder probarla sola
   - plan de parpadeo: cuándo y con qué fotogramas
   - resorte amortiguado para el cabello
   © 2026 Sebastian Sotomontes
   ============================================================ */

export type Paso = { fotograma: "open" | "half" | "closed"; ms: number };

/* Duraciones de un parpadeo natural: cerrar es más rápido que abrir. */
export const PARPADEO: Paso[] = [
  { fotograma: "half", ms: 55 },
  { fotograma: "closed", ms: 75 },
  { fotograma: "half", ms: 65 },
  { fotograma: "open", ms: 0 },
];
export const PAUSA_DOBLE_MS = 130;

export type OpcionesParpadeo = { minMs?: number; maxMs?: number; probDoble?: number };

/* Espera aleatoria entre parpadeos (por defecto 2,6 a 5,8 s). `azar` devuelve [0, 1). */
export function esperaParpadeo(azar: () => number, o: OpcionesParpadeo = {}): number {
  const min = o.minMs ?? 2600, max = o.maxMs ?? 5800;
  return Math.round(min + azar() * (max - min));
}

/* Pasos de un parpadeo, simple o doble. */
export function pasosParpadeo(doble: boolean): Paso[] {
  if (!doble) return PARPADEO;
  const abrir = PARPADEO.slice(0, -1);
  return [...abrir, { fotograma: "open", ms: PAUSA_DOBLE_MS }, ...PARPADEO];
}

export function tocaDoble(azar: () => number, o: OpcionesParpadeo = {}): boolean {
  return azar() < (o.probDoble ?? 0.18);
}

/* ---------- resorte ---------- */
export type Resorte = { angulo: number; velocidad: number; rigidez: number; amortiguacion: number; min: number; max: number };

export const crearResorte = (rigidez: number, amortiguacion: number, limite: number): Resorte =>
  ({ angulo: 0, velocidad: 0, rigidez, amortiguacion, min: -limite, max: limite });

/* Un paso de integración semi-implícita de Euler (estable con pasos de hasta ~1/30 s). */
export function pasoResorte(r: Resorte, objetivo: number, dt: number): void {
  const fuerza = -r.rigidez * (r.angulo - objetivo) - r.amortiguacion * r.velocidad;
  r.velocidad += fuerza * dt;
  r.angulo += r.velocidad * dt;
  if (r.angulo < r.min) { r.angulo = r.min; if (r.velocidad < 0) r.velocidad *= -0.3; }
  if (r.angulo > r.max) { r.angulo = r.max; if (r.velocidad > 0) r.velocidad *= -0.3; }
}

export const enReposo = (r: Resorte, objetivo: number) =>
  Math.abs(r.angulo - objetivo) < 0.01 && Math.abs(r.velocidad) < 0.01;

/* Ajustes del cabello (grados y segundos):
   - coletas: subamortiguadas (se balancean y vuelven solas), cada una con su rigidez para que no vayan sincronizadas
   - flequillo: más rígido y con poco recorrido, porque la base ya trae el flequillo dibujado debajo
     y un giro grande lo dejaría ver doble */
export const AJUSTES = {
  coletaIzq: { rigidez: 18, amortiguacion: 3.4, limite: 7 },
  coletaDer: { rigidez: 15.5, amortiguacion: 3.1, limite: 7 },
  flequillo: { rigidez: 34, amortiguacion: 6.2, limite: 0.7 },
  /* cuánto cuelga el pelo hacia el suelo cuando la cabeza se inclina (fracción de la inclinación) */
  gravedadColetas: 0.45,
  gravedadFlequillo: 0.08,
  /* empujón por cada grado que cambia la inclinación */
  inerciaColetaIzq: 4.2,
  inerciaColetaDer: 3.8,
  inerciaFlequillo: 0.9,
  /* vaivén de ambiente: amplitud en grados y frecuencia en Hz */
  ambiente: { coletaIzq: [0.9, 0.23], coletaDer: [0.8, 0.19], flequillo: [0.12, 0.31] },
  inclinacionMax: 6,
} as const;

export const limitar = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/* ---------- saludo de bienvenida ----------
   Con las capas actuales: se inclina hacia el lado de la mano que saluda (izquierda de la imagen),
   balancea la cabeza al ritmo del saludo con los ojos cerrados de alegría y vuelve a la postura normal.
   El brazo levantado queda pendiente hasta tener su ilustración (ver docs/mascota/RECURSOS-SALUDO.md). */
export const SALUDO = {
  inclinarMs: 450,      // se inclina
  felizDesdeMs: 450,    // ojos alegres (fotograma closed, que es una sonrisa con los ojos cerrados)
  felizHastaMs: 1650,
  volverHastaMs: 2200,  // termina de volver a la postura normal
  inclinacion: -3,      // grados; negativo = hacia la izquierda de la imagen
  vaiven: 0.8,          // grados del balanceo al ritmo de la mano
  hz: 2.2,
} as const;

const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/* Estado del saludo a los `ms` milisegundos de empezar. */
export function saludoEn(ms: number): { inclinacion: number; felices: boolean; fin: boolean } {
  const S = SALUDO;
  if (ms <= 0) return { inclinacion: 0, felices: false, fin: false };
  if (ms >= S.volverHastaMs) return { inclinacion: 0, felices: false, fin: true };
  if (ms < S.inclinarMs) return { inclinacion: S.inclinacion * suave(ms / S.inclinarMs), felices: false, fin: false };
  if (ms < S.felizHastaMs) {
    const t = ms - S.inclinarMs, dur = S.felizHastaMs - S.inclinarMs;
    const envolvente = Math.min(suave(t / 150), suave((dur - t) / 150));
    return { inclinacion: S.inclinacion + S.vaiven * envolvente * Math.sin(2 * Math.PI * S.hz * t / 1000), felices: ms >= S.felizDesdeMs, fin: false };
  }
  return { inclinacion: S.inclinacion * (1 - suave((ms - S.felizHastaMs) / (S.volverHastaMs - S.felizHastaMs))), felices: false, fin: false };
}
