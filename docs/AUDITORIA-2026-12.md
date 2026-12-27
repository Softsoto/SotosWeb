# Auditoría de Sotos Web — diciembre de 2026

Revisión de la versión **3.12** atacando lo nuevo: otras nubes (rclone), búsqueda dentro de documentos, IA opcional, OpenID Connect y passkeys, más las cabeceras del servidor y las librerías del escritorio. La anterior está en [AUDITORIA-2026-11.md](AUDITORIA-2026-11.md).

Cómo se hizo:
- Lectura del código de cada módulo nuevo buscando cómo saltarse sus controles.
- Cada ataque se repitió en un Sotos de prueba instalado desde cero (`tests/identidad.test.mjs`, prueba «seguridad 3.12»). La prueba falla si el ataque vuelve a funcionar.
- Las librerías se revisaron con `npm audit`, y las apps afectadas se abrieron en un navegador real.

Resultado: **9 hallazgos, todos corregidos**. Pruebas: **107 de 107**.

## 1. Altos

| # | Hallazgo | Cómo se corrigió | Prueba |
|---|---|---|---|
| N-01 | **Nubes: inyección de opciones en rclone.** Lo que la persona escribía en el formulario (usuario, contraseña, dirección) llegaba a rclone como argumento. Un valor como `--log-file=/ruta` se leía como opción: cualquier cuenta podía hacer que el servidor creara o sobrescribiera un archivo donde quisiera. Confirmado con rclone 1.76: el archivo se creaba. | Las opciones van antes de un `--` que corta su lectura. Desde ahí, todo es texto y queda guardado tal cual en la configuración. | Un usuario `--log-file=…` y una contraseña `--dump=bodies`: no se crea ningún archivo. |
| N-02 | **Nubes: el filtro de red interna era débil.** Usaba una lista propia que dejaba pasar `[::ffff:127.0.0.1]`, `0x7f.1`, `2130706433`, CGNAT (100.64/10) y nombres públicos que apuntan a 127.0.0.1. Una cuenta normal podía conectar WebDAV, SFTP, FTP o S3 a servicios internos del servidor. | Usa el mismo filtro que el resto de Sotos (`server/red.mjs`) y además pregunta al DNS: si el nombre apunta a una dirección interna, se rechaza. | Cinco direcciones disfrazadas: las cinco dan 403. |
| N-03 | **Búsqueda: mostraba lo que hay dentro de las carpetas con contraseña.** El índice guarda el texto de todos los archivos, y la búsqueda devolvía el nombre y un fragmento sin pedir la contraseña. | Los resultados de una carpeta con contraseña que no se ha abierto se omiten por completo, ni el nombre ni el fragmento. Al abrirla, sí aparecen. | Cerrada: 0 resultados. Abierta: aparece. |
| N-04 | **IA: podía resumir un archivo de una carpeta con contraseña.** | La IA pide la carpeta abierta, igual que el resto de Sotos (error 423). | Cerrada: 423. |
| P-01 | **Passkeys: una respuesta capturada se podía reenviar.** El reto valía 5 minutos y no se marcaba como usado. Las passkeys de Apple y Google no llevan contador, así que la detección de copias tampoco lo frenaba. | Cada reto sirve una sola vez (registro y entrada). | La misma respuesta dos veces: la segunda da 400. |
| P-02 | **Passkeys: no exigían huella, cara ni PIN.** Bastaba tocar una llave USB robada, y eso además saltaba la verificación en dos pasos. | Se pide y se comprueba la verificación del usuario. Una passkey sin ella no entra. | Solo «presencia», sin verificación: 401. |
| O-01 | **OIDC: unía cuentas por un correo no confirmado.** Si el proveedor no mandaba `email_verified`, Sotos lo daba por bueno. En un proveedor donde cada persona edita su correo, alguien podía poner el del administrador y entrar a su cuenta. | Solo se une por correo si el proveedor dice `email_verified: true`. | Sin el dato y con `false`: no entra ni se crea sesión. |

## 2. Medios

