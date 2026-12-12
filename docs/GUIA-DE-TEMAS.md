# Guía de creación de temas

Cómo se arma el aspecto de Sotos y cómo hacer un tema propio: colores, fondos, íconos, dock, transparencias, celular y apps de la Tienda.

<p align="center"><img src="capturas/escritorio.webp" alt="Escritorio de Sotos con el tema Moderno, el dock flotante de vidrio y el fondo Ondas" width="100%"></p>

## Contenido

1. [Cómo está hecho un tema](#1-cómo-está-hecho-un-tema)
2. [Crear un tema sin programar: Studio](#2-crear-un-tema-sin-programar-studio)
3. [El formato .json de un tema](#3-el-formato-json-de-un-tema)
4. [Íconos](#4-íconos)
5. [El dock](#5-el-dock)
6. [Transparencias (vidrio)](#6-transparencias-vidrio)
7. [Fondos de pantalla](#7-fondos-de-pantalla)
8. [Variables CSS](#8-variables-css)
9. [El celular](#9-el-celular)
10. [Apps de la Tienda y el tema](#10-apps-de-la-tienda-y-el-tema)
11. [Crear un tema nuevo en el código](#11-crear-un-tema-nuevo-en-el-código)
12. [Tema con imágenes hechas por IA (ejemplo: tema anime)](#12-tema-con-imágenes-hechas-por-ia-ejemplo-tema-anime)
13. [Lista de revisión antes de publicar](#13-lista-de-revisión-antes-de-publicar)

---

## 1. Cómo está hecho un tema

Un tema de Sotos es la suma de cinco cosas, todas en Ajustes → Apariencia:

| Pieza | Qué controla | Valores |
|---|---|---|
| **Personalidad** | La forma del escritorio: barra, dock, lanzador, ventanas | Clásico, **Moderno** (la principal) y Studio |
| **Modo** | Claro u oscuro, en el escritorio y dentro de las apps | `light` / `dark` |
| **Acento** | Botones, selección, punto de app abierta, enlaces | Un color; Moderno usa `#4c8dff` |
| **Fondo** | La imagen del escritorio (el vidrio toma su color) | 48 fondos, o una imagen propia |
| **Transparencias** | Vidrio esmerilado en barra, dock, menús y títulos de ventana | Encendido (por defecto) o sólido |

**Las tres personalidades:**

- **Moderno**, el tema principal:
  - azul noche, dock flotante, lanzador con buscador y categorías, ajustes rápidos y bandeja abajo a la derecha;
  - fondo por defecto: **Ondas** (4K, hecho para Sotos);
  - íconos de color vivo con glifo blanco.
- **Clásico:** los temas de siempre.
  - Sotos (papel y tinta) y Grafito.
  - Las épocas: Prado, Cristal, Vidrio, Mosaico, Aluminio, Núcleo y Circuito, con sus propios íconos, fondos y sonidos.
- **Studio:** el tema de cada persona, armado sobre la base Moderno o la base Papel (ver la sección 2).

Las cuentas nuevas, los invitados y el demo arrancan en **Moderno, modo claro, acento azul, fondo Ondas y transparencias encendidas**.

En el código, el tema se expresa como atributos en `<html>`:

```html
<html data-skin="moderno" data-theme="light" data-glass="1">
```

| Atributo | Cuándo aparece |
|---|---|
| `data-skin` | Siempre: `moderno`, `sotos`, `grafito` o una época (`prado`, `cristal`…) |
| `data-theme` | Siempre: `light` o `dark` |
| `data-glass="1"` | Moderno o Studio con transparencias encendidas |
| `data-studio="1"` | Cuando el tema activo es de Studio |
| `data-mobile` | En pantallas angostas: `bahia`, `mosaico` o `cajon` |

## 2. Crear un tema sin programar: Studio

Ajustes → Apariencia → **Studio**. Todo se ve en vivo y se guarda en tu cuenta.

| Opción | Qué cambia | Límites |
|---|---|---|
| Nombre | Cómo aparece en «Mis temas» | Hasta 40 caracteres |
| Base | El estilo de ventanas y apps | `moderno` o `sotos` (papel) |
| Acento | Color de botones y selección | Color hexadecimal `#rrggbb` |
| Barra y dock | Fondo de la barra, el dock y el lanzador | `#rrggbb` |
| Paneles | Fondo de los paneles (ajustes rápidos, menús del escritorio) | `#rrggbb` |
| Texto | Letra sobre la barra y los paneles | `#rrggbb` |
| Dock | Forma del dock | Flotante, Barra abajo o Riel lateral |
| Íconos | Forma del cuadro de los íconos | Redondeados, Círculos o Cuadrados |
| Esquinas de las ventanas | Redondeo de ventanas | 0 a 20 px |
| Letra | Fuente de la interfaz | Onest, Hanken Grotesk, Space Grotesk, Lato, JetBrains Mono |
| Sonidos | Al entrar, abrir ventanas y en los avisos | Sin sonidos o uno de los 9 esquemas |
| Fondo | Imagen del escritorio | Cualquiera de los 48, o tu imagen actual |

**Lo que Studio hace por ti:**

- **Revisa el contraste.** Si el texto queda con menos de 4,5 : 1 frente a la barra o los paneles (el mínimo de WCAG AA), muestra un aviso.
- **Calcula colores derivados.** Las líneas y el color al pasar el cursor salen de mezclar los paneles con el texto (16 % y 10 %).
- **Guarda hasta 8 temas** en «Mis temas».
- **Trae cuatro temas para empezar:** Noche, Bosque, Arcilla y Tiza.
- **Exporta e importa** cada tema como `.json`, para compartirlo con otra persona o con otra instalación.

**Esquemas de sonido:** `grafito`, `moderno`, `prado`, `cristal`, `vidrio`, `mosaico`, `aluminio`, `nucleo` y `circuito` (más `none`, sin sonidos).

## 3. El formato .json de un tema

Al exportar desde Studio se obtiene un archivo como este:

```json
{
  "sotosStudio": 1,
  "name": "Mi tema",
  "base": "moderno",
  "accent": "#4c8dff",
  "bar": "#14203a",
  "panel": "#1b2944",
  "text": "#e8eefb",
  "wallpaper": "foto-ondas",
  "dock": "float",
  "icons": "squircle",
  "sound": "moderno",
  "font": "Onest",
  "radius": 12
}
```

| Campo | Obligatorio | Valores válidos |
|---|---|---|
| `sotosStudio` | Sí | Siempre `1`. Sin él, Sotos rechaza el archivo |
| `name` | No | Texto, se recorta a 40 caracteres |
| `base` | No | `moderno` o `sotos` |
| `accent`, `bar`, `panel`, `text` | No | `#rrggbb` (6 cifras hexadecimales) |
| `wallpaper` | No | Un id de fondo (sección 7), menos de 80 caracteres |
| `dock` | No | `float`, `bar` o `rail` |
| `icons` | No | `squircle`, `round` o `square` |
| `sound` | No | Un esquema de la sección 2, o `none` |
| `font` | No | Nombre de fuente (letras, números, espacios y guiones; de 2 a 40) |
| `radius` | No | Número de 0 a 20 |

Un campo que falte o que no sea válido toma el valor por defecto. El archivo nunca puede romper el escritorio: se limpia al importarlo (`cleanStudio` en `web/src/os/personalidades.js`).

## 4. Íconos

> La lista completa de íconos, con la lámina y el color de cada uno, está en [iconos/LISTA-DE-ICONOS.md](iconos/LISTA-DE-ICONOS.md).

Sotos maneja cuatro familias de íconos, todas de dibujo propio o de licencia libre:

| Familia | Cantidad | Dónde se ven | Archivo |
|---|---|---|---|
| **Símbolos de la interfaz** | 401 | Botones, menús, barras de herramientas, ajustes | `web/src/os/fonts/iconos.json` (subconjunto de Material Symbols Rounded, Apache 2.0) |
| **Íconos de apps Moderno** | 45 | Dock, lanzador, escritorio y celular en Moderno y Studio con base Moderno | `web/src/os/iconos-modernos.jsx` |
| **Objetos de época** | 33 | Prado, Cristal y Vidrio: carpetas, globos y calendarios en tres cuartos | `web/src/os/iconos-objetos.jsx` |
| **Placas de época** | Una por app | Prado, Cristal, Vidrio, Mosaico y Aluminio: el mismo pictograma con otro material | `web/src/os/iconos-epoca.jsx` + `epocas.css` |

**Apps con ícono Moderno propio (45):** launchpad, files, docs, sheets, slides, editor, gallery, fotos, music, video, cine, pdf, mail, calendar, tasks, worlds, contacts, chat, whatsapp, terminal, vault, comprimidos, dns, web, descargas, anuncios, paint, diagrams, whiteboard, code, nas, donar, control, admin, settings, store, trash, almacen, games, contenedores, convertidor, velocidad, grabadora, ddns y autenticador.

Una app sin ícono Moderno propio usa su placa de color con el símbolo de la interfaz.

### Cómo se dibuja un ícono Moderno

- **Lienzo:** cuadrícula de **48 × 48**, con un cuadro de esquinas de 13 px (28 %).
- **Fondo:** el color de la app con volumen, que Sotos genera solo:
  - arriba 78 % del color con blanco y abajo 84 % con negro;
  - una luz suave en la esquina de arriba a la izquierda;
  - un filo blanco al 16 %.
- **Glifo:** dos tonos encima del fondo, con una sombra de su mismo color y una escala de 1,07.

Clases del glifo:

| Clase | Color |
|---|---|
| `w` | Blanco |
| `t` | Tinte claro del color de la app (30 % con blanco) |
| `d` | Tono oscuro del color de la app (70 % con negro), para detalles |
| `sw` / `st` | Trazos en blanco o en tinte (sin relleno) |

Cada ícono es una entrada `[color, glifo]` en `iconos-modernos.jsx`:

```jsx
// autenticador: escudo con reloj
autenticador: ["#2f7a62", <>
  <path className={W} d="M24 9.5l12 4.2v9.4c0 7-5 12.2-12 15.4-7-3.2-12-8.4-12-15.4v-9.4z" />
  <circle className={T} cx="24" cy="23" r="6.5" />
  <path className={D} d="M23 19h2v4.2l2.8 1.7-1 1.7-3.8-2.3z" />
</>],
```

**Reglas del dibujo:**

- Deja unos 9 px de margen dentro del cuadro: el glifo vive entre 9 y 39.
- Una sola idea por ícono: un objeto reconocible, no una escena.
- Blanco para la pieza principal y tinte para la secundaria. El tono oscuro solo para detalles pequeños.
- Nada de texto dentro del ícono, ni brillos de neón.
- El color de fondo debe ser vivo y distinto de los íconos vecinos del dock.

### Tamaños de ícono

| Lugar | Tamaño |
|---|---|
| Dock flotante (Moderno) | 48 × 48 px |
| Riel lateral (Studio) | 50 × 50 px |
| Celular, inicio Bahía y Cajón | Cuadrícula de 4 columnas (Cajón tiene 5 favoritas abajo) |
| Formas en Studio | Redondeados (28 %), Círculos o Cuadrados |

### Agregar un símbolo de la interfaz

Los 401 símbolos son un subconjunto de la fuente, para que pese poco. Para usar uno nuevo:

1. Escribe su nombre en el código, por ejemplo `<Ic name="square" />`.
2. Corre `node scripts/iconos.mjs`: busca los nombres usados en el código y regenera la fuente y `iconos.json`.
3. Si el nombre coincide con una palabra común y el guion lo excluye, agrégalo a la lista de incluidos del guion.

Si falta un símbolo, el navegador muestra su nombre en texto, como pasó con «SQUARE» en Transparencias.

## 5. El dock

| Forma | Dónde | Medidas |
|---|---|---|
| **Flotante** (`float`) | Moderno; Studio con «Flotante» | Íconos de 48 px, separación de 7 px, relleno de 7 × 9 px, esquinas de 18 px, a 12 px del borde de abajo |
| **Barra abajo** (`bar`) | Studio con «Barra abajo»; temas clásicos | Ocupa todo el ancho abajo |
| **Riel lateral** (`rail`) | Studio con «Riel lateral»; Grafito | 64 px de ancho a la izquierda, íconos de 50 px; la barra de arriba se corre para dejarle espacio |

**Comportamiento:**

- **Al pasar el cursor**, el ícono sube 4 px en el dock flotante. Con vidrio sube con un rebote suave de 0,18 s. En el riel solo se aclara.
- **App abierta:** una raya de 14 × 3 px con el color de acento debajo del ícono. En el riel es una raya vertical de 3 × 24 px a la izquierda.
- **Separador:** una línea de 36 px entre las apps fijas y las abiertas.
- **Etiquetas:** aparecen encima del ícono (62 px), o a la derecha en el riel.
- **Orden:** cada persona elige qué apps van fijas y en qué orden (clic derecho en un ícono → «Mantener en el Dock» o «Quitar del Dock»; también se arrastran para reordenarlos).
- **Bandeja abajo:** cuando la bandeja está abajo a la derecha, el dock flotante se corre para no tocarla y se desplaza si hay muchas apps.
- **Ventanas maximizadas:** dejan libres 80 px abajo para el dock flotante.

## 6. Transparencias (vidrio)

Se encienden con `data-glass="1"`, solo en Moderno y Studio. El código vive en `web/src/os/vidrio.css`.

| Variable | Valor | Uso |
|---|---|---|
| `--gl-blur` | `blur(26px) saturate(170%)` | Desenfoque y saturación del fondo detrás del vidrio |
| `--gl-chrome` | Color de la barra al 58 % | Barra, bandeja, dock, lanzador, ajustes rápidos |
| `--gl-chrome-2` | Color de los paneles al 52 % | Buscador, tarjetas y botones dentro de los paneles |
| `--gl-edge` | Blanco al 14 % (22 % en modo claro) | Filo de luz del borde |
| `--gl-lift` | Línea blanca interior al 10 % | Brillo fino arriba |
| `--gl-tint` | Superficie al 70 % | Barra de título de las ventanas |
| `--gl-pop` | Superficie al 78 % | Menús contextuales y avisos |

**Qué se vuelve vidrio y qué no:**

- **Vidrio:** barra, bandeja, dock, lanzador, ajustes rápidos, menús, avisos y la barra de título de las ventanas.
- **Sólido siempre:** el contenido de las ventanas, para que documentos, tablas y textos se lean bien.

**Cuándo se apaga solo:**

- Si la persona elige «Sólido» en Ajustes → Apariencia → Transparencias.
- Si el sistema pide «reducir transparencia» (`prefers-reduced-transparency`).
- Si el navegador no soporta `backdrop-filter`: vuelve a los colores sólidos.

Al diseñar, el vidrio toma el color del fondo. Un fondo muy contrastado (blanco puro junto a negro) hace que la barra cambie mucho de tono según dónde caiga. Los fondos de Sotos usan degradados suaves por eso.

## 7. Fondos de pantalla

Sotos trae **48 fondos** en cuatro grupos (`web/src/os/wallpapers.js`):

| Grupo | Cantidad | Fondos | Cómo se hacen |
|---|---|---|---|
| **Fotos y arte en 4K** (`PHOTO_WALLS`) | 27 | **Ondas, Ondas de noche y Laguna** (arte propio), más fotos de dominio público | Archivos `.jpg` en `web/public/fondos/` |
| **Ilustrados** (`WALLS`) | 9 | Páramo, Cerros, Cafetal, Caño, Tatacoa, Caribe, Papel, Tinta, Noche | Dibujados por código a la resolución exacta de la pantalla |
| **Cielos** (`ANIME_WALLS`) | 5 | Verano, Arrebol, Ciudad, Estrellas, Mar de nubes | Dibujados por código |
| **Épocas** (`ERA_WALLS`) | 7 | Prado, Cristal, Vidrio, Mosaico, Aluminio, Núcleo, Circuito | Dibujados por código |

Además, cada persona puede usar su propia imagen (clic derecho en el escritorio → Cambiar fondo, o desde Archivos).

### Agregar un fondo en 4K

1. **Prepara la imagen:**
   - 3840 × 2160 px en `.jpg`, con calidad de 85 a 90 (entre 250 y 600 KB);
   - una miniatura de 480 px de ancho con el mismo nombre más `-mini`, por ejemplo `ondas.jpg` y `ondas-mini.jpg`.
2. **Copia los dos archivos** a `web/public/fondos/`.
3. **Agrega una línea** en `PHOTO_WALLS`:

   ```js
   { id: "foto-ondas", file: "ondas", name: "Ondas", hint: "Capas de azul con luz de la mañana" },
   ```

4. **Si la imagen es de otra persona**, agrega `author`, `license` y `source`. Sotos muestra el crédito en Ajustes. Anótalo también en `web/public/fondos/CREDITOS.txt`.
5. **Usa solo imágenes propias o con licencia libre** (CC0, dominio público). Nunca fondos de otros sistemas operativos.

**Qué hace bueno un fondo para Sotos:**

- La parte de abajo tranquila, porque ahí va el dock.
- La esquina de arriba a la derecha sin detalles fuertes, porque ahí van los widgets.
- Degradados suaves que el vidrio pueda tomar sin manchas.
- Que se vea bien recortado a 16:10, 16:9 y vertical (celular).

## 8. Variables CSS

Para quien escriba CSS de un tema: estas son las variables que leen las ventanas, las apps y el escritorio.

### Superficies y texto (todas las personalidades)

| Variable | Uso |
|---|---|
| `--surface`, `--surface-2`, `--surface-3` | Fondo de ventanas, barras laterales y elementos hundidos |
| `--text`, `--text-dim`, `--text-faint` | Texto principal, secundario y de apoyo |
| `--border`, `--border-strong` | Líneas finas y bordes de controles |
| `--hover` | Fondo al pasar el cursor |
| `--accent` | Color de acento |
| `--ui` | Fuente de la interfaz |
| `--win-radius` | Esquinas de las ventanas |
| `--win-shadow`, `--win-border` | Sombra y borde de las ventanas |
| `--shadow-card` | Sombra de tarjetas, menús y widgets |

Moderno define estas variables para claro y oscuro en `web/src/os/moderno.css`.

### El «cromo» de Moderno (barra, dock, lanzador, ajustes rápidos)

| Variable | Moderno | En Studio sale de |
|---|---|---|
| `--mo-chrome` | `#0f1830` | Barra y dock |
| `--mo-chrome-2` | `#17233d` | Paneles |
| `--mo-line` | `#27375a` | Mezcla de paneles con texto (16 %) |
| `--mo-ink` | `#e4ebf8` | Texto |
| `--mo-dim` | `#93a3c4` | Texto al 62 % |
| `--mo-ok` / `--mo-bad` | `#4cc38a` / `#e5675a` | Igual que en Moderno |
| `--mo-shadow` | Sombra larga y suave | Igual que en Moderno |

Studio escribe sus colores en `--st-bar`, `--st-panel`, `--st-text`, `--st-line` y `--st-hover`, y los pasa al cromo con `[data-studio="1"]`.

## 9. El celular

En pantallas angostas Sotos cambia a una interfaz de teléfono y conserva el tema: personalidad, modo, acento, fondo y vidrio. La persona elige una de tres pantallas de inicio en Ajustes → Apariencia → En el celular:

| Inicio | Cómo es |
|---|---|
| **Bahía** (por defecto) | Páginas de apps en 4 columnas, reloj con el almacenamiento, 4 favoritas abajo y una barra para volver al inicio |
| **Mosaico vivo** | Mosaicos de colores que se actualizan (reloj, calendario, almacenamiento) y la lista de la A a la Z deslizando a un lado |
| **Cajón** | Reloj, buscador, tarjeta de tu nube, 5 favoritas y el cajón con todas las apps |

Prueba siempre un tema nuevo a 390 px de ancho, el tamaño de un teléfono común.

## 10. Apps de la Tienda y el tema

Las apps hechas con el [SDK](../sdk/README.md) reciben el tema del escritorio en vivo:

| Lo que reciben | Ejemplo |
|---|---|
| `data-sotos-theme` en `<html>` | `dark` o `light` |
| `data-sotos-skin` en `<html>` | `moderno` (la principal), `sotos`, `grafito`… |
| `--sotos-accent` | El color de acento |
| El evento `theme` | `sotos.on("theme", (t) => …)` cuando la persona cambia algo |

Para que una app se vea bien en Moderno:

```css
:root { --fondo: #f7f9fd; --texto: #152036; --linea: rgba(21, 32, 54, .1); }
:root[data-sotos-theme="dark"] { --fondo: #172036; --texto: #e6ecf8; --linea: rgba(230, 236, 248, .09); }
button.primario { background: var(--sotos-accent); color: #fff; border-radius: 8px; }
```

## 11. Crear un tema nuevo en el código

Para un tema que vaya más allá de Studio (otra barra, otro dock, otros íconos):

1. **Elige un id** corto y sin tildes, por ejemplo `bruma`. Será el valor de `data-skin`.
2. **Escribe una hoja de estilos** `web/src/os/bruma.css`, con todo bajo `[data-skin="bruma"]`:
   - las variables de la sección 8, para claro y oscuro;
   - la barra (`.menubar`), el dock (`.dock`), las ventanas (`.window`, `.titlebar`), los menús (`.ctx-menu`), los widgets y la pantalla de acceso (`.login-*`).
3. **Impórtala** junto a las demás en `web/src/main.jsx`.
4. **Agrégalo a la lista de temas** de Ajustes → Apariencia (`apps4.jsx`) y, si lleva su propio dock o lanzador, a la elección de `dockPos` en `shell.jsx`.
5. **Fondo y sonidos:** si trae fondo propio, súmalo a `wallpapers.js` (sección 7). Si trae sonidos, súmalos a `sonidos.js`.
6. **Íconos:** si dibuja íconos propios, sigue la cuadrícula y las clases de la sección 4.
7. **Pruebas:** corre `npm test` y revisa la lista de abajo.

## 12. Tema con imágenes hechas por IA (ejemplo: tema anime)

Lo que hay que pedirle a la herramienta de imágenes, con medidas exactas, para que todo encaje en Sotos.

### Paquete mínimo

| Pieza | Cantidad | Medida | Formato | Nombre del archivo |
|---|---|---|---|---|
| Fondo claro | 1 | 3840 × 2160 | `.jpg` (calidad 85–90) | `anime-dia.jpg` |
| Fondo oscuro | 1 | 3840 × 2160 | `.jpg` | `anime-noche.jpg` |
| Fondo de celular (opcional) | 1–2 | 1290 × 2796 | `.jpg` | `anime-dia-movil.jpg` |
| Miniaturas de fondo | Una por fondo | 480 px de ancho | `.jpg` | `anime-dia-mini.jpg` |
| Íconos de apps | Hasta 45 (los de la sección 4) | 512 × 512 (Sotos los reduce a 48) | `.png` con fondo transparente o `.svg` | `files.png`, `docs.png`, `mail.png`… (el id de la app) |
| Logo o mascota (opcional) | 1 | 1024 × 1024 | `.png` transparente | `mascota.png` |

### Cómo pedir los fondos

**Composición:**
- **Abajo, tranquilo:** el 15 % inferior sin detalles fuertes, porque ahí va el dock.
- **Arriba a la derecha, despejado:** ahí van el reloj y el clima.
- **Personajes a un lado,** nunca en el centro: las ventanas se abren en el centro y los taparían.
- **Sin texto, firmas ni logos** dentro de la imagen.

**Color:**
- Una paleta de dos o tres tonos principales.
- El vidrio toma el color del fondo: si la imagen es muy saturada o tiene blanco puro junto a negro, la barra y el dock cambian mucho de tono.

**Medidas:** 16:9 a 3840 × 2160. Revisa que también se vea bien recortado a 16:10 (1920 × 1200) y en vertical.

Ejemplo de instrucción para la herramienta:

> Ilustración anime de paisaje, 16:9, 3840 × 2160, cielo amplio en la mitad de arriba, personaje pequeño en el tercio izquierdo, parte de abajo tranquila con pasto suave, paleta azul y rosa pastel, luz de tarde, sin texto, sin marcas de agua.

### Cómo pedir los íconos

Para que el dock se vea ordenado, los 45 íconos deben ser de la misma familia:

- **Mismo cuadro:** todos con la misma forma de fondo (cuadro redondeado al 28 %), del mismo tamaño y con el mismo margen interior (unos 18 % por lado).
- **Misma luz:** la luz viene siempre del mismo lado (arriba a la izquierda) y con el mismo tipo de sombra.
- **Un color por app,** que se distinga del vecino en el dock (archivos amarillo, correo azul, música rojo…).
- **Un objeto por ícono,** reconocible a 48 px: una carpeta, un sobre, una nota musical. Nada de escenas ni texto.
- **Fondo transparente** alrededor del cuadro.

Pide primero 3 o 4 íconos de prueba (archivos, correo, música, ajustes), míralos juntos a 48 px y solo entonces pide el resto con la misma instrucción.

### Cómo entra el tema en Sotos

1. **Fondos:** van a `web/public/fondos/` y a `PHOTO_WALLS` (sección 7). En el campo `hint` anota que es arte generado y con qué herramienta.
2. **Colores:** elige acento, barra, paneles y texto a partir del fondo y guárdalos en Studio. El `.json` exportado (sección 3) es la base del tema.
3. **Íconos:** para que reemplacen a los de Moderno solo cuando el tema esté activo, se agregan como una familia nueva junto a `iconos-modernos.jsx`, con el mismo id de app (sección 11).
4. **Licencia:** revisa que la herramienta permita uso comercial y redistribución de lo que genera, y anótalo en `CREDITOS.txt`.

## 13. Lista de revisión antes de publicar

- [ ] El texto se lee sobre la barra, los paneles y las ventanas (contraste de 4,5 : 1 o más).
- [ ] Funciona en claro y en oscuro.
- [ ] Funciona con transparencias encendidas y con «Sólido».
- [ ] El dock no tapa ventanas maximizadas ni la bandeja.
- [ ] Ningún ícono muestra su nombre en texto (falta un símbolo: corre `scripts/iconos.mjs`).
- [ ] Se ve bien en el celular (390 px) en las tres pantallas de inicio.
- [ ] Las apps de la Tienda toman el modo y el acento.
- [ ] Las animaciones respetan «reducir movimiento».
- [ ] La pantalla de acceso y la de carga tienen el estilo del tema.
- [ ] Imágenes y fuentes propias o con licencia libre, con su crédito.

**Estilo de Sotos:** superficies limpias, vidrio sobrio y colores con identidad. Nada de brillos de neón, botones con resplandor ni degradados morado-azul.

---

© 2026 Sebastian Sotomontes · Licencia MIT
