<p align="center"><img src="docs/banner.png" alt="Sotos Web" width="100%"></p>

<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

<p align="center">Un ordenador completo dentro del navegador: archivos en la nube, Word, Excel y PowerPoint, correo real, calendario, tareas, WhatsApp, terminal y una identidad visual propia. También es un homenaje a inevio.</p>

<p align="center"><a href="https://sotomontes.com/#sotos-web">Ver en sotomontes.com</a> · <a href="#recorrido">Recorrido</a> · <a href="#instalación">Instalación</a> · <a href="#cómo-funciona-por-dentro">Cómo funciona</a> · <a href="#para-desarrolladores">Para desarrolladores</a> · <a href="#novedades">Novedades</a> · <a href="CHANGELOG.md">Historial de cambios</a> · <a href="docs/LINEA-DE-TIEMPO.md">Línea de tiempo</a> · <a href="docs/GUIA-DE-TEMAS.md">Guía de temas</a> · <a href="#seguridad">Seguridad</a> · <a href="#un-homenaje-a-inevio">Homenaje a inevio</a></p>

| Ficha técnica | |
|---|---|
| **Autor** | Sebastian Sotomontes |
| **Tipo** | Escritorio web · ordenador en la nube |
| **Plataforma** | Cualquier navegador moderno (Chrome, Edge, Firefox, Safari), en computador, tableta o celular |
| **Servidor** | Este equipo (Windows, Linux, macOS), servidor Linux, Raspberry Pi 4/5, NAS o Docker |
| **Versión** | 3.12.0 |
| **Estado** | Funcional |
| **Stack** | React 18 · Vite · Node.js 24 · SQLite · IndexedDB · Docker · Caddy · ONLYOFFICE / Euro-Office |
| **Licencia** | [MIT](LICENSE): software libre, también el SDK y el motor de almacenamiento |
| **Repositorio** | Este mismo: código completo, capturas, instaladores e historial. Antes estaba repartido en `SotosWeb-src` y la vitrina; ahora todo vive aquí. |

---

## Qué es

Sotos es un sistema operativo de escritorio que vive en una pestaña del navegador. Tiene ventanas, dock, escritorio con iconos, menú contextual, búsqueda global y más de quince aplicaciones. Los archivos son reales: se guardan en el servidor con tu cuenta y te siguen a cualquier dispositivo, o se quedan en el propio navegador si lo usas como invitado.

Los documentos se abren y se guardan en sus formatos de siempre (`.docx`, `.xlsx`, `.pptx`, `.pdf`), así que cualquier archivo creado en Sotos se puede descargar y seguir editando en otro programa, y al revés.

<p align="center"><img src="docs/capturas/escritorio.webp" alt="Escritorio de Sotos con el tema Moderno y transparencias: la ventana de Archivos sobre el fondo Ondas" width="100%"></p>

## Un homenaje a inevio

<p align="center"><img src="docs/homenaje-inevio.png" alt="Gracias, inevio: banner de homenaje de Sotos Web" width="100%"></p>

Sotos también es un homenaje a **inevio**, aquel escritorio en la nube que demostró hace años que un sistema operativo completo podía vivir en una pestaña del navegador. El tema Grafito, el movimiento de las ventanas y muchas de las funciones de las versiones 2.2 y 2.3 (correo, calendario, tareas, bandeja de recibidos, versiones de archivos, grupos de contactos, presencia y tienda) rinden tributo a lo que inevio hizo posible.

Sotos no usa código, gráficos ni recursos de inevio: todo está escrito desde cero. inevio es una marca de sus respectivos dueños y Sotos no tiene relación con ella.

## Novedades

**Versión 3.12** (19 de diciembre de 2026):

