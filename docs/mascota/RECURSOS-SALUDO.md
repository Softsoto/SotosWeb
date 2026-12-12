# Saludo de la mascota: recursos que faltan

El saludo ya funciona con las capas del kit (`SotoOS_Mascot_Animation_Kit`):
la mascota se inclina hacia el lado de la mano, cierra los ojos con su sonrisa
(fotograma `Blink_Closed`), balancea la cabeza al ritmo del saludo, las coletas
responden con inercia y vuelve a la postura normal. Dura 2,2 s y ocurre una vez
por arranque del escritorio.

Lo que **no** se puede hacer con el kit actual es **levantar el brazo y mover la
mano**: el retrato está cortado a la altura del pecho y ninguna capa trae un brazo.
La pose «SALUDANDO» de la hoja técnica es de cuerpo entero y en miniatura, así que
no sirve como imagen final.

## Qué imágenes se necesitan

Todas con las mismas reglas que el kit:

- PNG RGBA (fondo transparente real, no un fondo gris o a cuadros pintado).
- **2048 × 2048 px, mismo lienzo y misma posición** que `SotoOS_Mascot_Hair_TailRight.png`
  (la capa base). Si se ponen encima de la base, deben calzar sin mover nada.
- Mismo trazo, colores y sombreado del kit: uniforme azul noche con líneas cian,
  puño blanco y gris, guante negro sin dedos (como en la hoja técnica).
- Solo el brazo: todo lo demás transparente.

| Archivo | Qué muestra |
|---|---|
| `SotoOS_Mascot_Wave_Arm_Rise.png` | El brazo a medio subir: el codo a la altura del hombro y la mano todavía abajo del mentón. |
| `SotoOS_Mascot_Wave_Arm_Center.png` | El brazo arriba con la mano abierta junto a la cara, con la palma hacia el frente. |
| `SotoOS_Mascot_Wave_Arm_Left.png` | La misma pose con la mano inclinada unos 15° hacia afuera. |
| `SotoOS_Mascot_Wave_Arm_Right.png` | La misma pose con la mano inclinada unos 15° hacia adentro. |

Detalles de encuadre:

- Es la mano derecha de ella, que en la imagen queda a la **izquierda**, igual que
  en la pose «SALUDANDO».
- La mano abierta queda más o menos entre x 150–520 y y 500–1050 del lienzo,
  sin tapar la cara ni el micrófono.
- El hombro del brazo debe tapar por completo el hombro de la base, para que no
  se vean dos hombros.
- El brazo va **delante** de la coleta izquierda y del cuerpo.

Opcional, para una expresión más alegre:

| Archivo | Qué muestra |
|---|---|
| `SotoOS_Mascot_Expression_Happy.png` | La cara con los ojos cerrados en arco (^ ^) y la boca abierta sonriendo, como en la hoja técnica. Solo cambian los ojos y la boca. |

## Cómo pedirlas a la herramienta de imágenes

Darle `SotoOS_Mascot_Hair_TailRight.png` como referencia y pedir, por ejemplo:

> Usando esta imagen exacta como base, dibuja solo el brazo derecho del personaje
> levantado saludando junto a la cara, con la palma abierta hacia el frente.
> Mismo estilo, trazo, colores y uniforme. Mismo lienzo de 2048 × 2048 y misma
> posición del personaje. Exporta solo el brazo sobre fondo transparente (PNG).

Después hay que comprobar que la imagen calza encima de la base sin moverla.
Si la herramienta cambia la cara, el tamaño o la posición, no sirve.

## Cuando estén

Se copian a `web/public/assets/mascot/` y se agrega la capa del brazo en
`SotoMascotPortrait.tsx`, con su punto de giro en el hombro. La línea de tiempo
de `saludoEn` (en `logica.ts`) ya tiene las fases de subir, saludar y bajar.

© 2026 Sebastian Sotomontes
