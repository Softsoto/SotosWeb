# SDK de Sotos

Crea apps para la Tienda de Sotos con HTML, CSS y JavaScript. Tu app corre en su propia ventana del escritorio, abre y guarda archivos en Sotos Drive con el selector del sistema, guarda sus datos en la cuenta de cada persona, manda avisos y sigue el tema claro u oscuro.

```
sdk/
  sotos-sdk.js        el SDK (las apps lo cargan desde /sdk/sotos-sdk.js)
  sotos-sdk.d.ts      tipos para el autocompletado del editor
  manifest.mjs        las reglas de sotos-app.json (las usa también el servidor)
  crear-app.mjs       crea el esqueleto de una app nueva
  empaquetar-app.mjs  revisa la app y la empaqueta en .zip
  ejemplos/notas-md/  app completa de ejemplo: notas Markdown con vista previa
```

## Empezar en 3 pasos

```bash
node sdk/crear-app.mjs lista-compras "Lista de compras"   # 1. crea la carpeta lista-compras/
# 2. edita lista-compras/index.html, app.js y estilo.css
node sdk/empaquetar-app.mjs lista-compras                 # 3. → lista-compras-1.0.0.zip
```

Instala el `.zip` en **Administración → Apps → Instalar una app (.zip)**. La app aparece en la Tienda y cada persona la agrega a su cuenta. Para actualizarla, sube la versión nueva: reemplaza a la anterior y conserva los datos de cada persona.

## sotos-app.json

```json
{
  "id": "lista-compras",
  "name": "Lista de compras",
  "version": "1.0.0",
  "description": "Una frase que diga qué hace.",
  "author": "Tu nombre",
  "icon": "shopping_cart",
  "color": "#4f7a3a",
  "category": "Productividad",
  "entry": "index.html",
  "width": 900,
  "height": 620,
  "permissions": ["storage", "notify"],
  "opens": [],
  "homepage": "https://…"
}
```