- **Otras nubes dentro de Archivos.** Conecta Google Drive, OneDrive, Dropbox, Box, pCloud, MEGA, WebDAV/Nextcloud, S3, SFTP o FTP. Puedes abrir sus archivos, traerlos a Sotos o enviarles los tuyos (usa [rclone](https://rclone.org), que viene en la imagen Docker). MediaFire no aparece porque no ofrece una forma abierta de conectar aplicaciones.
- **Búsqueda dentro de los documentos.** El buscador (Ctrl + K) encuentra texto dentro de Word, Excel, PowerPoint, OpenDocument, PDF, notas, código y HTML, con el fragmento resaltado.
- **Archivos sin techo.** El árbol de cada cuenta ahora vive en una tabla de la base de datos. Con 20.000 archivos, cada cambio guarda solo lo que cambió.
- **IA opcional.** Conecta Ollama en tu servidor o un servicio compatible con OpenAI para resumir un archivo, hacerle preguntas, redactar correos o explicar código. Viene apagada y la enciende el administrador.
- **Entrar con tu proveedor de identidad (OpenID Connect)**: Authentik, Authelia, Keycloak, Pocket ID, Zitadel… con creación de cuentas y grupos de administradores.
- **Passkeys.** Entra con la huella, la cara o la llave de seguridad, sin contraseña.
- **Moderno es el tema principal** para todos, con **Ondas**, un fondo 4K hecho para Sotos (y sus variantes Ondas de noche y Laguna).
- **Cinco apps nuevas:** Convertidor, Autenticador, Grabadora, Prueba de velocidad y Contenedores.
- **DNS dinámico** con DuckDNS, No-IP, Dynu, FreeDNS y Cloudflare.
- **Word y Excel** abren el editor propio cuando Euro-Office no está encendido.
- **El celular** toma el tema y las transparencias que elegiste.
- **Guía de creación de temas** en [docs/GUIA-DE-TEMAS.md](docs/GUIA-DE-TEMAS.md).
- Mira cómo cambió el diseño desde el primer día en la [línea de tiempo](docs/LINEA-DE-TIEMPO.md).

**Versión 3.11** (11 de diciembre de 2026):

- **Vuelve a ser MIT.** Todo Sotos es otra vez software libre.
- **Almacenamiento (NAS).** Un motor aparte convierte un mini PC con Debian 13 en un NAS: salud de los discos, RAID, pools Btrfs, carpetas compartidas por SMB y SFTP, instantáneas, copias a otro NAS y alertas. Ver [Almacenamiento](#almacenamiento-nas).
- **Transparencias y fondos en 4K.** En Moderno y Studio, la barra, el dock y los paneles son de vidrio esmerilado que toma el color del fondo (se puede apagar). Además hay fondos 4K propios (Ondas, Ondas de noche y Laguna), fotos de dominio público en 4K e íconos con volumen.
- **Cada app en el celular.** Las barras de herramientas se deslizan con el dedo; Mensajes muestra la lista o la conversación, y Música y Calendario se reorganizan. El SDK avisa a las apps cuando están en un celular.
- **WhatsApp personal integrado.** El servidor lo instala, lo enciende y lo vigila desde Administración → Servicios, sin Docker.
- **Terminal con tuberías, redirecciones y comodines.**
- **Carpetas y apps como accesos directos en el escritorio.**
- **App DNS** con 1.1.1.1.
- **Imágenes `.iso`** en el compresor.
- **Pruebas de carga**: 300 personas a la vez y casi tres veces más rendimiento.
- **Se quita el Navegador propio, con su proxy y el navegador virtual (Neko).** Los enlaces se abren en una pestaña nueva de tu navegador. Así hay menos superficie de ataque y menos código que mantener.

**Versión 3.9.0** ([historial completo](CHANGELOG.md)):

- **WhatsApp Business con la API oficial de Meta**: una bandeja compartida para el número de tu empresa, sin riesgo de bloqueo.
- Las instalaciones con git solo avanzan a un commit firmado.
- Sotos usa Docker a través de un **ayudante** aparte, sin tener él mismo acceso de administrador al equipo.

**Versión 3.8.0**, se cierran todos los puntos de la auditoría de seguridad ([detalle](docs/AUDITORIA-2026-11.md)):

- **Bóveda de extremo a extremo**: se cifra en tu navegador.
- **Copias fuera del servidor cifradas** y **actualizaciones firmadas**.
- Cuotas exactas, respaldo de Immich, pruebas automáticas y el clima con MET Norway.
- App **Archivos comprimidos**: ZIP, RAR con contraseña, 7z y TAR.
- Licencias en [docs/LICENCIAS.md](docs/LICENCIAS.md).

**Versión 3.7.0**, versión de **seguridad** que cierra los fallos críticos de la auditoría:

- Red saliente con filtro único y sin DNS rebinding.
- Todas las apps aisladas con CSP.
- Registro cerrado por defecto.

**Versión 3.6.9**, ocho apps nuevas:

- Para el trabajo y la casa: **Facturas**, **Ventas** (CRM), **Horas** y **Finanzas**.
- Con datos en vivo: **Sismos** y **Estación espacial**.
- **Ajedrez** con motor propio y **Datos** para tablas y gráficas.

**Versión 3.6.8**:

- El **SDK puede usar internet** (permiso `net`).
- **Cifrado SOTO en el navegador**.
- Ocho apps nuevas: SOTO, Claves, Clima, Monedas, Enciclopedia, Tablero, Visor 3D y Editor de fotos.

**Versión 3.6.7**, **diez apps nuevas en la Tienda**: Lector de libros, Solitario, Palabras, Rompecabezas, Caja de ritmos, Afinador, Pixel art, Memes y stickers, Diario, y Películas y series.

**Versión 3.6.6**:

- **Carpetas con contraseña** en Archivos y en la Bóveda.
- La Bóveda guarda **carpetas enteras**.
- Se pueden **seleccionar varios elementos arrastrando un recuadro**.

**Versión 3.6.5**: los enlaces para compartir se ven y se abren desde la ventana de compartir, usan la dirección pública de Sotos y avisan si solo funcionan dentro de casa.

**Versión 3.6.4**: **actualizar con un botón**, también en Docker y en NAS. Cuando sale una versión nueva, el administrador toca «Actualizar» y Sotos se instala, se reinicia y la página se recarga sola.

**Versión 3.6.3**:

- Los enlaces para compartir se copian también entrando por la IP (Docker, NAS, red local).
- **Carpetas del NAS**: ver, reproducir, copiar y guardar archivos en las carpetas compartidas.
- **Administración → Servicios** para instalar Office, Diagramas, Cine o Fotos después de instalar Sotos.

**Versión 3.6.2**: Panel de control y los temas Núcleo y Circuito.

**Versión 3.6**:

- **Temas de época** (Prado, Cristal, Vidrio, Mosaico y Aluminio) con íconos, fondos y sonidos propios.
- **Tu cuenta a un clic** en tu foto.
- **Contribuir y donaciones**, y **descargas al servidor**.

**Versión 3.5**:

- **SDK para crear apps** de la Tienda.
- **Calendario y contactos en el celular** (CalDAV/CardDAV).
- **Recuperar la contraseña por correo**.
- **Copias fuera del servidor**: otro disco, NAS o S3.
- Enlaces con **contraseña, límite de descargas y carpetas para pedir archivos**.
- Un **selector de archivos** común a todas las apps.

**Versión 3.4**:

- **Paquetes de instalación**: instalador `.exe` para Windows, instalador de un solo archivo para Linux, hosting y NAS, y paquete para Synology con Docker.
- **Actualizaciones con un clic** desde Administración.

**Versión 3.3**: **asistente de instalación** para computador, hosting, Synology u otro NAS, con tema oscuro y una presentación de Sotos mientras se instala.

**Versión 3.2**:

- **Cine (Jellyfin)** y **Fotos (Immich)** integrados: cada persona con su propia cuenta y solo sus archivos, sin otra contraseña.
- **Sotos como unidad** en Windows, Mac, Linux o el celular (WebDAV), con una clave por dispositivo.
- **Videollamadas** en los mundos, **avisos con Sotos cerrado**, **app instalable** y **diseño para celular**.
- **Verificación en dos pasos**, **copias de seguridad diarias** y **papelera que se vacía sola**.
- **Interfaz en inglés** y un arranque mucho más liviano.

**Versión 3.1**:

- **Coedición en vivo** de Word, Excel y PowerPoint entre los miembros de un mundo.
- **Buscador general**: apps, archivos, contactos, eventos, tareas, ajustes e internet en un solo lugar.
- **Dock a tu gusto**: arrastra para agregar o quitar, clic derecho para fijar.
- **Mover entre carpetas** arrastrando (las carpetas se abren solas) o con «Mover a…», y «Abrir ubicación del archivo» en la Galería.
- Cambiar el perfil pide tu contraseña, y al instalar se decide si el administrador puede revisar las bóvedas.

**Versión 3.0, lanzamiento oficial**:

- **WhatsApp dentro de Sotos**: cada cuenta vincula su WhatsApp con un código QR y lo usa con la interfaz de Sotos: chats, fotos, videos, audios, documentos y archivos de tu nube.
- **Bóveda secreta**: un espacio oculto y cifrado con tu propia clave; ni el servidor ni un administrador pueden ver lo que guardas.
- **Paint**, **Diagramas** (draw.io), **Pizarra** (Excalidraw) y **Código** (el editor de VS Code), todos guardando en tus archivos.
- **Correo profesional**: varias cuentas, alias con remitente principal, firma y editor en HTML.
- **Películas MKV con audio y subtítulos**: el servidor las prepara una vez sin perder calidad de imagen; luego se ven como un video normal, eligiendo audio y subtítulos.
- **Gestor de transferencias**, **avatares**, **iconos arrastrables**, logo clásico a elegir y un panel de administración para revisar archivos carpeta por carpeta con registro de cada acción.

**Versión 2.3**, Sotos se vuelve tu oficina completa:

- **Correo real** con tus cuentas de Gmail, Outlook, iCloud, Yahoo o cualquier otro proveedor: carpetas, búsqueda, leer, responder, reenviar, destacar, mover y adjuntar archivos de Sotos. Puedes vincular **varias cuentas** y añadir **alias** para enviar desde otras direcciones, por ejemplo tu dominio propio en iCloud+.
- **Calendario y Tareas**: varios calendarios, recordatorios, eventos compartidos en los mundos, importar y exportar `.ics`; listas de tareas con fechas, prioridades y comentarios.
- **Versiones de archivos**: cada documento guarda sus versiones anteriores para verlas, descargarlas o restaurarlas, y una copia de seguridad completa de tu cuenta se exporta e importa desde Ajustes.
- **Enviar a…**: manda uno o varios archivos o carpetas a otra cuenta; llegan a su bandeja de **Recibidos** para aceptarlos o rechazarlos.
- **Personas**: quién está en línea, grupos de contactos y bloqueo.
- **Tienda**: herramientas y juegos que se instalan al instante en tu cuenta, con reseñas de estrellas.
- **Panel de administración**: usuarios, cuotas, registro abierto o cerrado y estadísticas del servidor.
- **ONLYOFFICE o Euro-Office**: editores de oficina completos dentro de Sotos, probados con ambos motores.
- **WhatsApp**: Sotos ejecuta su propio servicio de WhatsApp (una sesión vinculada con código QR) y lo muestra en la app de **WhatsApp**. Las páginas web se abren en una pestaña nueva de tu navegador.
- **Juegos** separados con portadas propias, **11 widgets** (temporizador, calculadora, recientes, reloj mundial, monedas, sistema…), miniaturas de vídeo, carátulas de música, símbolos en las carpetas del sistema, descompresor de `.zip`, `.7z`, `.rar` y `.tar`, y eliminar definitivamente desde la Papelera.

**Versión 2.1**, Sotos se vuelve un lugar para compartir con otras personas:

- **Mundos**: espacios compartidos con tu familia, amigos o equipo, con muro de publicaciones y comentarios, carpeta en común y chat en vivo.
- **Notificaciones**: una campana en la barra superior avisa al instante cuando te invitan a un mundo, te comparten un archivo o alguien publica, comenta o sube algo.
- **Contactos**: agenda propia que importa y exporta `.vcf` (celular, Gmail, Outlook) y reconoce quién ya tiene cuenta en Sotos.
- **Visor de PDF propio**: miniaturas, texto seleccionable, búsqueda dentro del documento, zoom, rotación, imprimir y pantalla completa.
- **Música con carátulas**: título, artista, álbum y portada se leen de las etiquetas de cada MP3.
- **Tema Grafito**: un segundo estilo para todo el sistema, gris y carbón, con dock lateral, ventanas planas y fondo en blanco y negro, en claro y oscuro.

**Versión 2.0**, reconstrucción completa del proyecto original:

- **Archivos reales** con almacenamiento en la nube por cuenta, caché local y funcionamiento sin conexión.
- **Cuentas**, sincronización en vivo entre dispositivos y **enlaces para compartir** con permisos y caducidad.
- **Word, Excel y PowerPoint** que leen y escriben archivos de Office auténticos, con fórmulas y guardado automático.
- **Navegador propio** que abre cualquier página dentro de Sotos gracias a un proxy aislado.
- **Terminal** con comandos reales sobre tus archivos.
- **Identidad visual nueva** de papel y tinta, con ocho fondos ilustrados de paisajes colombianos.
- **Menú contextual** en todo el sistema, también dentro de las páginas web.
- **Instalador** para tres escenarios: tu propio equipo, un servidor o Docker.

## Próximamente: la mascota de Sotos

<p align="center"><img src="docs/capturas/mascota-teaser.gif" width="400" alt="La mascota de Sotos en el escritorio: aparece, saluda, parpadea y mueve el cabello"></p>

Estamos creando la mascota oficial de Sotos. Esto es lo que ya funciona en esta vista previa:

- **Parpadeo natural**, con un parpadeo doble de vez en cuando.
- **Cabello con física**: las coletas se balancean por separado y el flequillo las acompaña.
- **Saludo de bienvenida** al abrir el escritorio, una sola vez.
- Se pausa cuando la pestaña está oculta y respeta el movimiento reducido.

Ya se puede probar como widget: clic derecho en el escritorio → Añadir widget → Mascota.
Vienen más animaciones: saludar con la mano, pensar y celebrar.

## Recorrido

### Acceso

Al abrir Sotos se elige entre iniciar sesión, crear una cuenta o probarlo como invitado. La hora y el fondo del sistema acompañan la pantalla de bienvenida.

<p align="center"><img src="docs/capturas/acceso.webp" alt="Pantalla de acceso de Sotos con el tema Moderno sobre el fondo Ondas" width="100%"></p>

### Archivos

Explorador completo: iconos o lista con columnas, orden por nombre, fecha, tamaño o tipo, selección múltiple, arrastrar y soltar (también carpetas enteras desde el equipo), copiar, cortar, pegar, renombrar, papelera con deshacer, descarga de carpetas como `.zip`, extracción de `.zip` y propiedades de cada elemento. La barra lateral muestra el espacio usado real de tu cuenta.

<p align="center"><img src="docs/capturas/archivos.webp" alt="Archivos en Sotos Drive con el tema Moderno" width="100%"></p>

### Documentos

Editor de texto enriquecido que abre y guarda `.docx` reales: fuentes, tamaños, color, resaltado, listas, alineación, títulos, citas, tablas, imágenes y enlaces. Exporta a PDF, guarda solo mientras escribes y limpia el formato peligroso de lo que se pega desde otras páginas.

<p align="center"><img src="docs/capturas/word.webp" alt="Documento de Word abierto en Sotos" width="100%"></p>

### Hojas de cálculo

Abre y guarda `.xlsx` y `.csv` con varias hojas. Tiene su propio motor de fórmulas (`SUM`, `AVERAGE`, `IF`, `ROUND`, `CONCAT` y más, también con sus nombres en español), selección de rangos con la suma, el promedio y el recuento al pie, autosuma, negrita, cursiva, alineación, copiar y pegar compatible con otras hojas de cálculo y deshacer.

<p align="center"><img src="docs/capturas/excel.webp" alt="Presupuesto con fórmulas en la hoja de cálculo" width="100%"></p>

### Presentaciones

Diapositivas de título y de viñetas, fondos de la paleta de Sotos, reordenar, duplicar y modo presentación a pantalla completa con teclado. Guarda `.pptx` reales que se abren en PowerPoint, y al volver a Sotos se recupera la presentación sin pérdidas.

<p align="center"><img src="docs/capturas/presentaciones.webp" alt="Editor de presentaciones" width="100%"></p>

### Terminal

Una consola con comandos de verdad sobre tus archivos: `ls`, `cd`, `tree`, `mkdir`, `touch`, `cat`, `head`, `tail`, `echo` con redirección, `cp`, `mv`, `rm`, `find`, `grep`, `du`, `wc`, `open` y `download`. Tiene autocompletado con Tab, historial con las flechas y comillas para nombres con espacios.

<p align="center"><img src="docs/capturas/terminal.webp" alt="Terminal con ls -l y neofetch" width="100%"></p>

### Menú contextual en todo el sistema

El clic derecho funciona en cualquier lugar: archivos, escritorio, dock, barras de título (minimizar, maximizar, ajustar a media pantalla), campos de texto (deshacer, cortar, copiar, pegar, buscar en la web), enlaces, imágenes y páginas web abiertas en el Navegador.

<p align="center"><img src="docs/capturas/menu-contextual.webp" alt="Menú contextual sobre una nota de voz, con la opción Convertir a…" width="100%"></p>

### Apariencia y fondos

En Ajustes → Apariencia se elige la personalidad del escritorio (Clásico, Moderno o Studio), las transparencias (vidrio esmerilado o sólido), la pantalla de inicio del celular y los sonidos. Hay ocho fondos ilustrados que Sotos dibuja a la resolución exacta de tu pantalla (Páramo, Cerros, Cafetal, Caño, Tatacoa, Caribe, Papel y Tinta), fotos en 4K de dominio público y cualquier foto propia.

<p align="center"><img src="docs/capturas/fondos.webp" alt="Ajustes, sección Apariencia con el tema Moderno y las transparencias encendidas" width="100%"></p>

### En el celular

En una pantalla angosta Sotos cambia a una pantalla de inicio táctil, con los colores y las transparencias del tema que elegiste. Cada app se abre a pantalla completa y se reorganiza para el dedo.

<p align="center"><img src="docs/capturas/movil-inicio.jpg" alt="Pantalla de inicio de Sotos en un celular" width="38%">&nbsp;&nbsp;<img src="docs/capturas/movil-app.jpg" alt="Prueba de velocidad abierta en un celular" width="38%"></p>

### Convertidor

Convierte video, audio e imágenes entre los formatos más usados (MP4, WebM, MP3, M4A, Opus, FLAC, WAV, JPG, PNG y WebP) en tu propio servidor, con ffmpeg. Se abre desde la app o con clic derecho → «Convertir a…» en Archivos. El archivo nuevo queda junto al original y cuenta en tu espacio; si tarda más de un minuto, Sotos te avisa al terminar.

<p align="center"><img src="docs/capturas/convertidor.webp" alt="Convertidor con una nota de voz lista para pasar a MP3" width="100%"></p>

### Autenticador

Los códigos de verificación en dos pasos de tus cuentas (correo, banco, redes) en una bóveda cifrada con una clave maestra que solo tú conoces. Se agregan con el enlace `otpauth://`, la clave o una imagen del código QR, se copian con un clic (el portapapeles se limpia a los 30 segundos), se cierra sola a los 5 minutos y se respalda en un archivo `.soto`. Se instala desde la Tienda.

<p align="center"><img src="docs/capturas/autenticador.webp" alt="Autenticador con tres cuentas de ejemplo y sus códigos" width="100%"></p>

### Grabadora y Prueba de velocidad

La **Grabadora** graba notas de voz con el micrófono y las guarda en la carpeta Grabaciones. La **Prueba de velocidad** mide la latencia, la bajada y la subida entre tu equipo y tu servidor de Sotos, útil para saber si conviene ver videos o subir carpetas grandes desde donde estás.

<p align="center"><img src="docs/capturas/grabadora.webp" alt="Grabadora de notas de voz" width="49%">&nbsp;<img src="docs/capturas/velocidad.webp" alt="Prueba de velocidad" width="49%"></p>

### DNS dinámico y Contenedores (administración)

**DNS dinámico** mantiene un nombre fijo (por ejemplo `micasa.duckdns.org`) apuntando a tu casa aunque tu proveedor de internet cambie la IP. Funciona con DuckDNS, No-IP, Dynu, FreeDNS y Cloudflare. Revisa la IP cada 5 minutos, guarda las claves cifradas y avisa al administrador si algo falla. **Contenedores** muestra los servicios de Sotos que corren en Docker (Office, Diagramas, Cine, Fotos) con su consumo, y permite encenderlos, apagarlos, reiniciarlos y ver su registro.

<p align="center"><img src="docs/capturas/ddns.webp" alt="DNS dinámico con DuckDNS, No-IP, Dynu, FreeDNS y Cloudflare" width="100%"></p>

### Compartir

Cualquier archivo o carpeta se comparte con un enlace: para cualquiera o solo para cuentas concretas, con permiso de lectura o de edición y con caducidad opcional. Los enlaces activos se pueden copiar o revocar.

<p align="center"><img src="docs/capturas/compartir.webp" alt="Diálogo para compartir un documento" width="100%"></p>

Quien recibe el enlace no necesita cuenta: ve el documento directamente en el navegador (Word, Excel, PDF, imágenes, audio, vídeo y texto) y lo puede descargar.

<p align="center"><img src="docs/capturas/enlace-publico.webp" alt="Página pública de un documento compartido" width="100%"></p>

### Mundos

Un mundo es un espacio compartido entre varias cuentas. Tiene un **muro** para publicar y comentar, una **carpeta en común** a la que se arrastran archivos desde el equipo o desde tus propios archivos de Sotos, y un **chat**. Todo se actualiza en vivo en los navegadores de todos los miembros, sin recargar. Quien crea el mundo elige nombre, icono y color, invita por correo y puede quitar miembros.

<p align="center"><img src="docs/capturas/mundos-muro.webp" alt="Muro de un mundo con una publicación y un comentario" width="100%"></p>

<p align="center"><img src="docs/capturas/mundos-chat.webp" alt="Chat en vivo dentro de un mundo" width="100%"></p>

### Notificaciones

La campana de la barra superior cuenta lo que no has visto y muestra un aviso en cuanto llega algo nuevo. Al pulsar una notificación se abre directamente el mundo, la pestaña o el documento compartido.

<p align="center"><img src="docs/capturas/notificaciones.webp" alt="Panel de notificaciones con una invitación a un mundo" width="100%"></p>

### Contactos

Agenda con búsqueda, ficha de cada persona, importación y exportación `.vcf`. Los contactos que ya usan Sotos se marcan y se pueden añadir a un mundo con un clic.

<p align="center"><img src="docs/capturas/contactos.webp" alt="Ficha de un contacto con cuenta en Sotos" width="100%"></p>

### Visor de PDF

Visor propio con miniaturas de las páginas, texto que se puede seleccionar y copiar, búsqueda con resaltado, ajuste al ancho o a la página, rotación, impresión, descarga y pantalla completa.

<p align="center"><img src="docs/capturas/visor-pdf.webp" alt="Visor de PDF con miniaturas y búsqueda" width="100%"></p>

### Música

La biblioteca lee las etiquetas de cada canción para mostrar título, artista, álbum, año y carátula, también en los controles multimedia del sistema.

<p align="center"><img src="docs/capturas/musica-caratulas.webp" alt="Biblioteca de Música con la carátula de una canción" width="100%"></p>

### Tema Grafito

Además de la identidad de papel y tinta, Sotos trae un segundo estilo completo: **Grafito**. Dock lateral oscuro de arriba abajo, ventanas planas en gris, barras laterales con el elemento activo en verde, carpetas grises, tipografía Lato y el fondo convertido a blanco y negro. Se elige en **Ajustes → Apariencia** y funciona en claro y en oscuro.

<p align="center"><img src="docs/capturas/tema-grafito-light.jpg" alt="Tema Grafito en claro con Archivos y Música" width="100%"></p>

<p align="center"><img src="docs/capturas/tema-grafito-dark.jpg" alt="Tema Grafito en oscuro" width="100%"></p>

### Correo

Varias cuentas, alias para enviar desde otras direcciones y la elección de remitente al redactar. Los correos en HTML se muestran aislados y sin scripts, y las imágenes externas quedan bloqueadas hasta que las pidas, para que nadie sepa que abriste su mensaje.

<p align="center"><img src="docs/capturas/correo.webp" alt="Correo con un boletín abierto" width="100%"></p>

<p align="center"><img src="docs/capturas/correo-alias.webp" alt="Redactar eligiendo la cuenta o el alias de envío" width="100%"></p>

### Calendario y Tareas

<p align="center"><img src="docs/capturas/calendario.webp" alt="Calendario en vista de mes" width="100%"></p>

<p align="center"><img src="docs/capturas/tareas.webp" alt="Listas de tareas" width="100%"></p>

### Versiones y Tienda

<p align="center"><img src="docs/capturas/versiones.webp" alt="Historial de versiones de un documento" width="100%"></p>

<p align="center"><img src="docs/capturas/tienda.webp" alt="Tienda de aplicaciones" width="100%"></p>

### WhatsApp, correo y video

<p align="center"><img src="docs/capturas/correo-html.webp" alt="Redactar un correo nuevo desde el buzón de Sotos" width="100%"></p>

<p align="center"><img src="docs/capturas/video-mkv.webp" alt="Video MKV con subtítulos y selector de audio" width="100%"></p>

### Paint, Diagramas y avatares

<p align="center"><img src="docs/capturas/paint.webp" alt="Paint de Sotos" width="100%"></p>

<p align="center"><img src="docs/capturas/diagramas.jpg" alt="Diagramas con draw.io alojado en el propio servidor" width="100%"></p>

<p align="center"><img src="docs/capturas/avatares.webp" alt="Elegir avatar en Ajustes" width="100%"></p>

### Euro-Office dentro de Sotos

<p align="center"><img src="docs/capturas/euro-office.jpg" alt="Documento abierto en Euro-Office dentro de una ventana de Sotos" width="100%"></p>

### Juegos y widgets

<p align="center"><img src="docs/capturas/juegos.webp" alt="Sala de juegos" width="100%"></p>

<p align="center"><img src="docs/capturas/widgets.webp" alt="Widgets de calendario, monedas, nota adhesiva y almacenamiento en el escritorio Moderno" width="100%"></p>

### Tema oscuro

<p align="center"><img src="docs/capturas/tema-oscuro.webp" alt="Música y Galería en modo oscuro sobre el fondo Ondas de noche" width="100%"></p>

<p align="center"><img src="docs/capturas/arranque.webp" alt="Pantalla de arranque de Sotos en azul de Moderno" width="60%"></p>

## Cómo se usa

1. Abre la dirección de tu Sotos en cualquier navegador y **crea una cuenta**, o pulsa **Probar como invitado** para usarlo sin registrarte.
2. Arrastra archivos o carpetas desde tu equipo a la ventana de **Archivos** o al escritorio. Se suben a tu nube.
3. Haz doble clic en cualquier archivo: se abre en la aplicación adecuada. Los documentos se guardan solos.
4. Crea documentos, hojas o presentaciones nuevas desde **Archivo → Nuevo**, con el botón **Nuevo** de Archivos o con el clic derecho.
5. Pulsa **Ctrl + K** para buscar cualquier aplicación o archivo.
6. Clic derecho sobre un archivo → **Compartir…** para generar un enlace.
7. En **Ajustes** cambia el estilo (Sotos o Grafito), el fondo, el tema, el color de acento, la tipografía, el estilo de las ventanas y la posición del dock.
8. Desde otro computador o desde el celular inicia sesión con la misma cuenta: todo está ahí.

### Atajos

| Atajo | Acción |
|---|---|
| `Ctrl + K` / `Ctrl + Espacio` | Buscar apps y archivos |
| `Ctrl + C`, `Ctrl + X`, `Ctrl + V` | Copiar, cortar y pegar archivos |
| `Supr` / `F2` / `Enter` | Papelera, renombrar, abrir |
| `Ctrl + A` | Seleccionar todo |
| `Ctrl + S` | Guardar ya (en editores) |
| `Ctrl + Z` | Deshacer (Hojas) |
| `Tab` / `↑` `↓` | Autocompletar e historial en la Terminal |
| `Mayús + clic derecho` | Menú nativo del navegador |

## Funciones

- **Escritorio**: ventanas que se mueven, se redimensionan, se maximizan y se ajustan a media pantalla; dock que se reordena, al que se agregan o quitan apps arrastrando; iconos en el escritorio; widgets de reloj, calendario, clima real, notas y almacenamiento; buscador general de apps, archivos, contactos, eventos, tareas y ajustes.
- **Archivos**: explorador completo, papelera con restauración a la carpeta original, subida de carpetas, `.zip`, búsqueda dentro de los documentos y otras nubes conectadas (Google Drive, OneDrive, Dropbox, MEGA, WebDAV, S3…).
- **Inicio de sesión**: contraseña con verificación en dos pasos, passkeys y OpenID Connect (SSO).
- **IA opcional**: Ollama local o un servicio compatible con OpenAI para resumir, preguntar, redactar y explicar código.
- **Oficina**: Documentos (`.docx`), Hojas (`.xlsx`, `.csv`), Presentaciones (`.pptx`), visor de PDF con búsqueda y miniaturas, Notas con resaltado de líneas y vista previa de HTML y Markdown.
- **Multimedia**: Galería con presentación y uso como fondo; Música con carátulas, listas, favoritas, aleatorio, repetición y teclas multimedia del sistema; Vídeo.
- **Internet**: accesos directos que se abren en una pestaña nueva y servicios con reproductor oficial (YouTube, Spotify, mapas) dentro de Sotos.
- **Personas**: Mundos (muro, carpeta y chat compartidos), notificaciones en vivo y Contactos con `.vcf`.
- **Nube**: cuentas, sincronización en vivo, funcionamiento sin conexión, cuota de espacio, compartir con enlaces, "Compartido conmigo".
- **Personalización**: ocho fondos ilustrados o una foto propia, tema claro u oscuro, seis colores de acento, cuatro tipografías y tres estilos de ventana.
- **Correo**: varias cuentas IMAP/SMTP con alias, contraseñas cifradas en el servidor.
- **Organización**: Calendario con recordatorios e `.ics`, Tareas con comentarios, versiones de archivos y copias de seguridad.
- **Creatividad**: Paint, Diagramas (draw.io), Pizarra (Excalidraw) y Código (Monaco).
- **Privacidad**: bóveda secreta cifrada con tu propia clave.
- **Extras**: Terminal, Juegos, Tienda, WhatsApp, widgets, avatares y panel de administración con registro de acciones.
- **Multimedia de servidor**: Cine (Jellyfin) y Fotos (Immich), cada persona con su propia cuenta.
- **En cualquier dispositivo**: app instalable, diseño para celular, avisos con Sotos cerrado y unidad de red (WebDAV).
- **Idiomas**: español e inglés.

## Almacenamiento (NAS)

Sotos puede administrar los discos del equipo donde corre. Está pensado para un mini PC con Debian 13 (un N100 basta) o una **Raspberry Pi 4 o 5**, con dos discos en espejo y copias a otro lugar (regla 3-2-1).

<p align="center"><img src="docs/capturas/almacenamiento.webp" alt="La app Almacenamiento con alertas de un disco, los volúmenes y los discos del equipo" width="100%"></p>

- **Discos**: salud SMART (sectores reasignados y pendientes, temperatura, desgaste de los NVMe), particionar, formatear en ext4 o Btrfs, montar como volumen.
- **RAID 1/5/6/10** con mdadm y **pools Btrfs** que crecen con más discos; verificación y reconstrucción.
- **Carpetas compartidas** por SMB (Windows, macOS, Linux, celular), con permisos por persona o grupo y papelera, y por **SFTP** enjaulado.
- **Usuarios y grupos del NAS**, ACL y cuotas.
- **Instantáneas** programadas; para recuperar, se elige un archivo o una carpeta y vuelve **sin pisar nada**.
- **Copias** con fecha a otro disco o a otro NAS por SSH.
- **Alertas** en la campana: disco fallando o caliente, RAID degradado, volumen casi lleno, copia fallida.

El motor corre **aparte** de Sotos y con permisos mínimos, y solo escucha en un socket local. Únicamente ejecuta las operaciones de su lista y nunca toca el disco del sistema. Lo que borra datos pide escribir el nombre del disco, y cada operación queda en un registro encadenado: si alguien lo edita, se nota. Para instalarlo: `sudo storage/instalar.sh`.

La **[guía completa del motor](storage/README.md)** explica cómo está armado, la instalación paso a paso, cómo pasar de discos nuevos a una carpeta compartida, la seguridad, las alertas, las instantáneas y copias, el registro, cada archivo que crea en el sistema, la lista completa de operaciones de la API y los problemas frecuentes.

### En una Raspberry Pi

Sotos funciona en una **Raspberry Pi 4 o 5 con Raspberry Pi OS de 64 bits**: el servidor es JavaScript, sin piezas compiladas para un procesador, así que el mismo paquete sirve para Intel, AMD y ARM. El instalador reconoce el modelo, revisa la memoria y avisa si los datos quedarían en la microSD. Con el motor de almacenamiento, la Raspberry también es tu NAS. Guía: **[docs/RASPBERRY.md](docs/RASPBERRY.md)**.

## Temas de época

Además de *Sotos* y *Grafito*, cinco escritorios completos que recuerdan otras épocas, con barra de tareas y menú Inicio (o barra de menú y dock), pantalla de inicio de sesión, fondos, íconos y sonidos propios. Arte original: ningún logo ni marca de otros sistemas. Se eligen en *Ajustes → Apariencia*.

| | |
|---|---|
| ![Prado, 2001](docs/capturas/tema-prado.jpg) | ![Cristal, 2007](docs/capturas/tema-cristal.jpg) |
| ![Vidrio, 2009](docs/capturas/tema-vidrio.jpg) | ![Mosaico, 2012](docs/capturas/tema-mosaico.jpg) |
| ![Aluminio](docs/capturas/tema-aluminio.jpg) | |

## Seguridad

- **Cuentas:** contraseñas con scrypt, verificación en dos pasos, passkeys que exigen huella o PIN, inicio de sesión con tu proveedor (OIDC) y límite de intentos.
- **Archivos:** Bóveda cifrada en el navegador, que ni el administrador puede leer; carpetas con contraseña que no salen por ningún lado; copias cifradas fuera del servidor.
- **Servidor:** ninguna función llega a la red interna, apps aisladas, Docker y NAS con lista cerrada, y actualizaciones firmadas que vuelven atrás solas si fallan.
- **Revisado y probado:** dos auditorías escritas ([diciembre](docs/AUDITORIA-2026-12.md) y [noviembre](docs/AUDITORIA-2026-11.md)), con cada ataque convertido en una prueba automática. Las librerías se revisan contra fallos conocidos en cada cambio.

Lo que Sotos protege y lo que depende de ti: [docs/SEGURIDAD.md](docs/SEGURIDAD.md). Para avisar de un fallo, en privado: [SECURITY.md](SECURITY.md).

## Apoyar y contribuir

La app **Contribuir** muestra los medios de donación que publique el administrador de cada Sotos (PayPal, Ko-fi, GitHub Sponsors, Nequi, Daviplata, transferencia…) y una página pública **/#/donar** para compartir. Para contribuir al proyecto: [reporta un error o propón una idea](https://github.com/Softsoto/SotosWeb/issues), aporta código o publica una app con el [SDK](sdk/README.md), o ayuda a traducir.

## Instalación

<p align="center"><img src="docs/capturas/instalador-bienvenida.jpg" alt="Asistente de instalación de Sotos en tema oscuro" width="100%"></p>

### Asistente de instalación

Como WordPress o Chevereto: arrancas Sotos, abres su dirección en el navegador y un asistente lo deja listo en unos minutos. Funciona en **este computador, un hosting o VPS, un Synology NAS u otro NAS** (QNAP, TrueNAS, Unraid): detecta solo dónde está corriendo y ajusta los valores y los consejos para ese caso.

1. **Dónde vivirá Sotos**: computador, hosting, Synology u otro NAS, con sus recomendaciones (proxy inverso de DSM, HTTPS con Caddy, memoria necesaria…).
2. **Requisitos**: Node.js, permisos de la carpeta de datos, espacio en disco, Docker y ffmpeg.
3. **Base de datos**: SQLite integrada. No hay que instalar MySQL ni crear usuarios ni contraseñas de base de datos.
4. **Sitio**: nombre, dirección, zona horaria e idioma.
5. **Cuenta de administrador**, con medidor de seguridad de la contraseña.
6. **Opciones**: registro abierto o cerrado, espacio por cuenta, tamaño máximo de archivo, papelera, copia diaria y privacidad de las bóvedas.
7. **Servicios opcionales con Docker**: oficina completa (Euro-Office), diagramas, Cine (Jellyfin) y Fotos (Immich), recomendados según la memoria del equipo.
8. **Instalar**: mientras se instala, una presentación recorre lo que trae Sotos, con una barra de avance y el registro técnico a un clic.

| | |
|---|---|
| ![Elegir dónde vivirá Sotos](docs/capturas/instalador-destino.jpg) | ![Requisitos del servidor](docs/capturas/instalador-requisitos.jpg) |
| ![Base de datos integrada (tema claro)](docs/capturas/instalador-base-claro.jpg) | ![Cuenta de administrador](docs/capturas/instalador-administrador.jpg) |
| ![Servicios opcionales](docs/capturas/instalador-servicios.jpg) | ![Presentación mientras se instala](docs/capturas/instalador-presentacion.jpg) |

Tiene **tema oscuro** (por defecto) y **claro**, en español e inglés. Desde el propio equipo se instala directo; desde otra máquina pide un **código de instalación** que el servidor muestra en su consola, para que nadie se adueñe de un servidor recién publicado. Al terminar, el asistente desaparece.

### Descargar e instalar

En cada [versión publicada](https://github.com/Softsoto/SotosWeb/releases/latest):

| Archivo | Para qué |
|---|---|
| `Sotos-Setup-x.y.z.exe` | **Windows**: doble clic. Revisa el equipo (ofrece instalar Node.js si falta), instala Sotos, crea los accesos en el menú Inicio y el escritorio, y abre el asistente. |
| `instalar-sotos.ps1` / `instalar-sotos.sh` | **Instalador de un solo archivo** (Windows / Linux, hosting o NAS): descarga la última versión, comprueba su huella SHA-256 e instala. Acciones: `instalar`, `actualizar`, `comprobar`, `desinstalar`. En Linux, `--servicio` lo deja como servicio de systemd. |
| `sotos-x.y.z.zip` / `.tar.gz` | El paquete listo (escritorio ya compilado). Trae `Dockerfile` y `docker-compose.nas.yml` para **Synology** (Container Manager → Proyecto) y otros NAS. |
| `SHA256SUMS.txt` | Huellas para comprobar cada descarga. |

```bash
# Linux / VPS
curl -fsSLO https://github.com/Softsoto/SotosWeb/releases/latest/download/instalar-sotos.sh && bash instalar-sotos.sh --servicio
```

```bash
# Docker (cualquier equipo, VPS o NAS)
# desde el paquete descomprimido (ya compilado, rápido):
docker compose -f docker-compose.nas.yml up -d --build
# o desde el código:
docker build -t sotos . && docker run -d --name sotos --restart unless-stopped -p 8787:8787 -v sotos-datos:/data sotos
```

Después abre `http://IP-DEL-EQUIPO:8787` y termina en el asistente. Los datos y la configuración quedan en el volumen `/data`, así que recrear o actualizar el contenedor no los toca.

La aplicación y tus datos viven en carpetas separadas: actualizar o desinstalar nunca toca tus archivos, cuentas ni configuración.

**Actualizaciones desde el panel.** Sotos mira una vez al día si hay una versión nueva y avisa a los administradores. En *Administración → Servidor* se ve qué trae y se actualiza con un clic: hace una copia de seguridad, descarga el paquete, comprueba su huella SHA-256, reemplaza solo la aplicación y se reinicia.

Para armar los paquetes desde el código: `node scripts/empaquetar.mjs` (quedan en `dist-paquetes/`).

### Instaladores de línea de comandos

Para dejar Sotos funcionando como servicio (arranque automático, HTTPS, Docker) siguen los instaladores; al terminar, el asistente web completa la configuración.

| Modo | Para qué | Qué hace el instalador |
|---|---|---|
| **Este equipo** | Usarlo en casa o en la oficina, para ti y tu red local | Comprueba o instala Node.js, compila el escritorio, guarda los datos en tu carpeta de usuario, puede arrancar Sotos con el sistema y abrir el firewall solo para redes privadas. |
| **Servidor / hosting** | Un VPS Linux accesible desde internet | Instala Sotos como servicio `systemd` con usuario propio y permisos mínimos. Con dominio configura **HTTPS automático** con Caddy. |
| **Docker** | Despliegue en contenedores (también en NAS) | Genera la configuración con un secreto aleatorio y levanta Sotos junto al servidor de documentos. |

Requisitos: Node.js 22 o superior (el instalador lo ofrece si falta), o Docker. Si olvidas la contraseña del administrador: `node scripts/restablecer-clave.mjs tu@correo` en el servidor.

## Crear apps para Sotos

Con el **SDK** cualquiera puede hacer apps para la Tienda en HTML, CSS y JavaScript: abren y guardan archivos con el selector del sistema, guardan sus datos en la cuenta de cada persona, mandan avisos y siguen el tema claro u oscuro. Corren aisladas y solo pueden hacer lo que dicen sus permisos.

```bash
node sdk/crear-app.mjs lista-compras "Lista de compras"   # esqueleto listo para editar
node sdk/empaquetar-app.mjs lista-compras                 # revisa y crea lista-compras-1.0.0.zip
```

Se instala en *Administración → Apps*. Guía completa, permisos y API en [sdk/README.md](sdk/README.md); ejemplo completo en [sdk/ejemplos/notas-md](sdk/ejemplos/notas-md).

Con el permiso **`net`** una app también puede usar internet, solo con los sitios que declara en `hosts`. Sotos hace la petición por ella: sin problemas de CORS, solo HTTPS y nunca hacia direcciones de la red privada.

### Lo que se puede hacer con el SDK

Las apps de la casa están hechas con el mismo SDK que cualquier desarrollador, así que sirven de muestra:

<img src="docs/capturas/gioconda-pixelart.png" alt="La Gioconda en Pixel art, 86 × 128 píxeles y 64 colores" width="172" align="right">

| App | Qué demuestra |
|---|---|
| **SOTO** | Cifrado real en el navegador: archivos `.soto` (AES-256-GCM por bloques, scrypt, SHA-256) compatibles con SOTO de escritorio en los dos sentidos. |
| **Claves** | Gestor de contraseñas: la bóveda es un `.soto` cifrado con la clave maestra; a la cuenta solo llega texto cifrado. |
| **Facturas** | Cotizaciones, cuentas de cobro y facturas con IVA, retención en la fuente, ReteIVA, ReteICA y abonos; PDF propio con logo y total en letras; informe de IVA por bimestre. |
| **Ventas** | CRM: embudo arrastrable (también con el dedo), pronóstico ponderado, actividades con avisos de Sotos, historial por cliente e importación de contactos. |
| **Horas** | Cronómetro por proyecto que sigue corriendo con la app cerrada, planilla semanal, tarifas, horas presupuestadas e informe en PDF. |
| **Finanzas** | Cuentas en pesos y dólares (tasa del día con `net`), presupuesto, extractos del banco con reglas que aprenden, gastos fijos automáticos y metas de ahorro. |
| **Sismos**, **Estación espacial** | Datos en vivo con `net`: el USGS y wheretheiss.at sobre un mapa mundial propio en Canvas (Natural Earth), con la sombra de la noche y la órbita. |
| **Ajedrez** | Motor propio con alfa-beta, quiescencia y profundización iterativa, verificado con perft; cuatro niveles, pistas y PGN. |
| **Datos** | CSV y JSON: resumen por columna, columnas con fórmulas (intérprete propio, sin `eval`), agrupación y gráficas en PNG o SVG. |
| **Clima**, **Monedas**, **Enciclopedia** | APIs externas con el permiso `net`: Open-Meteo, ExchangeRate-API y Frankfurter, Wikipedia. |
| **Visor 3D** | WebGL sin librerías: modelos STL y OBJ con luz, alambre y captura. |
| **Editor de fotos** | Filtros y ajustes con Canvas, recorte, giro, deshacer y guardado de una copia. |
| **Tablero** | Kanban con arrastrar y soltar, etiquetas, fechas y listas de chequeo. |
| **Pixel art** | Editor con animación y un codificador GIF propio. La Gioconda de la derecha es su ejemplo: el cuadro reducido a 86 × 128 píxeles con una paleta de 64 colores sacada de la misma pintura. |
| **Lector**, **Caja de ritmos**, **Rompecabezas**, **Memes**… | Archivos (EPUB/CBZ, WAV, imágenes), audio sintetizado, «Abrir con» y datos por cuenta. |

## Para desarrolladores

Todo el código está en este repositorio. Hay una guía técnica más extensa en inglés en [docs/README.en.md](docs/README.en.md) y el historial en inglés en [docs/CHANGELOG.en.md](docs/CHANGELOG.en.md).

### Puesta en marcha

```powershell
# terminal 1: servidor (API) en :8787, solo para este equipo
cd server
npm run dev

# terminal 2: escritorio con recarga en caliente en :5173 (reenvía /api a :8787)
cd web
npm install
npm run dev
```

Abre <http://localhost:5173>. Sin servidor, el escritorio funciona como invitado (todo en IndexedDB). Para producción: `cd web && npm run build` y el servidor sirve `web/dist` con `NODE_ENV=production`.

### Servicios opcionales

Cada servicio se activa solo si su variable está en `server/.env`; si no está, la app correspondiente usa su alternativa o explica qué falta.

| Servicio | Script | Puerto | Variable | Para qué |
|---|---|---|---|---|
| ONLYOFFICE o Euro-Office | `scripts/onlyoffice-dev.ps1 -Motor eurooffice` | 8099 | `OO_URL` | Editores de oficina completos |
| draw.io propio | `scripts/drawio-dev.ps1` | 8097 | `DRAWIO_URL` | Diagramas sin depender del sitio público |
| WhatsApp (no oficial) | `scripts/whatsapp-dev.ps1` | 8790 | `WA_URL` | WhatsApp personal, una sesión por cuenta (cliente no oficial: riesgo de bloqueo) |
| WhatsApp Business (oficial) | — (se configura en Administración) | — | — | El número de la empresa con la API oficial de Meta |
| Jellyfin (Cine) | `scripts/jellyfin-dev.ps1` | 8096 (solo local, publicado en `/jellyfin`) | `JELLYFIN_URL` | Videos y música tipo streaming |
| Immich (Fotos) | `scripts/immich-dev.ps1` | 2283 (solo local) | `IMMICH_URL` | Fotos con caras, búsqueda y recuerdos |
| ffmpeg | instalado en el sistema | — | `FFMPEG_PATH`, `FFPROBE_PATH` | Películas MKV, audio AC3/DTS y subtítulos |

### Variables de entorno principales

| Variable | Por defecto | Uso |
|---|---|---|
| `PORT` · `HOST` | `8787` · `127.0.0.1` | Escritorio y API |
| `SOTOS_DATA` | `server/data` | Base de datos, contenido, secretos, bóvedas y videos preparados |
| `SOTOS_REGISTRATION` | `open` | `closed` cierra el registro |
| `SOTOS_QUOTA_MB` · `SOTOS_MAX_FILE_MB` | `2048` · `512` | Cuota por cuenta y tamaño máximo por archivo |
| `SOTOS_ADMIN_EMAIL` | — | Cuenta administradora (si no, la primera) |
| `SOTOS_MEDIA_CACHE_GB` | `30` | Espacio para videos preparados |
| `SOTOS_VAULT_ADMIN` | `0` | `1` permite que el administrador revise las bóvedas (el instalador lo pregunta) |
| `SOTOS_BACKUP_DIR` · `SOTOS_BACKUP_KEEP` · `SOTOS_BACKUP_HOUR` | `datos/copias` · `7` · `3` | Copias diarias (mejor en otro disco; `off` las desactiva) |
| `SOTOS_TRASH_DAYS` | `30` | Días en la papelera antes de borrarse (0 = nunca) |
| `SOTOS_ICE` | STUN público | Servidores STUN/TURN para videollamadas (JSON) |
| `SOTOS_PUSH_CONTACT` | — | Contacto del servidor para los servicios de avisos (mailto: o https:) |
| `JELLYFIN_URL` · `IMMICH_URL` | — | Activan Cine y Fotos (los escriben `scripts/jellyfin-dev.ps1` e `immich-dev.ps1`) |
| `SOTOS_DOCKER_HELPER` · `SOTOS_DOCKER_HELPER_TOKEN` | — | Usar Docker a través del ayudante (ver «Seguridad: ayudante de Docker») |
| `WA_GRAPH_VERSION` | `v23.0` | Versión de la API de Meta para WhatsApp Business |
| `SOTOS_DOCKER_DIRECT` | — | `1` permite que Sotos use Docker directamente en producción (sin ayudante) |
| `SOTOS_SECRETS_KEY` | archivo `clave-secretos.key` | Clave (32 bytes, hex o base64) para cifrar secretos en la base de datos; mejor fuera del disco de datos |

La lista completa está en la [guía técnica](docs/README.en.md#3-environment-variables).

### Estructura

```
instalar.ps1 · instalar.sh      instaladores (equipo, servidor, Docker, actualizar, desinstalar)
Dockerfile · docker-compose*    despliegue en contenedores
scripts/                        servicios de desarrollo y capturas automáticas
services/whatsapp/              servicio opcional de WhatsApp (Baileys)
server/                         Node.js sin dependencias: cuentas, archivos, compartir, mundos,
                                correo, agenda, tienda, administración, bóveda, video, WhatsApp
web/src/os/                     el sistema: escritorio, ventanas, apps, sistema de archivos
docs/                           banner, capturas, guía e historial en inglés
```

### Pruebas

Las funciones se prueban de punta a punta con Edge sin ventana controlado por CDP, a veces con dos navegadores y dos cuentas a la vez: API de archivos 20/20, capa social 26/26, mundos con dos navegadores 18/18, correo contra un servidor IMAP/SMTP de prueba 29/29, varias cuentas de correo 11/11, ONLYOFFICE y Euro-Office 5/5 cada uno, administración 11/11, transferencias 7/7, MKV con audio y subtítulos 7/7, bóveda 11/11, menús contextuales 52/52, entre otras.

## Cómo funciona por dentro

Más a fondo: [arquitectura con diagramas](docs/ARQUITECTURA.md) (componentes, almacenamiento, permisos, SDK y firma), [manual de continuidad](docs/CONTINUIDAD.md) (compilar, publicar, firmar, qué respaldar) y [pruebas de carga](docs/carga/README.md).

### Arquitectura

```mermaid
flowchart LR
  subgraph NAV["Navegador del usuario"]
    UI["Escritorio React<br/>ventanas · apps · menú contextual"]
    VFS["Sistema de archivos virtual<br/>caché IndexedDB + cola sin conexión"]
    UI <--> VFS
  end
  subgraph SRV["Servidor de Sotos (Node.js, sin dependencias)"]
    API["API<br/>cuentas · archivos · compartir"]
    EV["Eventos en vivo (SSE)"]
    DB[("SQLite<br/>usuarios · sesiones · árbol · enlaces")]
    BL[("Contenido<br/>un archivo por blob")]
    API --- DB
    API --- BL
  end
  VFS <-->|"operaciones + contenido"| API
  EV -->|"cambios de otros dispositivos"| VFS
  API <-.->|"JWT"| OO["Servidor de documentos<br/>(opcional)"]
```

### Archivos: operaciones en lugar de copias

Cada cambio (crear, escribir, renombrar, mover, copiar, enviar a la papelera, restaurar, borrar) es una **operación pequeña y determinista**: identificadores, nombres y fechas los decide el cliente al momento. El mismo módulo aplica las operaciones en el navegador y en el servidor, así dos dispositivos llegan siempre al mismo árbol sin enviarse el árbol completo.

```mermaid
sequenceDiagram
  participant A as Navegador A
  participant S as Servidor
  participant B as Navegador B
  A->>A: aplica la operación al instante (IndexedDB)
  A->>S: sube el contenido nuevo (si lo hay)
  A->>S: envía la operación
  S->>S: aplica, guarda y sube la versión
  S-->>B: evento "fs" con la versión nueva
  B->>S: pide el estado
  B->>B: reaplica encima sus cambios pendientes
```

- El contenido siempre se sube **antes** que la operación que lo referencia, y la cola se procesa en orden.
- Sin conexión, las operaciones esperan en una cola guardada en IndexedDB y se envían al volver.
- Cada cuenta tiene su propia caché local; el modo invitado usa otra, así nunca se mezclan.
- Los archivos se descargan bajo demanda y se guardan en caché.
- El servidor controla la cuota de cada cuenta y el tamaño máximo por archivo.

### Documentos de Office

| Formato | Lectura | Escritura |
|---|---|---|
| `.docx` | HTML a partir del documento, con limpieza de etiquetas y atributos | HTML del editor convertido en párrafos, títulos, listas numeradas y con viñetas, tablas, imágenes y formato de texto |
| `.xlsx` | Valores, fórmulas, negrita, cursiva, alineación y anchos de columna | Fórmulas con su resultado calculado, para que otros programas muestren el valor sin recalcular |
| `.pptx` | Texto de cada diapositiva | Diapositivas reales más el modelo de Sotos dentro del propio archivo, declarado en su lista de tipos de contenido |
| `.pdf` | Visor del navegador | Generador propio de PDF de texto para los archivos de ejemplo; exportación de documentos por impresión |

Las librerías de formatos se cargan solo cuando se abre un archivo de ese tipo.

### Motor de fórmulas

Analizador propio: tokenizador, gramática por precedencias (comparación, concatenación, suma, producto, potencia, signo) y evaluador con memoria por celda y detección de referencias circulares. Nunca ejecuta código del documento, a diferencia de evaluar la fórmula como JavaScript, y devuelve los errores habituales (`#DIV/0!`, `#NOMBRE?`, `#VALOR!`, `#REF!`, `#CICLO!`).

### Servidor de documentos: ONLYOFFICE o Euro-Office

Con ONLYOFFICE Docs o con Euro-Office (su versión europea, con la misma interfaz de programación), Documentos, Hojas y Presentaciones pueden abrir editores de oficina completos dentro de Sotos. El servidor firma con JWT la configuración, la descarga del archivo y el aviso de guardado, valida el origen de cada versión nueva y la guarda como una operación más, así el resto de dispositivos la recibe al instante. Si no hay servidor de documentos, o se usa Sotos como invitado, se usan los editores propios. Ambos motores están probados de punta a punta: lo que se escribe en el editor vuelve guardado al `.docx` y la versión anterior queda en el historial.

### Correo sin intermediarios

El servidor de Sotos habla directamente con tu proveedor por IMAP y SMTP, con un cliente y un lector MIME escritos para Sotos, sin librerías externas. Las contraseñas de correo se guardan cifradas (AES-256-GCM) y nunca vuelven al navegador. En iCloud se entra con la dirección principal @icloud.com y una contraseña específica para apps; el dominio propio se añade como alias.

### Fondos ilustrados

Cada fondo es una escena dibujada por código en un `<canvas>` a la resolución de la pantalla, imitando una serigrafía:

1. Cielo plano con **tramado de puntos** que crece hacia el horizonte.
2. Capas de color plano (montañas, ciudad, río, mar) con un **desfase de registro**: cada capa se imprime primero en un tono más oscuro y corrido unos píxeles.
3. Elementos propios de cada paisaje: frailejones con tronco lanudo y roseta de hojas, palmas de cera, cactus, una capilla en la cima, ventanas iluminadas.
4. **Grano de papel** y fibras sobre todo el conjunto.

Las escenas usan un generador pseudoaleatorio con semilla, así cada fondo sale siempre igual. Las imágenes de ejemplo de la Galería son esas mismas ilustraciones.

### Identidad visual

Papel y tinta: superficies de color crema, bordes de tinta y sombras desplazadas como de lámina impresa, sin cristal difuminado ni brillos. La paleta de acentos (arcilla, musgo, cielo, mostaza, ciruela y laguna) colorea también los iconos de las aplicaciones y las carpetas color manila. El logo actual es una S de dos arcos con una órbita abierta. El logo original, un husky y una gata, sigue en «Acerca de» y se puede volver a elegir como logo de todo el sistema en **Ajustes → Apariencia**.

### Seguridad

- Contraseñas con **scrypt** y sal; la sesión es un token aleatorio en una cookie `HttpOnly` y en la base de datos solo se guarda su huella.
- Límite de intentos de inicio de sesión por IP y por correo, y el mismo coste de cálculo exista o no la cuenta.
- Toda petición que modifica datos exige una cabecera propia que un formulario de otra web no puede enviar.
- Los identificadores de archivo se validan antes de tocar el disco.
- El contenido compartido se sirve con `nosniff` y en una caja aislada; HTML y SVG nunca se muestran en el origen de Sotos.
- El HTML de los documentos se limpia al abrir, al pegar y al imprimir.
- En servidor, el servicio corre con usuario propio, sistema de archivos de solo lectura salvo sus datos y sin privilegios nuevos.
- Las actualizaciones van firmadas con ed25519: los paquetes y, en las instalaciones con git, el commit exacto de cada versión.
- Las copias que salen del servidor van cifradas, y la bóveda se cifra en el navegador (extremo a extremo).
- Sotos solo puede pedirle a Docker lo que necesitan sus servicios (`server/docker-politica.mjs`): imágenes de una lista fija, sin `--privileged`, sin montar `docker.sock` ni carpetas fuera de sus datos, y sin `exec` arbitrarios.

### Seguridad: ayudante de Docker

Quien puede usar Docker puede, en la práctica, controlar todo el equipo. Por eso, en un servidor expuesto a internet, Sotos puede correr **sin** acceso a Docker y pedirle lo que necesita a un proceso aparte, el ayudante. El ayudante escucha solo en el propio equipo, exige un token y únicamente ejecuta lo que permite la política.

```bash
# 1) el ayudante, con un usuario que sí está en el grupo docker
SOTOS_DATA=/srv/sotos/datos SOTOS_DOCKER_HELPER_TOKEN=<secreto de 32+ caracteres> node server/docker-ayudante.mjs
# 2) Sotos, con su usuario de siempre (fuera del grupo docker), en server/.env:
SOTOS_DOCKER_HELPER=http://127.0.0.1:8793
SOTOS_DOCKER_HELPER_TOKEN=<el mismo secreto>
```

En **Administración → Servicios** se ve el modo en uso. Sin ayudante, Sotos usa Docker él mismo, con la misma política, y el panel avisa del riesgo.

### WhatsApp Business (API oficial)

Para una empresa, Sotos se conecta a la **API oficial de WhatsApp Business** de Meta. No usa ningún cliente no oficial, así que no hay riesgo de bloqueo por eso.

1. En [developers.facebook.com](https://developers.facebook.com) crea una app de empresa, agrégale el producto **WhatsApp** y registra el número.
2. Crea un usuario del sistema con un **token permanente** que tenga los permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
3. En **Administración → WhatsApp Business** escribe:
   - el identificador del número;
   - el de la cuenta de WhatsApp Business (WABA), para las plantillas;
   - el token;
   - la clave secreta de la app.

   Pulsa **Probar conexión**.
4. En Meta → WhatsApp → Configuración, pega la dirección del webhook y el token de verificación que muestra Sotos, y suscríbete a **messages**. Meta solo entrega a direcciones **HTTPS públicas**.
5. Elige qué cuentas atienden la bandeja. Esas personas la ven en la app **WhatsApp**.

Sotos respeta las reglas de Meta:
- **Texto libre:** solo dentro de las 24 horas desde el último mensaje del cliente.
- **Fuera de esa ventana:** solo plantillas aprobadas.
- **Webhook:** cada mensaje entrante se comprueba con la firma de Meta, y los reintentos no se duplican.
- **Token:** nunca llega al navegador; los adjuntos se descargan a través de Sotos.

Meta cobra según el país y el tipo de conversación.

## Limitaciones conocidas

- Entrando por IP sin HTTPS, el navegador no deja a Sotos leer el portapapeles para la opción de pegar del menú; `Ctrl + V` sigue funcionando.
- El servidor de documentos necesita Docker y unos 4 GB de RAM.
- WhatsApp Business (oficial) admite un número por servidor.
- La interfaz en inglés traduce lo que se ve con un diccionario: algún texto poco común puede quedar en español.
- Windows solo acepta la unidad WebDAV por HTTPS; por HTTP hay que usar una app como RaiDrive o Cyberduck.
- Immich no funciona bajo una subruta: se abre en su propio puerto (o subdominio) del mismo servidor.

**Créditos:** React, Vite, mammoth, docx, ExcelJS, PptxGenJS, JSZip, pdf.js, libarchive.js, Material Symbols, fuentes Onest, Hanken Grotesk, Space Grotesk, Lato y JetBrains Mono, Caddy, ONLYOFFICE Docs, Euro-Office, el pronóstico de MET Norway (CC BY 4.0), la búsqueda de lugares de OpenStreetMap/Nominatim (ODbL), el descompresor unRAR de RARLAB y las tasas de ExchangeRate-API (licencias en [docs/LICENCIAS.md](docs/LICENCIAS.md)). Fondos fotográficos de dominio público (CC0). Gracias a Basted y Lyanna.

Homenaje a inevio. Sotos no está afiliado a inevio ni a sus dueños.

---

<sub>© 2026 Sebastian Sotomontes · Licencia [MIT](LICENSE).</sub>