| # | Hallazgo | Cómo se corrigió | Prueba |
|---|---|---|---|
| N-05 | **Nubes: la cuota se podía saltar mintiendo el tamaño.** Al traer un archivo, se usaba el tamaño que mandaba el navegador (o la nube). Diciendo «1 byte» se podía traer un archivo de cualquier tamaño, por encima de la cuota y del máximo por archivo, y llenar el disco. | Se cuentan los bytes que llegan de verdad. Al pasar la cuota o el máximo, rclone se detiene y se borra lo bajado a medias. | Cuota de 10 MB, archivo de 11 MB anunciado como 1 byte: 507 y no queda nada. |
| L-01 | **Librerías del escritorio con fallos conocidos:** 20 avisos (1 crítico, 14 altos, 2 medios y 3 bajos). Los que llegan al navegador son DOMPurify (limpieza de HTML, dentro de Monaco), lodash-es (inyección de código y contaminación de prototipos, dentro de Excalidraw), nanoid y KaTeX. | `npm audit fix` y versiones corregidas forzadas (`overrides` en `web/package.json`) sin cambiar de versión mayor las apps. `image-size` y `unzipper` (de PptxGenJS y ExcelJS) solo se usan en Node.js y no llegan al navegador; igual quedan actualizadas. | `npm audit`: 0. GitHub Actions falla si aparece uno alto o crítico. Pizarra, Código, Hojas de cálculo y Presentaciones abiertas y usadas en un navegador real, sin errores. |

## 3. Endurecimiento

| Punto | Estado |
|---|---|
| HSTS | **Hecho**: `Strict-Transport-Security` de un año cuando la petición llega por HTTPS (directo o con `TRUST_PROXY`). Por HTTP plano no se manda. |
| `nosniff` en todas las respuestas | **Hecho**: también API, WebDAV y CalDAV. |
| CSP del escritorio | **Hecho**: `object-src 'none'; base-uri 'self'; frame-ancestors 'none'`. Las apps conservan su propia CSP, más estricta. |
| Errores de rclone | **Corregido**: devolvían «Error interno» (500) en vez del motivo real. |
| Avisos de dependencias | **Hecho**: Dependabot semanal para el escritorio y WhatsApp, y revisión en cada cambio. |
| Cómo avisar de un fallo | **Hecho**: [SECURITY.md](../SECURITY.md) con aviso privado por GitHub. |

## 4. Revisado sin hallazgos

- **OIDC:**
  - la firma del `id_token` se comprueba con la clave publicada por el proveedor, y `none` y HS256 no se aceptan;
  - se comprueban emisor, audiencia, caducidad y `nonce`;
  - PKCE S256, y `state` en una cookie firmada de 10 minutos.
- **Passkeys:**
  - origen y `rpId` comprobados;
  - registrar una passkey pide la contraseña.
- **Nubes:**
  - las rutas no aceptan `..`;
  - los tipos que leerían el disco del servidor (`local`, `alias`, `union`) no existen;
  - la configuración de cada cuenta va en su propio archivo con permisos 600;
  - cada conexión solo la ve su dueño.
- **Búsqueda:** cada cuenta solo busca en lo suyo, y la consulta no deja colar sintaxis de FTS5.
- **IA:** apagada por defecto, la clave va cifrada y solo el administrador la configura. Tiene límite de 120 pedidos por hora y cuenta.
- **WebDAV, enlaces desde otras apps:** piden la cabecera `X-Sotos`, respetan las carpetas con contraseña y crean enlaces de solo lectura.

## 5. Lo que sigue abierto

- **DNS rebinding en las nubes:** Sotos revisa la dirección al conectar la nube, pero rclone vuelve a preguntar al DNS en cada uso. Un servidor con DNS de corta duración podría cambiar a una dirección interna después. Afecta solo a cuentas normales que conectan WebDAV, SFTP, FTP o S3 a un servidor propio. Para cerrarlo del todo habría que pasar rclone por un proxy con la IP fijada.
- **Prompt injection en la IA:** un documento puede incluir instrucciones para el modelo. La IA solo devuelve texto a quien la usa, no tiene acceso a nada más, así que el daño se limita a una respuesta engañosa.
- **Sin prueba de penetración externa.** Esta revisión la hizo el propio proyecto.

© 2026 Sebastian Sotomontes