| Campo | Qué es |
|---|---|
| `id` | 2-30 letras minúsculas, números o guiones. Único en el servidor; no puede ser el de una app de Sotos. |
| `version` | `mayor.menor.parche` (1.0.0). |
| `icon` | Nombre de un ícono de [Material Symbols](https://fonts.google.com/icons) (ej. `edit_note`). |
| `entry` | La página que se abre (por defecto `index.html`). Usa rutas relativas dentro de la app. |
| `permissions` | Lo que la app puede pedir. Se muestran en la Tienda antes de instalarla. |
| `opens` | Extensiones que la app sabe abrir (`["md","txt"]`): aparece **Abrir con** en Archivos. Requiere `files.read`. |
| `hosts` | Sitios de internet a los que se conecta la app (con el permiso `net`). Se muestran en la Tienda antes de instalarla. |

### Permisos

| Permiso | Para qué |
|---|---|
| `files.read` | Abrir los archivos **que la persona elija** en el selector (o le dé con «Abrir con»). La app nunca ve el resto del Drive. |
| `files.write` | Guardar con «Guardar como» donde la persona elija, y reescribir archivos que ya le dio. |
| `storage` | Guardar datos propios de la app en la cuenta de cada persona (hasta 8 MB). |
| `notify` | Mandar avisos a la campana de notificaciones. |
| `user` | Ver el nombre y el idioma de quien usa la app. |
| `net` | Conectarse a internet, **solo** a los sitios que la app declara en `hosts` (ej. `["api.open-meteo.com", "*.wikipedia.org"]`). Sotos hace la petición por la app: no hay problemas de CORS, solo se permite HTTPS y nunca llega a direcciones de la red privada. |
| `microphone` | Usar el micrófono con `navigator.mediaDevices.getUserMedia` (el navegador además se lo pregunta a la persona). |
| `camera` | Usar la cámara, igual que el micrófono. |
| `nas.read` | Ver los volúmenes, el estado y las alertas de los discos del servidor (`sotos.nas`). Solo funciona si quien usa la app es administrador, y es **solo lectura**: ninguna app puede formatear, montar ni borrar nada. |

**Aislamiento.** Cada app corre en un origen opaco (`sandbox` sin `allow-same-origin`) y con una CSP propia:
- Solo puede cargar sus archivos y los de Sotos. Las librerías van dentro del `.zip`, sin CDN.
- No tiene salida directa a internet (`connect-src 'self'`): la red va por `sotos.net.fetch`.
- Las imágenes y los medios externos solo pueden venir de los sitios declarados en `hosts`.
- No hay `localStorage` (usa `sotos.storage`) y los workers se crean desde un `blob:`.

## La API

Carga el SDK en tu HTML y usa el objeto global `sotos`. Todo devuelve promesas.

```html
<script src="/sdk/sotos-sdk.js"></script>
```

```js
const info = await sotos.ready;          // { app: { id, name, version }, lang, theme: { dark, accent }, layout: { mobile, touch, width, height }, user? }

// archivos (la persona elige; tu app solo recibe lo que eligió)
const [f] = await sotos.files.pick({ exts: ["md", "txt"], multiple: false });   // [] si cancela
const texto = await (await sotos.files.read(f)).text();                        // Blob
const nuevo = await sotos.files.save({ name: "nota.md", data: texto });       // «Guardar como» → archivo o null
await sotos.files.write(nuevo, "contenido nuevo");                            // reescribe uno que ya te dieron
const carpeta = await sotos.files.pickFolder();                               // la persona elige una carpeta
await sotos.files.saveIn(carpeta, { name: "foto.webp", data: blob });         // varios archivos sin preguntar cada vez
const recientes = await sotos.files.recent();                                 // los que ya le dieron a tu app antes: se leen sin volver a elegirlos
await sotos.files.forget(recientes[0]);                                       // y se pueden sacar de esa lista

// datos de la app (por persona)
await sotos.storage.set("ajustes", { fuente: 16 });
const ajustes = await sotos.storage.get("ajustes");   // null si no existe
await sotos.storage.remove("ajustes"); const claves = await sotos.storage.keys();

// internet (permiso «net» + «hosts»): mismo estilo que fetch
const r = await sotos.net.fetch("https://api.open-meteo.com/v1/forecast?latitude=4.6&longitude=-74.1&current=temperature_2m");
const clima = await r.json();                          // también r.text() y r.blob()
// las consultas GET iguales se reusan durante un minuto; para datos en vivo:
const iss = await (await sotos.net.fetch("https://api.wheretheiss.at/v1/satellites/25544", { fresh: true })).json();

// avisos, ventana y eventos
sotos.notify({ title: "Listo", body: "Se exportó tu lista" });
sotos.window.setTitle("Compras de diciembre");
sotos.on("theme", (t) => console.log(t.dark, t.accent));   // cambia en vivo
sotos.on("open", (archivo) => abrir(archivo));             // «Abrir con» desde Archivos
sotos.on("layout", (l) => l.mobile ? vistaCelular() : vistaNormal());

// discos del servidor (permiso «nas.read», solo administradores, solo lectura)
const vols = await sotos.nas.volumes();   // [{ name, fstype, size, used, avail }]
const alertas = await sotos.nas.alerts(); // [{ level: "aviso"|"critico", title, detail, since }]
```

Un archivo es `{ id, name, size, type, ext, mtime }`. Los que vienen de «Desde este equipo» traen `local: true`: se pueden leer, pero para guardarlos en Sotos usa `files.save`.

Si un permiso falta, la promesa se rechaza con `error.code === "permission"`.

### Tema

El SDK pone `data-sotos-theme="dark"` o `"light"` en `<html>`, `data-sotos-skin` con la personalidad del escritorio (`moderno` es la principal) y la variable CSS `--sotos-accent` con el color de acento de la persona:

```css
:root { --fondo: #f6f1e7; --texto: #2b2622; }
:root[data-sotos-theme="dark"] { --fondo: #1d1a17; --texto: #ece6dc; }
button.principal { background: var(--sotos-accent); }
```

### Celular

Sotos se usa mucho desde el celular, y ahí cada ventana ocupa la pantalla entera. Tu app tiene que verse bien desde 360 px de ancho.

- El SDK pone `data-sotos-mobile` en `<html>` cuando la app se ve en un celular **o** en una ventana de menos de 620 px, y `data-sotos-touch` si la pantalla es táctil. `sotos.layout` y el evento `layout` dan lo mismo en JavaScript.
- Pon `<meta name="viewport" content="width=device-width, initial-scale=1">` en tu `index.html`.
- Patrón recomendado: barra lateral → pestañas arriba o lista que abre el detalle; tablas → tarjetas; botones de al menos 40 px.

```css
html[data-sotos-mobile] .lateral { display: none; }
html[data-sotos-mobile] .tabla thead { display: none; }
html[data-sotos-mobile] .tabla tr { display: grid; }
html[data-sotos-touch] button { min-height: 40px; }
```

`empaquetar-app.mjs` avisa si tu `index.html` no tiene la etiqueta `viewport`.

## Seguridad: cómo corre tu app

- Se sirve con `Content-Security-Policy: sandbox` y se muestra en un `<iframe sandbox>` **sin** `allow-same-origin`: tiene un origen propio y opaco. No puede leer la sesión, las cookies ni llamar a la API de Sotos.
- Todo pasa por el SDK (`postMessage`), y el escritorio revisa los permisos del manifiesto en cada llamada.
- A los archivos solo llega lo que la persona elige en el selector del sistema.
- Por el aislamiento **no** hay `localStorage`, `sessionStorage`, `indexedDB` ni cookies: usa `sotos.storage`. `empaquetar-app.mjs` te avisa si tu código los usa.
- Puedes usar `fetch` a servicios externos que acepten CORS, módulos JS (`type="module"`), WebAssembly, `<canvas>`, audio y video.

## Probar mientras desarrollas

1. Arranca Sotos en tu equipo (`npm run dev` en `web/` y el servidor en `server/`).
2. Empaqueta e instala tu app; para cada cambio vuelve a empaquetar y subir el `.zip` (se actualiza en el sitio).
3. Abre la consola del navegador: los errores de tu app aparecen ahí, en el marco de la app.

## Licencia

El SDK, las herramientas y el ejemplo son MIT. Tus apps son tuyas: elige la licencia que quieras.

© 2026 Sebastian Sotomontes
