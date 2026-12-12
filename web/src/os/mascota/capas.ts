/* ============================================================
   Sotos — mascota: recursos y medidas de las capas
   Todas las capas son PNG RGBA de 2048 × 2048 sobre el mismo lienzo,
   así que se apilan en su sitio sin desplazarlas.
   © 2026 Sebastian Sotomontes
   ============================================================ */

export const LIENZO = 2048;

const RUTA = `${import.meta.env.BASE_URL}assets/mascot/`;

/* Ojo: dos archivos del kit traen el nombre cambiado. Se usan tal cual (no se renombran ni se tocan)
   y aquí se asigna cada uno según lo que contiene de verdad, comprobado mirando los píxeles:
   - SotoOS_Mascot_Hair_TailRight.png  → retrato base sin coletas (cara, audífonos, uniforme)
   - SotoOS_Mascot_Base_NoHairMove.png → coleta del lado izquierdo de la imagen (derecha del personaje)
   - SotoOS_Mascot_Hair_TailLeft.png   → coleta del lado derecho de la imagen (izquierda del personaje)
   - SotoOS_Mascot_Hair_Bangs.png      → flequillo */
export const CAPAS = {
  coletaIzq: RUTA + "SotoOS_Mascot_Base_NoHairMove.png",
  coletaDer: RUTA + "SotoOS_Mascot_Hair_TailLeft.png",
  base: RUTA + "SotoOS_Mascot_Hair_TailRight.png",
  flequillo: RUTA + "SotoOS_Mascot_Hair_Bangs.png",
} as const;

/* Los tres fotogramas del parpadeo son retratos completos (con coletas): solo se usa la zona de ojos y cejas. */
export const OJOS = {
  open: RUTA + "SotoOS_Mascot_Blink_Open.png",
  half: RUTA + "SotoOS_Mascot_Blink_Half.png",
  closed: RUTA + "SotoOS_Mascot_Blink_Closed.png",
} as const;

export type Fotograma = keyof typeof OJOS;

/* Retrato completo para cuando falla alguna capa: es un PNG del kit con todo el personaje. */
export const RESPALDO = OJOS.open;

/* Medidas tomadas de los PNG (en píxeles del lienzo de 2048):
   - Zona donde los fotogramas difieren con fuerza (> 70 de 255): ojo izquierdo de la imagen x 617–940, y 668–1058;
     ojo derecho x 1105–1493, y 668–1059. Fuera de ojos y boca no hay ningún píxel con diferencia fuerte.
   - La boca cambia en solo 260 px, así que se queda la de la base.
   La máscara es una elipse por ojo, un poco más grande que esa zona y con borde difuminado. */
const pct = (v: number) => `${((v / LIENZO) * 100).toFixed(3)}%`;
const elipse = (cx: number, cy: number, rx: number, ry: number) =>
  `radial-gradient(${pct(rx)} ${pct(ry)} at ${pct(cx)} ${pct(cy)}, #000 78%, transparent 100%)`;
/* El borde de arriba queda debajo de un mechón fino que cruza la frente (y ≈ 670): si la máscara lo toca,
   mezcla el del fotograma con el de la base y se ve doble. Las cejas empiezan en y ≈ 740. */
/* El extremo interior de cada ceja (≈ 871–923, 771 y 1114–1170, 766–832) caía en el borde difuminado y mezclaba
   la ceja de la base con la del fotograma: con los ojos cerrados del saludo (1,2 s) se veía una ceja doble.
   Dos elipses pequeñas lo dejan sólido; quedan por debajo del mechón de la frente. */
export const MASCARA_OJOS = [
  elipse(780, 885, 205, 200), elipse(1297, 885, 225, 200),
  elipse(900, 785, 80, 60), elipse(1142, 800, 85, 70),
].join(", ");

/* Puntos de giro (transform-origin). Las coletas cuelgan desde su raíz, que queda escondida detrás de la cabeza:
   la coleta izquierda empieza en y 330 (x 514–559) y pasa bajo la base desde y 341; la derecha empieza en y 330 (x 1483–1531).
   El flequillo gira desde la coronilla (la capa empieza en y 265, centrada en x ≈ 1022).
   La inclinación de cabeza gira todo el retrato desde la base del cuello. */
export const PIVOTES = {
  coletaIzq: `${pct(560)} ${pct(400)}`,
  coletaDer: `${pct(1490)} ${pct(400)}`,
  flequillo: `${pct(1022)} ${pct(300)}`,
  cabeza: `${pct(1024)} ${pct(1420)}`,
} as const;
