# Historial de cambios de Sotos

Todas las versiones de Sotos, de la más reciente a la más antigua.
© 2026 Sebastian Sotomontes · Licencia MIT

## Sin publicar

### Nuevo
- 11 paisajes de noche en 4K (fotos libres de Wikimedia Commons, con su crédito) en Ajustes → Fondo.
- Fondo que cambia solo: Ajustes → Fondo → Cambiar solo (cada 30 s, 1, 5, 15 o 60 min), con fundido suave. El demo arranca con los paisajes de noche rotando cada 30 segundos.
- Clic derecho en el escritorio → Personalizar abre Ajustes → Apariencia; Cambiar fondo abre directamente la pestaña Fondo.

### Seguridad ([auditoría de diciembre](docs/AUDITORIA-2026-12.md))
- **Nubes:**
  - lo que se escribe en el formulario ya no puede llegar a rclone como opción (antes permitía crear archivos en el servidor);
  - el filtro de red interna es el mismo del resto de Sotos y además revisa el DNS;
  - la cuota cuenta los bytes reales al traer archivos.
- **Carpetas con contraseña:** la búsqueda y la IA ya no muestran ni leen su contenido sin abrirlas.
- **Passkeys:** exigen huella, cara o PIN, y cada respuesta sirve una sola vez.
- **OIDC:** solo une cuentas por un correo que el proveedor confirma.
- **Librerías del escritorio:** de 20 avisos conocidos a 0, entre ellos DOMPurify y lodash. GitHub Actions falla si aparece uno alto o crítico, y Dependabot avisa cada semana.
- **Cabeceras:** HSTS con HTTPS, `nosniff` en todas las respuestas y CSP básica en el escritorio.
- **Cómo avisar de un fallo:** nuevo [SECURITY.md](SECURITY.md), y una página con lo que Sotos protege y lo que no ([docs/SEGURIDAD.md](docs/SEGURIDAD.md)).

### Arreglado
- Los errores de una nube conectada mostraban «Error interno» en lugar del motivo.

### Nuevo
- **Enlaces desde otras apps**: con una contraseña de aplicación, `POST /dav/<archivo>` (cabecera `X-Sotos: 1`) crea un enlace de solo lectura. Lo usa SotoShot para copiar el enlace al subir una captura. Los enlaces se ven y se quitan en Sotos como los demás.

## 3.12.0 (19 de diciembre de 2026)

### Nuevo
- **Otras nubes en Archivos** (vía rclone):
  - Google Drive, OneDrive, Dropbox, Box y pCloud con autorización (OAuth); MEGA, WebDAV/Nextcloud, S3, SFTP y FTP con formulario;
  - abrir, descargar, traer a Sotos (respeta la cuota y las carpetas con contraseña), enviar desde Sotos, crear carpetas, borrar y desconectar;
  - cada cuenta tiene su propia configuración; una cuenta normal no puede conectar servidores de la red interna;
  - MediaFire no tiene una forma abierta de conectar aplicaciones.
- **Búsqueda dentro de documentos** (SQLite FTS5): Word, Excel, PowerPoint, OpenDocument, PDF, texto, código y HTML; sin tildes ni mayúsculas, con fragmento resaltado.
- **Árbol de archivos en tabla** (`fs_nodes`): cada cambio escribe solo las filas que cambiaron; las cuentas viejas se migran solas al arrancar.
- **IA opcional**: Ollama u OpenAI compatible; resumir y preguntar sobre un archivo, redactar correos, explicar código; apagada por defecto, la clave se guarda cifrada.
- **OpenID Connect (SSO)** con PKCE, creación de cuentas, unión por correo verificado, grupo con acceso y grupo de administradores.
- **Passkeys (WebAuthn)**: crear, renombrar y borrar en Ajustes → Cuenta; entrar sin contraseña.

### Arreglado
- Crear 20.000 archivos de una vez tardaba 24 s por una búsqueda repetida; ahora unos 3 s.
- Escape cerraba todas las ventanas emergentes abiertas; ahora solo la de arriba.

### Nuevo (antes)
- **Mascota de Sotos (vista previa)**:
  - widget nuevo **Mascota** (clic derecho en el escritorio → Añadir widget);
  - parpadeo natural, cabello con física de resorte y saludo de bienvenida una vez por arranque;
  - se pausa con la pestaña oculta y respeta el movimiento reducido;
  - página de pruebas en `/mascota-pruebas.html`; recursos pendientes del saludo con la mano en `docs/mascota/RECURSOS-SALUDO.md`.
- **Moderno es el tema principal.**
  - Las cuentas nuevas, los invitados y el demo arrancan en Moderno, con acento azul y transparencias.
  - Fondo nuevo **Ondas**, en 4K y hecho para Sotos, con dos variantes: **Ondas de noche** y **Laguna**.
  - La pantalla de acceso y las apps de la Tienda también toman sus colores (el SDK informa el tema en `html[data-sotos-skin]`).
  - Clásico y Studio siguen disponibles en Ajustes → Apariencia.
- **Raspberry Pi**:
  - el instalador reconoce el modelo, revisa la memoria, avisa si el sistema es de 32 bits o si los datos quedarían en la microSD, y explica por qué una Pi Zero o 1 no sirve;
  - guía nueva en `docs/RASPBERRY.md`.
- **Motor de almacenamiento**:
  - se instala también cuando Sotos se instaló con `instalar-sotos.sh` (con tu usuario), no solo en modo servidor;
  - opciones `--usuario` y `--datos`;
  - el motor vive en `/opt/sotos-storage` y el servicio usa la ruta real de Node.
- **Documentación del motor**, reescrita en español: arquitectura, primeros pasos, seguridad, alertas, instantáneas y copias, registro, archivos que crea, todas las operaciones de la API y problemas frecuentes.
- **Cinco apps nuevas**:
  - **Convertidor**: video, audio e imágenes (MP4, WebM, MP3, M4A, Opus, FLAC, WAV, JPG, PNG, WebP) con ffmpeg en el servidor; también con clic derecho → «Convertir a…». El resultado queda junto al original, respeta la cuota y avisa si tardó más de un minuto.
  - **Autenticador** (Tienda): códigos de dos pasos (TOTP) en una bóveda cifrada con clave maestra; se agregan por enlace `otpauth://`, clave o imagen del QR; copia con limpieza del portapapeles, cierre automático y respaldo `.soto`.
  - **Grabadora**: notas de voz que se guardan en la carpeta Grabaciones.
  - **Prueba de velocidad**: latencia, bajada y subida entre tu equipo y tu servidor.
  - **Contenedores** (administradores): estado, consumo, encender, apagar, reiniciar y registro de los servicios de Sotos en Docker. Solo actúa sobre los contenedores de Sotos.
- **DNS dinámico** (administradores): DuckDNS, No-IP, Dynu, FreeDNS y Cloudflare. Revisa la IP pública cada 5 minutos, actualiza solo cuando cambia (y una vez al día de todos modos), guarda las claves cifradas y avisa una vez si falla.
- **Línea de tiempo** del diseño en `docs/LINEA-DE-TIEMPO.md`, desde el prototipo del 13 de noviembre hasta hoy.
- Capturas del README nuevas, con Moderno, el fondo Ondas y doble resolución.
- Historial de cambios más fácil de leer: los puntos largos se separan en listas.
- **Guía de creación de temas** en `docs/GUIA-DE-TEMAS.md`: Studio, formato `.json`, íconos, dock, transparencias, fondos, variables CSS, celular y cómo preparar un tema con imágenes hechas por IA.
- La pantalla de carga, el ícono de la app instalable y el color del navegador en el celular pasan al azul de Moderno (el papel queda para Clásico).
- Todas las capturas del README rehechas con Moderno (también las del recorrido: compartir, versiones, PDF, música, video, Mundos, notificaciones, contactos, tareas, Paint, avatares, widgets y modo oscuro), dentro de una ventana de navegador con fondo transparente.
- Banner y homenaje a inevio rehechos en el estilo de Moderno.
- La página pública de un enlace compartido usa el estilo de Moderno.

### Arreglos
- La partición de arranque de la Raspberry (`/boot/firmware`) cuenta como disco del sistema.
- `SOTOS_STORAGE_PROTECT` ya no se rompía con rutas de Windows (`C:\…`).
- La prueba de desmontar ya no dependía del sistema operativo: fallaba en GitHub (Linux).
- **Word, Excel y PowerPoint ya no muestran un error cuando Euro-Office u ONLYOFFICE no responden** (por ejemplo, con Docker apagado):
  - Sotos revisa cada 20 segundos si el servidor de documentos está vivo y, si no, abre el editor propio con un aviso.
  - Si el editor externo falla a mitad de camino, cambia solo al propio.
- **El celular toma el tema**: la pantalla de inicio usa «Bahía» por defecto y los colores y transparencias del tema elegido, en vez de colores fijos oscuros.
- Ajustes → Apariencia → Transparencias mostraba la palabra «SQUARE» en lugar del ícono de «Sólido».
- La ventana del Convertidor se titulaba con el nombre del archivo en vez de «Convertidor».
- El crédito de la foto «Valle verde» mostraba letras dañadas («RodrÃ­guez»).
- Las fechas salían con todas las palabras en mayúscula («Sábado, 12 De Diciembre»); ahora solo la primera («Sábado, 12 de diciembre»).
- La bienvenida del demo todavía hablaba del navegador con proxy, que se quitó en la 3.10.

## 3.11.0 — 11 de diciembre de 2026

> **Vuelve a ser MIT.** Sotos completo (escritorio, servidor, motor de almacenamiento y SDK) es otra vez software libre con licencia MIT.

### Nuevo
- **Almacenamiento (NAS)**: Sotos Storage Engine, un servicio aparte que administra los discos de un mini PC con Debian 13.
  - Salud SMART, volúmenes, RAID 1/5/6/10 con mdadm y pools Btrfs.
  - Carpetas compartidas por SMB y SFTP enjaulado; usuarios y grupos del NAS, ACL y cuotas.
  - Instantáneas programadas, con recuperación que nunca sobrescribe, y copias a otro disco u otro NAS por SSH.
  - Alertas a los administradores y un registro encadenado de cada operación.
  - Lo que borra datos pide escribir el nombre del disco.
  - Nueva app **Almacenamiento** (solo administradores, también en el celular). Instalación: `sudo storage/instalar.sh`.
- **Transparencias**: en Moderno y Studio la barra, el dock, el lanzador, los paneles y los títulos de las ventanas son de vidrio esmerilado que toma el color del fondo. Ajustes → Apariencia → Transparencias (Sí / Sólido); respeta "reducir transparencia" del sistema.
- **Íconos con volumen**: los íconos de Moderno tienen degradado, luz y sombra del símbolo.
- **Tres personalidades** (Ajustes → Apariencia):
  - **Clásico**: Sotos, Grafito y los temas de época, como hasta ahora.
  - **Moderno**: azul noche plano, dock flotante, lanzador con buscador y categorías, y ajustes rápidos con el estado del servidor, las direcciones de la red, el almacenamiento y atajos.
  - **Studio**: tu propio tema, con colores de barra, dock, paneles y texto (avisa si el texto no se lee), fondo, dock flotante, en barra o en riel, forma de los íconos, esquinas, letra y sonidos. Hasta 8 temas guardados, exportar e importar en .json y cuatro temas para empezar.
- **Cielos**: cinco fondos nuevos dibujados por código, con nubes de algodón, atardecer, ciudad de noche, vía láctea y mar de nubes.
- **Moderno, más completo**:
  - la barra de arriba pasa a una bandeja abajo a la derecha (avisos, sincronización, ajustes rápidos, cuenta y hora con fecha), y sus paneles se abren hacia arriba;
  - íconos propios de color vivo con glifo blanco a dos tonos para todas las apps de la casa.
- **WhatsApp personal integrado.** El propio servidor instala, enciende y vigila el servicio de WhatsApp (Administración → Servicios → WhatsApp personal), sin Docker ni scripts aparte. Si se cae, se reinicia solo, y vuelve a encenderse con Sotos.
- **Terminal sotos-sh 3**:
  - tuberías, `&&`, `||`, `;`, redirecciones (`>`, `>>`), comodines, variables, `True` y alias;
  - unos 40 comandos: `find`, `grep`, `sort`, `uniq`, `cut`, `tr`, `zip`/`unzip`, entre otros.
- **Accesos directos en el escritorio** para carpetas y apps: se arrastran o se usa «Mostrar en el escritorio».
- **App DNS**: consultas, velocidad de 1.1.1.1 frente a otros y guías por dispositivo.
- **Compresor**:
  - abre imágenes `.iso`;
  - ya no extrae una carpeta dentro de otra;
  - conserva las carpetas vacías;
  - comprime con DEFLATE.
- **Esquema de sonidos Grafito.**
- **Pruebas de carga** (`scripts/carga.mjs`) y documentación de arquitectura y continuidad (`docs/`).
- **Tres pantallas de inicio para el celular** (Ajustes → Apariencia → En el celular):
  - **Bahía:** páginas de apps, reloj con tu almacenamiento, cuatro favoritas abajo y una barra para volver al inicio.
  - **Mosaico vivo:** mosaicos de colores con reloj, calendario y almacenamiento que se actualizan, y la lista de la A a la Z deslizando a un lado.
  - **Cajón:** reloj, buscador, tarjeta de tu nube, cinco favoritas y el cajón con todas las apps; botones atrás, inicio y apps abiertas.
  - Clásico sigue siendo el de siempre.

### Mejoras
- **Casi tres veces más peticiones por segundo:** SQLite en modo WAL con `synchronous=NORMAL`.
- **Muchos inicios de sesión a la vez ya no frenan las subidas.**

### Quitado
- **El Navegador propio, su proxy (`px.mjs`) y el navegador virtual (Neko).** Los enlaces, búsquedas y accesos directos se abren en una pestaña nueva de tu navegador. Los reproductores oficiales (YouTube, Spotify, mapas) siguen dentro de Sotos.
  - Ya no hacen falta `PX_PORT`, `PX_HOST`, `PX_PUBLIC`, `PX_DOMAIN` ni el subdominio `px.`. Si los tienes configurados, puedes borrarlos.

## 3.10.1 — 2 de diciembre de 2026

### Arreglo
- **La actualización a 3.10.0 no arrancaba en Docker, NAS y servidores instalados desde el paquete:** el paquete no traía `apps-casa.js`, que el servidor necesita, y el actualizador volvía a la versión anterior con «Cannot find module …/apps-casa.js».
  - El empaquetador ahora incluye solo todo lo que el servidor importa del escritorio y prueba que el paquete arranque antes de firmarlo; si no arranca, no se publica.

### También en esta versión
- Modo oscuro en carbón frío con acento azul y fondo Noche.
- Demo: «Empezar» abre el recorrido guiado; el clima de ejemplo se marca como tal.
- SDK: tipos con los permisos `net`, `microphone` y `camera`.

## 3.10.0 — 29 de noviembre de 2026

> **Cambio de licencia.** Desde esta versión Sotos es software comercial: gratis para uso personal y de prueba; venderlo, redistribuirlo u ofrecerlo como servicio requiere una licencia comercial. Las versiones 3.9.1 y anteriores siguen siendo MIT. El SDK para crear apps (`sdk/`) sigue siendo MIT. Ver [LICENSE](LICENSE).

Endurecimiento: cierra el plan de implementación de la revisión de 3.9.0. El detalle de cada punto y cómo se probó está en [docs/AUDITORIA-2026-11.md](docs/AUDITORIA-2026-11.md).

### Cuotas exactas
- **Reservas de espacio que no se pierden:** cada subida aparta su espacio de forma atómica y lo conserva hasta que el archivo aparece en tus carpetas, también después de un reinicio. Subir sin terminar de guardar, varias subidas a la vez o reintentar ya no sirven para pasarse de la cuota.
- **Contenido abandonado:** lo que se sube y nunca llega a usarse pasa a cuarentena a las 24 horas y se borra a los 7 días.
- **Tamaños reales:** el tamaño de cada archivo sale del disco, no de lo que diga el navegador. Copiar un archivo también pide espacio.
- **Bóveda:** cada archivo cifrado tiene que medir exactamente lo que corresponde a su tamaño, y comparte las reservas con Archivos.

### Docker
- **Rutas reales:** se resuelven los enlaces simbólicos, así que una carpeta enlazada no sirve para montar algo fuera de los datos de Sotos.
- **Compose de Immich:** se valida el modelo final (anclas, variables y volúmenes ya resueltos) contra una lista cerrada de servicios, imágenes, montajes, redes y puertos.
- **Modo directo cerrado en producción:** se activa a propósito con `SOTOS_DOCKER_DIRECT=1` (el Compose del NAS ya lo trae). El ayudante solo acepta HTTP en el propio equipo, o HTTPS.

### WhatsApp Business
- **Secretos cifrados:** el token, la clave secreta y el token de verificación se guardan cifrados (AES-256-GCM).
- **Migración:** la configuración anterior se migra sola.
- **Token de verificación:** solo se muestra con el botón «Mostrar».

### Actualizaciones
- **En dos fases:** con git, la versión nueva se compila y se prueba aparte. Solo después se activa, y si falla vuelve sola a la anterior.
- **Volver atrás:** «Volver a la versión anterior», protegido con contraseña.
- **Sin tocar datos reales:** la prueba de arranque usa datos temporales, también en los paquetes.

### Copias
- **S3 sin nombres a la vista:** los objetos tienen nombres opacos, y la lista y la información de la copia van cifradas.
- **Archivos editados:** un archivo editado que mide lo mismo también se vuelve a enviar.
- **Limpieza segura:** si alguna lista no se puede leer, no se borra nada.
- **Copias parciales:** una copia sin la base de datos de Fotos queda marcada como parcial y el panel lo avisa.
- **Restaurar:** el script lee el formato nuevo y el anterior.

### Nuevo
- **Accesibilidad** (Panel de control):
  - **Puntero:** velocidad del doble clic, abrir con un solo clic, puntero grande o blanco, anillo al hacer clic y botones más grandes.
  - **Teclado:** foco siempre visible y teclas especiales (Ctrl, Alt y Mayús se quedan presionadas).
  - **Visión:** tamaño de todo (del 80 al 175 %), alto contraste, filtros para daltonismo, enlaces subrayados, más espacio entre letras, sin movimiento y sin transparencias.
  - **Lectura y avisos:** lectura en voz alta (Ctrl + Alt + L), avisos más largos y avisos visuales.
  - **Comodidad:** luz nocturna.
- **Anuncios (intranet):** el administrador publica para todas las cuentas, para los administradores o para personas elegidas.
  - **Formatos:** banners arriba del escritorio, avisos importantes con imagen y notificaciones en la campana.
  - **Opciones:** enlace, nivel, fechas de inicio y fin, fijado, y cuántas personas lo vieron.
  - **En vivo:** llegan sin recargar.
- **Recorrido de bienvenida:** la primera vez que una cuenta entra. Se vuelve a ver desde Ayuda → Recorrido por Sotos.
- **Íconos ilustrados:** en todos los applets del Panel de control en los temas de época, y un ícono propio para cada categoría de la Tienda.

### Arreglos
- **Botones de ventana:** minimizar, maximizar y cerrar quedan centrados en todos los temas (en Núcleo y Circuito estaban corridos). En Aluminio el área de clic es más grande.
- **Nombres del escritorio:** se cortan antes de la extensión («Bienvenido / .txt»).
- **WhatsApp Business:** la bandeja se actualiza sola al llegar un mensaje.
- **«Tamaño de todo»:** arrastrar ventanas, widgets e íconos, la selección con recuadro y los menús contextuales siguen al puntero.

### Otros
- **`scripts/crear-admin.mjs`:** crea o recupera una cuenta de administrador desde el servidor.
- **Pruebas:** 45 automáticas, entre ellas una restauración completa que arranca un Sotos nuevo sobre la copia.

## 3.9.1 — 28 de noviembre de 2026

- **El widget del clima vuelve a funcionar en el modo invitado.** Desde 3.8.0 pedía una sesión iniciada; ahora los invitados también lo ven, con un límite de consultas por dirección IP.

## 3.9.0 — 28 de noviembre de 2026

Cierra los tres puntos que quedaban de la auditoría ([detalle](docs/AUDITORIA-2026-11.md)).

### WhatsApp Business con la API oficial de Meta
- **Bandeja compartida del número de la empresa** en la app WhatsApp:
  - Ves los chats, respondes, envías archivos de Sotos y usas plantillas aprobadas.
  - Ves cuándo cada mensaje se entrega y se lee.
  - Recibes fotos, audios, documentos y ubicaciones.
- **Sin cliente no oficial**, así que no hay riesgo de bloqueo por eso.
  - El token de Meta queda en el servidor y nunca llega al navegador.
  - Los mensajes entrantes llegan por un webhook firmado (HMAC), y los reintentos de Meta no se duplican.
- **Reglas de Meta:**
  - Texto libre solo dentro de las 24 horas desde el último mensaje del cliente; después, solo plantillas.
  - Sotos lo avisa y bloquea el envío antes de intentarlo.
- **Administración → WhatsApp Business:**
  - Datos de la app de Meta, con dirección del webhook y token de verificación listos para copiar.
  - Botón «Probar conexión».
  - Elección de qué cuentas atienden.
- El WhatsApp personal no oficial sigue disponible aparte, con su aviso de riesgo, y se cambia de uno a otro desde la misma app.

### Docker sin permisos de administrador
- **Punto único para Docker con política estricta.** Sotos solo puede pedir lo que necesitan sus servicios:
  - Imágenes de una lista fija.
  - Sin `--privileged`, sin red del equipo y sin montar `docker.sock` ni carpetas fuera de los datos.
  - El compose de Immich se revisa antes de arrancarlo.
- **Ayudante de Docker** (`server/docker-ayudante.mjs`): un proceso aparte, el único con acceso a Docker, solo en el propio equipo y con token. Sotos puede correr con un usuario sin acceso a Docker.
- **Administración → Servicios** muestra el modo en uso y avisa si Sotos usa Docker directo.

### Actualizaciones con git firmadas
- **Las instalaciones con git solo avanzan al commit firmado de cada versión.** El commit va en la lista firmada; si la etiqueta de GitHub no coincide, no se instala nada.

### Pruebas
- **23 pruebas automáticas** (antes 18), que ahora cubren también:
  - Política de Docker y ayudante.
  - Webhook, permisos y ventana de 24 horas de WhatsApp Business.
  - Firma del commit para git.

## 3.8.0 — 28 de noviembre de 2026

Cierra el resto de la auditoría de seguridad. El estado de cada punto, cómo se corrigió y cómo se probó está en [docs/AUDITORIA-2026-11.md](docs/AUDITORIA-2026-11.md).

### Bóveda de extremo a extremo
- **La bóveda se cifra en tu navegador**: contenido, nombres y carpetas. El servidor solo guarda bytes opacos, nunca recibe la contraseña y ni él ni el administrador pueden abrirla.
  - Las llaves salen de scrypt y HMAC; el cifrado es AES-256-GCM por bloques.
  - Las carpetas con contraseña siguen funcionando.
  - Necesita HTTPS, o abrir Sotos en el mismo equipo.
- **Las bóvedas anteriores se pasan con un clic** («Pasar a extremo a extremo»): todo se vuelve a cifrar en el navegador y las carpetas conservan su contraseña.
- **La bóveda ahora cuenta en la cuota de la cuenta.**

### Copias y actualizaciones
- **Copias fuera del servidor cifradas**:
  - Lo que va a otro disco, a un NAS o a S3 sale cifrado con la clave de copias, que nunca viaja dentro de una copia.
  - Descárgala en Administración y guárdala aparte: sin ella esas copias no se pueden restaurar.
  - `scripts/restaurar-copia.mjs` descifra, verifica y ahora también restaura desde una carpeta.
  - Las copias viejas sin cifrar se borran del destino tras el primer envío cifrado.
- **Respaldo de Immich**: configuración, volcado de su base de datos y fotos.
- **Actualizaciones firmadas** (ed25519): Sotos solo instala versiones con una firma válida de Sotos, aunque alguien entre a la cuenta de GitHub.

### Seguridad y calidad
- **La cuota se respeta mientras se sube**, también en subidas sin tamaño declarado y en varias a la vez.
- **Los límites de intentos sobreviven a un reinicio** (se guardan en la base de datos).
- **Pruebas automáticas** (`npm test`) y GitHub Actions en cada cambio.

### Licencias
- **Clima**: el widget y la app usan MET Norway (CC BY 4.0) y OpenStreetMap, que permiten el uso comercial citando la fuente. Open-Meteo gratis solo era para uso no comercial.
- **WhatsApp no oficial**: muestra una advertencia antes de usarlo (Meta puede bloquear el número) y se documenta que su biblioteca de cifrado es GPL.
- **Nueva página [docs/LICENCIAS.md](docs/LICENCIAS.md)** con todo lo de terceros.

### Nuevo
- **Archivos comprimidos**:
  - Abre ZIP, RAR (v1.5 a v5, con contraseña y nombres cifrados), 7z, TAR, GZ, BZ2 y XZ.
  - Muestra el contenido, extrae todo o lo que elijas a una carpeta y crea ZIP con archivos y carpetas de Sotos.
  - Los RAR se abren con el descompresor oficial de RARLAB (unRAR en WebAssembly), cuya licencia permite descomprimir en cualquier programa.
- **Selector de archivos**: ahora puede elegir carpetas cuando una app lo pide (por ejemplo, para un ZIP).

## 3.7.0 — 28 de noviembre de 2026

Versión de seguridad: corrige los hallazgos críticos y varios altos y medios de la auditoría de noviembre.

### Crítico
- **Red saliente segura en un solo lugar** (`server/red.mjs`): un único filtro de IP para las descargas, el permiso «net» de las apps, el proxy del Navegador y el correo.
  - Bloquea loopback, redes privadas, enlace local, CGNAT, multicast, rangos de documentación y 198.18/15.
  - También bloquea las formas IPv6 que esconden una IPv4: `::ffff:7f00:1`, que es en lo que Node convierte `http://[::ffff:127.0.0.1]`, además de NAT64, 6to4 y Teredo.
- **Sin DNS rebinding**: la conexión va a la misma IP que se revisó, sin volver a preguntar al DNS. TLS sigue comprobando el certificado del nombre. Las redirecciones se vuelven a revisar una por una.
- **Las siete apps que corrían sin aislar ahora corren aisladas**: Afinador, Extractor de audio, Diagnóstico, Metadatos PDF, Páramo Pinball, Informes técnicos y Panel personal.
  - Usan sandbox con origen opaco y sin la sesión de la persona.
  - Lo que guardaban en el navegador pasa a la cuenta, y se trae solo la primera vez que se abren.
  - pdf.js y jsPDF van dentro de Sotos (sin CDN).
  - El Extractor de audio se rehízo sin ffmpeg.wasm (núcleo GPL de 30 MB): decodifica con el propio navegador y guarda en Sotos.
- **Navegador virtual (Neko) solo para el administrador**: es un único Firefox compartido que llega a la red del servidor.

### Alto
- **CSP propia de cada app**, tanto de la casa (`/apps/`) como de terceros (`/ext-apps/`).
  - Sin salida directa a internet, salvo por `sotos.net.fetch`.
  - Imágenes externas solo de los sitios que la app declara.
  - Sin scripts ni hojas de estilo de otros sitios.
- **Proxy del Navegador solo con sesión**: el escritorio pide un pase firmado que dura 12 horas, y sin él el proxy no abre nada. Así nadie puede usar tu dominio como proxy abierto. Tiene además un límite de peticiones por persona.
- **Registro cerrado por defecto** en las instalaciones nuevas. El administrador lo abre en Administración.

### Medio
- **Correo**:
  - Las cuentas de cada persona solo se conectan a servidores públicos y a puertos de correo, con la IP fijada. `SOTOS_MAIL_ALLOW_LAN=1` permite un servidor de correo de la red local.
  - El visor de mensajes tiene su propia CSP: sin imágenes remotas hasta que pulses «Mostrar imágenes», y así tampoco entran por `srcset` ni por CSS.
- **Instalador**: siempre pide el código. Solo se rellena solo cuando la visita llega directamente desde el propio equipo, sin cabeceras de proxy. El código también queda en `datos/codigo-instalacion.txt`.
- **WebDAV**: los `.svg` y `.html` se abren aislados, como en los enlaces compartidos.
- **Archivos recientes de las apps** (`files.recent`): separados por cuenta y con vencimiento a los 90 días.

### Endurecimiento
- **Enlaces compartidos**: la vista previa de los `.docx` solo deja imágenes incrustadas y estilos de texto seguros, sin píxeles de rastreo.
- **Copias fuera del servidor**: solo por HTTPS. `SOTOS_S3_ALLOW_HTTP=1` permite HTTP para un laboratorio.
- **ONLYOFFICE**: la versión queda fija en 9.1.0, en lugar de `latest`.

### SDK
- Permisos nuevos `microphone` y `camera`.
- Las apps corren con CSP estricta. Si una app de terceros cargaba librerías de un CDN, ahora deben ir dentro del `.zip`.

### Para saber
- Si tu instalación dependía del registro abierto sin haberlo configurado, ahora queda cerrado. Ábrelo en Administración → Ajustes.
- El Extractor de audio ya no lee AVI. Para ese formato, conviértelo primero a MP4 o MKV.

## 3.6.9 — 27 de noviembre de 2026

### Nuevo: apps para el trabajo y para la casa
- **Facturas**: cotizaciones, cuentas de cobro y facturas de venta con IVA (0, 5 y 19 %), descuentos, retención en la fuente, ReteIVA y ReteICA.
  - Lleva abonos y saldos, marca las vencidas y convierte una cotización en factura.
  - Genera el PDF con tu logo y el total en letras.
  - Tiene clientes, catálogo de productos, informe de facturado y cobrado por mes, IVA por bimestre y exportación para el contador.
  - Aclara que la factura electrónica ante la DIAN requiere un proveedor autorizado.
- **Ventas** (CRM): contactos y empresas, embudo de negocios que se arrastra con el mouse o con el dedo y pronóstico ponderado.
  - Las actividades (llamadas, reuniones, tareas) avisan con una notificación de Sotos al llegar la hora.
  - Guarda el historial de cada cliente y los motivos de pérdida, e importa y exporta contactos.
- **Horas**: cronómetro por proyecto y cliente que sigue corriendo aunque cierres la app. Incluye planilla semanal, tarifas por hora, horas presupuestadas con alerta, registros manuales e informe en PDF y CSV.
- **Finanzas** personales: cuentas en pesos, dólares o euros con la tasa del día, y patrimonio de los últimos 12 meses.
  - Presupuesto por categoría con sugerencia según tus últimos tres meses.
  - Importa el extracto del banco en CSV, con columnas de débito y crédito y sin duplicados.
  - Las reglas de categorías aprenden de tus cambios.
  - También lleva gastos fijos que se registran solos y metas de ahorro.

### Nuevo: más apps avanzadas
- **Sismos**: sismos del mundo casi en vivo (USGS) en un mapa con filtro para Colombia, detalle con la energía liberada y búsqueda en el archivo desde 1900. Avisa de los sismos fuertes.
- **Estación espacial**: la EEI en vivo cada 5 segundos, con su órbita pasada y futura, alcance visual, la noche sobre la Tierra y cuándo pasa más cerca de tu lugar.
- **Ajedrez**: motor propio verificado con perft, con cuatro niveles o partida entre dos personas. Tiene pistas, barra de ventaja, deshacer, posición desde FEN y PGN.
- **Datos**: tablas CSV, TSV o JSON con resumen de cada columna, filtros y orden. Crea columnas con fórmulas (intérprete propio, sin `eval`) y hace gráficas de barras, líneas, puntos con tendencia y torta en PNG o SVG.
- **Pixel art**: la Gioconda ahora sale del cuadro real de Leonardo (foto de dominio público), reducida a 86 × 128 píxeles y a 64 colores de la misma pintura.

### SDK
- `sotos.net.fetch(url, { fresh: true })` pide siempre la respuesta nueva, para datos en vivo (las consultas iguales se reusan un minuto).
- El almacenamiento de cada app sube de 2 MB a 8 MB.
- Para las apps de la casa hay piezas comunes: `comun/pdf.js` (PDF propio con Helvetica, imágenes JPEG, varias páginas y números en letras) y `comun/mapa.js` (mapa mundial en Canvas que se arrastra y se acerca, con la sombra de la noche y círculos sobre la Tierra).

## 3.6.8 — 27 de noviembre de 2026

### SDK
- **Permiso `net`: las apps pueden usar internet.**
  - Declaran en `hosts` los sitios a los que se conectan, y la Tienda los muestra antes de instalar.
  - `sotos.net.fetch(url)` funciona como `fetch`; Sotos hace la petición por la app, así que no hay problemas de CORS.
  - Solo HTTPS, solo a los sitios declarados y nunca a direcciones privadas (la red de la casa o el propio servidor), con tiempo y tamaño máximos y sin seguir redirecciones.
  - Solo funciona si la app está instalada en la cuenta.
- **Cifrado SOTO en el navegador** (`apps/comun/soto.js`): lee y escribe archivos `.soto` v1, compatibles con SOTO de escritorio en los dos sentidos.
  - Usa scrypt propio (verificado con el vector de RFC 7914), claves con HMAC-SHA256 y AES-256-GCM por bloques autenticados con la cabecera y el número de bloque.
  - Probado contra `soto-cli` con Deflate, sólido y sin compresión.

### Nuevo: ocho apps que muestran lo que se puede hacer con el SDK
- **SOTO**: abre, verifica y extrae archivos `.soto` (también los hechos en SOTO de escritorio) y crea nuevos cifrados. Los comprimidos con Zstandard, Brotli o SOTO-M se listan y se extraen en el programa de escritorio.
- **Claves**: gestor de contraseñas cifrado con el sistema de SOTO.
  - A la cuenta solo llega texto cifrado, y la copia de respaldo `.soto` también la abre SOTO de escritorio.
  - Tiene generador de contraseñas y de frases, revisión de claves débiles y repetidas, portapapeles que se borra a los 30 s, cierre solo a los 5 minutos y cambio de clave maestra.
- **Clima** (Open-Meteo): ciudades guardadas, actual, próximas 24 horas, 7 días, salida y puesta del sol y UV.
- **Monedas** (ExchangeRate-API y Frankfurter): más de 150 monedas con la tasa del día e historial de hasta un año.
- **Enciclopedia** (Wikipedia en español): portada con lo más leído y «un día como hoy», buscador, artículos con índice y enlaces internos, favoritos y guardar en el Drive.
- **Tablero**: kanban con arrastrar y soltar, etiquetas, fechas, listas de chequeo y exportación a Markdown.
- **Visor 3D**: STL (binario y de texto) y OBJ con WebGL propio. Girar, acercar, mover, alambre, color, medidas y captura en PNG.
- **Editor de fotos**: exposición, contraste, saturación, temperatura, tono, nitidez, viñeta y 9 filtros. También recorte con proporciones, giro, espejo, comparar con la original, deshacer y guardar una copia en JPG, PNG o WebP.
- **Pixel art**: nuevo botón «Ejemplo» con la Gioconda en 48 × 64 píxeles.

### Arreglado
- Claves y el PIN del Diario no dejaban escribir: el manejador de teclas cancelaba toda tecla que no fuera Enter.

### Para saber
- El cifrado del navegador (WebCrypto) solo existe con HTTPS o en el propio equipo (localhost). Entrando por `http://IP`, SOTO y Claves lo avisan y no pueden cifrar.

## 3.6.7 — 27 de noviembre de 2026

### Nuevo: diez apps en la Tienda
Se instalan desde la Tienda como cualquier otra app. Corren aisladas con el SDK: solo ven los archivos que eliges y guardan sus datos en tu cuenta.
- **Lector**: libros EPUB, cómics CBZ y TXT. Tiene biblioteca con portadas, recuerda la página en la que ibas, índice, modo día, sepia o noche, tamaño de letra, ancho e interlineado. Abre con «Abrir con» desde Archivos.
- **Solitario**: con baraja diseñada para Sotos; robar 1 o 3, arrastrar o tocar para mover, deshacer, pistas, terminar solo, y estadísticas de ganadas, racha y mejor tiempo.
- **Palabras**: sopa de letras y crucigramas en español que se arman solos, con temas colombianos (frutas, comida, ciudades, animales, música y naturaleza), tres niveles y reto del día.
- **Rompecabezas**: arma tus propias fotos en 12, 24, 48 o 96 piezas con pestañas, que se encajan solas. Tiene imagen de fondo de ayuda y opción de juntar los bordes.
- **Caja de ritmos**: 16 pasos con acentos y 8 instrumentos sintetizados (bombo, caja, hi-hat, palmas, tambora, guacharaca, campana y maracas). Trae ritmos de cumbia, salsa, vallenato, champeta y dembow, con swing, tus ritmos guardados y exportación a .wav.
- **Afinador**: guitarra, tiple, ukelele, bajo o cromático, con aguja, La ajustable y nota de referencia. Incluye metrónomo con compases, acentos y tempo por toques.
- **Pixel art**: lienzos de 16 a 64 con lápiz, borrador, balde, línea, rectángulo, cuentagotas y espejo; paletas retro, cuadros de animación con capa fantasma y vista previa. Exporta a PNG, hoja de sprites o GIF animado.
- **Memes y stickers**: texto arriba, abajo y libre, recorte, borrador y «quitar fondo» por color. Guarda stickers WebP de 512 × 512 con borde blanco, listos para WhatsApp.
- **Diario**: una entrada al día con tu estado de ánimo, calendario de colores, racha, buscador, preguntas para arrancar, exportar a Markdown y PIN opcional.
- **Películas y series**: vistas, viendo, quiero ver y abandonadas, con nota, géneros y pósteres tipográficos. Tiene estadísticas del año y exporta a CSV.

### SDK
- `sotos.files.recent()` y `sotos.files.forget()`: una app puede volver a abrir los archivos que la persona ya le dio, sin pedirlos otra vez. El Lector lo usa para su biblioteca.

### Arreglado
- **Temas Cristal y Vidrio**: el efecto de vidrio desenfocaba también el contenido de las ventanas con apps en marco (Tienda, juegos y Office). Ahora esas ventanas se ven nítidas.

## 3.6.6 — 24 de noviembre de 2026

### Nuevo
- **Carpetas con contraseña en Archivos** (clic derecho → «Poner contraseña…»):
  - sin la contraseña, el servidor no entrega ni deja cambiar nada de lo que hay dentro: ni abrir, descargar, borrar, mover, compartir, enviar, editar en Office ni leer por WebDAV;
  - los enlaces compartidos que ya existían también dejan de entregarlo;
  - la carpeta muestra un candado y pide la contraseña al entrar; queda abierta 15 minutos en ese navegador, o se cierra al momento con «Cerrar con contraseña ahora»;
  - mientras está cerrada, su contenido no sale en la búsqueda, en recientes ni en los adjuntos;
  - una carpeta dentro de otra con contraseña necesita las dos.
  - No es cifrado: para eso está la Bóveda.
- **La Bóveda guarda carpetas enteras.** Al subir o arrastrar una carpeta, desde el computador o desde Archivos, se guarda con sus subcarpetas en vez de solo los archivos sueltos.
  - También tiene botón «Subir carpeta», nueva carpeta, renombrar, mover arrastrando sobre una carpeta o sobre la ruta, borrar carpetas con todo su contenido y buscar en toda la bóveda.
  - Los nombres de las carpetas también van cifrados.
- **Carpetas con contraseña dentro de la Bóveda**: además de la clave de la bóveda, una carpeta puede pedir la suya. Mientras está cerrada, su contenido no se lista ni se entrega.
- **Seleccionar varios elementos arrastrando un recuadro con el mouse**, en Archivos y en la Bóveda. Con Ctrl o Mayús el recuadro se suma a lo que ya estaba seleccionado. Cerca del borde, la lista se desplaza sola.
- La Bóveda tiene clic derecho (abrir, descargar, renombrar, contraseña, eliminar), Ctrl+A, Supr para eliminar lo seleccionado y Retroceso para subir de carpeta.

### Arreglado
- **No se podían eliminar fotos en la Bóveda**: con una foto alta, los botones del visor (Eliminar incluido) quedaban fuera de la ventana. Ahora los diálogos nunca son más altos que la ventana donde se abren. Además se puede eliminar directo desde la cuadrícula, uno o varios a la vez.

## 3.6.5 — 24 de noviembre de 2026

### Arreglado
- **Los enlaces compartidos no se veían**: en «Enlaces activos» solo aparecía «Lectura · cualquiera con el enlace». Ahora cada enlace muestra su dirección, que se puede seleccionar, junto con los botones para copiarlo, abrirlo y dejar de compartir.
- **Enlaces que solo abren en casa**: si entras por una dirección de tu red (por ejemplo `http://192.168.x.x`), la ventana de compartir avisa que esos enlaces solo funcionan conectados a esa misma red.
- **La página de un enlace se quedaba en error** si el servidor se estaba reiniciando. Ahora explica qué pasa y reintenta sola cada pocos segundos.
- **La ventana de compartir (y los demás diálogos) quedaba detrás de las ventanas** después de un rato de uso: cada clic en una ventana la subía de capa hasta tapar los diálogos. Ahora los diálogos van siempre al frente, y el orden de las ventanas se renumera antes de alcanzar el Dock.

### Nuevo
- Los enlaces usan la **Dirección pública de Sotos** (Administración → Servidor) cuando está configurada, así sirven fuera de casa con un dominio o el DDNS del NAS.
- `errores.log` se guarda en la carpeta de datos, así en Docker sobrevive a los reinicios. Además anota cada arranque, para saber si Sotos se reinicia y cuándo.

## 3.6.4 — 24 de noviembre de 2026

### Nuevo
- **Actualizar con un botón.** Cuando hay una versión nueva, el administrador ve al entrar el aviso «Sotos X está disponible» con **Actualizar** y **Más tarde**.
  - Al tocar Actualizar se abre una ventana con el avance: copia de seguridad, descarga, verificación, instalación y reinicio.
  - Cuando Sotos vuelve con la versión nueva, la página se recarga sola.
  - La notificación diaria, el Panel de control y Administración → Servidor abren esa misma ventana.
- **Docker y NAS se actualizan solos.** La versión nueva se instala en la carpeta de datos (`/data/app`), así sobrevive a reinicios y a recrear el contenedor.
  - Al arrancar se usa la más nueva entre la de la imagen y la instalada.
  - Las imágenes anteriores a esta versión hay que reconstruirlas una sola vez (`docker compose up -d --build`).
- **Copias con git** (desarrollo): el botón hace `git pull` y vuelve a compilar el escritorio.

### Arreglado
- El aviso de versión nueva no decía qué hacer en Docker ni en copias con git, y no había botón.

## 3.6.3 — 24 de noviembre de 2026

### Nuevo
- **Carpetas del NAS**: en un NAS (Synology u otro) Sotos muestra las carpetas compartidas montadas en `/nas` tal como están en el disco, sin copiarlas.
  - Se pueden ver fotos y PDF, reproducir video y música (con avance), copiar archivos a tus archivos, guardar los tuyos en el NAS, subir, crear carpetas y renombrar.
  - Borrar los manda a la papelera de la carpeta compartida.
  - Por defecto solo el administrador las ve (`SOTOS_NAS_USERS=todos` para todos) y `SOTOS_NAS_WRITE=0` las deja en solo lectura.
- **Administración → Servicios**: instala después de la instalación los servicios opcionales (Office, Diagramas, Cine, Fotos, navegador virtual) con el avance en vivo; Sotos se reinicia solo para usarlos.
- **Docker en NAS**: la imagen trae el cliente de Docker para instalar esos servicios en el Docker del propio NAS (montando `/var/run/docker.sock`), `SOTOS_UID`/`SOTOS_GID` para correr con los permisos de un usuario de DSM, `SOTOS_DATA_ANTES` para traer los datos de una instalación anterior y una red propia (`sotos-red`) donde los servicios se llaman por nombre.
  - `docker-compose.nas.yml` viene listo y comentado.

### Arreglado
- **Compartir enlaces no copiaba nada** entrando por `http://IP` (Docker, NAS, red local): el navegador solo da acceso al portapapeles con HTTPS o en el propio equipo, y el botón «Copiar» fallaba sin avisar.
  - Ahora copia también por HTTP, avisa si de verdad no se puede y el enlace queda en un campo que se selecciona al tocarlo.
  - Lo mismo para copiar direcciones, correos, teléfonos, el informe del sistema y el enlace de donaciones.
- El ícono del botón «Copiar» del enlace salía como texto invisible y lo dejaba enorme.

## 3.6.2 — 23 de noviembre de 2026

### Nuevo
- **Panel de control** (en Inicio y al tocar el reloj): vista por categorías o por íconos, atrás/adelante y buscador.
  - **Programas y características**: lo instalado con su editor, fecha, tamaño y versión; desinstalar (con opción de borrar los datos de la app) y, para el administrador, quitar apps del servidor.
  - **Programas predeterminados**: qué app abre cada tipo de archivo; el doble clic lo respeta y los archivos sin app propia se abren con la app del SDK que los admite.
  - **Seguridad y mantenimiento**: dos pasos, sesiones, conexión, sincronización, espacio, papelera, copias y actualizaciones, cada uno con su botón para arreglarlo.
  - **Sistema** (con informe para copiar), **Copias de seguridad**, **Herramientas administrativas**, **Cuentas** y **Sesiones**, **Personalización** y **Fondo**.
  - **Sonido** (prueba de altavoz izquierdo y derecho, medidor del micrófono, esquemas de sonido), **Dispositivos** (pantalla, cámaras, micrófonos, batería, red, mandos), **Fecha y hora** (reloj, relojes de otras zonas, comparar la hora con el servidor), **Región** y **Almacenamiento** (uso por tipo, archivos más grandes, vaciar la papelera, borrar la copia local del navegador).
- **Temas Núcleo y Circuito**: Núcleo con metal plateado, título en píldora de gel verde, orbes y menú Inicio de metal; Circuito en negro brillante con líneas de luz cian, rejilla en perspectiva y estelas. Con fondos y sonidos propios.

### Arreglado
- **Los PDF no se abrían**: el servidor mandaba los archivos `.mjs` (y el `.wasm` del abridor de comprimidos) con un tipo equivocado y el navegador se negaba a usarlos.
- **Imagen de Docker**: el `Dockerfile` principal no copiaba `sdk/` ni `VERSION`, así que el contenedor no arrancaba. Ahora trae ffmpeg, guarda la configuración del asistente en `/data` y ajusta los permisos de la carpeta de datos.
- Íconos que salían como texto (el rectángulo de Paint, íconos de Mundos, Juegos y Contactos, la noche en el clima).
- Ajustes → Acerca de muestra la versión real.

## 3.6.1 — 23 de noviembre de 2026

### Arreglado
- **WhatsApp ya no tumba el escritorio**: abrirlo sin el servicio de WhatsApp dejaba la pantalla en blanco. Además, cada ventana queda aislada: si una app falla, solo esa ventana muestra el aviso con «Volver a abrir» o «Cerrar ventana», y el resto de Sotos sigue.
- **Servicio de WhatsApp más resistente**: el servidor ya no se cae si el servicio se corta a mitad de una respuesta; un doble clic en «Vincular» no abre dos sesiones; un mensaje raro no detiene la sesión; si la sesión se abre en otro lado o las credenciales se dañan lo explica en vez de reintentar sin fin; los errores quedan en `errores.log` y el script de arranque lo vuelve a levantar si se cierra.
  - La app muestra «WhatsApp no responde» con «Reintentar ahora» en vez de quedarse cargando.
- **Los temas de época llegan al interior de las apps**: barras laterales, barras de herramientas, botones, campos y selección con el estilo de cada época, íconos de época en las barras laterales y de título, y **modo oscuro** propio de cada época (antes usaba los colores cálidos del tema Sotos).
- **Vidrio de verdad en Cristal y Vidrio**: la barra de tareas, el menú Inicio y las ventanas desenfocan y ondulan el fondo que tienen detrás.
- `?tema=` y `?modo=` ya no se quedan pegados en la dirección después de aplicarse.
- **Bóveda**: se abre también desde Inicio en los temas Grafito y de época; como invitado explica que necesita una cuenta y lleva a iniciar sesión.

### SDK
- `sotos.files.pickFolder()` y `sotos.files.saveIn(carpeta, archivo)` para que una app elija una carpeta y guarde varios archivos en ella.

## 3.6 — 23 de noviembre de 2026

### Nuevo
- **Temas de época**: cinco escritorios completos que recuerdan otras épocas, con arte, fondos, íconos y sonidos propios (sin logos ni marcas de nadie):
  - **Prado** (2001): barra azul brillante, botón verde de Inicio, ventanas azules de esquinas redondas, menú Inicio de dos columnas e inicio de sesión «haga clic en su nombre».
  - **Cristal** (2007) y **Vidrio** (2009): vidrio translúcido con desenfoque y vetas de luz en ventanas, barra y menú Inicio con buscador; Vidrio agrupa las apps en la barra.
  - **Mosaico** (2012): pantalla de mosaicos vivos (hora, calendario, fotos que cambian, avisos) y escritorio plano de bordes rectos.
  - **Aluminio** (Mac): barra de menú arriba, botones de semáforo y dock con lupa.
  - **Íconos-objeto** dibujados para cada app (carpeta, globo, calendario de escritorio, portapapeles…) con el estilo de cada época, carpetas propias y vistas previas en Ajustes → Apariencia. Ctrl + Esc abre Inicio.
- **Sonidos** sintetizados de cada época al entrar y salir, abrir, cerrar, minimizar y maximizar ventanas, abrir Inicio, errores, avisos y vaciar la papelera (se apagan en Apariencia).
- **Tu cuenta a un clic en tu foto**: cambiar correo y contraseña, foto y nombre, verificación en dos pasos y **sesiones abiertas** (ver dónde está abierta tu cuenta y cerrarlas).
- **Datos de las cuentas** (Administración → Servidor): *cada persona* o *solo el administrador*; en el segundo caso el panel lo avisa y el servidor lo hace cumplir. El administrador ahora también cambia el correo de una cuenta.
- **Contribuir**: app para apoyar este Sotos con los medios que publique el administrador (PayPal, Ko-fi, GitHub Sponsors, Buy Me a Coffee, Nequi, Daviplata, Bancolombia, transferencia o un enlace propio), página pública **/#/donar** para compartir, y cómo contribuir al proyecto (errores, ideas, código, traducciones).
- **Descargas al servidor**: pega un enlace y el servidor lo baja a tu carpeta Descargas con progreso en vivo, aunque cierres el navegador; bloquea direcciones internas para que nadie use el servidor como trampolín.

### Arreglado
- Los cambios de contactos hechos desde el celular (CardDAV) no se veían en vivo en la app Contactos.
- 12 íconos que no existían en la fuente y aparecían como texto; el generador de íconos ya no se pasa del límite de Google.

## 3.5.1 — 21 de noviembre de 2026

### Arreglado
- **Actualizaciones más seguras**: el actualizador ahora instala todo lo que trae la versión nueva (antes usaba una lista fija y una carpeta nueva podía faltar, dejando el servidor sin arrancar).
  - Guarda la versión anterior, comprueba que la nueva arranca antes de reiniciar y, si no arranca, vuelve sola a la anterior y lo avisa.

## 3.5 — 21 de noviembre de 2026

### Nuevo
- **Recuperar la contraseña por correo**: «¿Olvidaste tu contraseña?» en la pantalla de acceso envía un enlace de un solo uso que dura 30 minutos.
  - Al cambiarla se cierran las demás sesiones, y si la cuenta tiene verificación en dos pasos también pide el código.
  - La respuesta es la misma exista o no la cuenta.
- **Calendario y contactos en el celular (CalDAV y CardDAV)**: iPhone, iPad y Mac los encuentran solos; Android con DAVx⁵; Thunderbird y Outlook.
  - Se sincronizan tus calendarios, los de tus Mundos y tus contactos en ambos sentidos, con zonas horarias, avisos y eventos que se repiten (se conservan tal cual los manda el celular).
  - Usa las mismas claves por dispositivo de la unidad de red.
- **Selector de archivos del sistema**, el mismo en todas las apps:
  - Sotos Drive con sus carpetas, Recientes, búsqueda, miniaturas, vista de lista, carpeta nueva y «Desde este equipo».
  - Recuerda la última carpeta.
  - Lo usan Correo (adjuntar), Mundos y Bóveda (subir), Calendario y Contactos (importar) y Paint («Guardar como», con aviso antes de reemplazar).
- **Enlaces para compartir más completos**: contraseña (la página la pide y entrega una llave de 12 horas), límite de descargas (sin vistas previas, para que no se pueda saltar), contadores de visitas y descargas, y **carpetas para pedir archivos**: quien tiene el enlace sube archivos con su nombre, sin ver lo que hay dentro; no se pisan archivos con el mismo nombre y te llega un aviso con cada uno.
- **Copia fuera del servidor** (Administración → Copias): después de cada copia local se envía a otro disco, un NAS montado o un almacenamiento S3 (Backblaze B2, Cloudflare R2, Wasabi, AWS S3, MinIO).
  - Solo viaja lo nuevo; en disco lo repetido se enlaza y no ocupa de nuevo; rotación y limpieza del contenido que ya ninguna copia usa; botones «Probar» y «Enviar ahora»; claves cifradas.
  - `node scripts/restaurar-copia.mjs` trae una copia de vuelta desde el bucket sin necesitar el servidor viejo.
- **SDK para crear apps de la Tienda** (`sdk/`):
  - manifiesto `sotos-app.json` con permisos (archivos, datos propios, avisos, usuario);
  - `sotos-sdk.js`: abrir y guardar archivos por el selector del sistema, datos de la app por persona, avisos, título de ventana, tema en vivo y «Abrir con» desde Archivos;
  - las apps corren aisladas (origen opaco: no ven la sesión ni la API) y solo llegan a los archivos que la persona elige;
  - herramientas `crear-app.mjs` y `empaquetar-app.mjs`, tipos para el editor, documentación y una app de ejemplo (Notas Markdown);
  - el administrador instala el `.zip` en **Administración → Apps**; la Tienda muestra autor, versión y permisos.
- Arreglados 12 íconos que no existían en la fuente (Renombrar, flechas de desplegar, papelera vacía…) y el generador de íconos ya no se pasa del límite de Google (la fuente sigue en ~50 KB).
- **Correo del servidor** en Administración → Servidor: cuenta de envío (Gmail, Outlook, iCloud, Yahoo o cualquier SMTP) con la contraseña cifrada, dirección pública de Sotos para los enlaces y botón de prueba.

## 3.4 — 20 de noviembre de 2026

### Nuevo
- **Paquetes de instalación** en cada versión publicada: `Sotos-Setup.exe` para Windows (revisa el equipo, instala, crea accesos en el menú Inicio y el escritorio y abre el asistente), `sotos-x.y.z.zip`/`.tar.gz` con el escritorio ya compilado y `SHA256SUMS.txt`.
- **Instalador de un solo archivo** (`instalar-sotos.ps1` y `instalar-sotos.sh`) con las acciones `instalar`, `actualizar`, `comprobar` y `desinstalar`: descarga la última versión, comprueba su huella SHA-256, separa la aplicación de los datos y, en Linux, puede dejar Sotos como servicio de systemd.
- **Synology y otros NAS**: el paquete trae un `Dockerfile` (con ffmpeg) y `docker-compose.nas.yml` para Container Manager.
- **Actualizaciones desde Administración → Servidor**: aviso diario a los administradores, novedades de la versión y «Actualizar ahora» (copia de seguridad, descarga, verificación SHA-256, reemplazo solo de la aplicación y reinicio).
- `node scripts/empaquetar.mjs` arma todos los paquetes.

### Arreglado
- El panel de Administración quedaba centrado en vertical por un estilo que se aplicaba a toda la ventana.

## 3.3 — 20 de noviembre de 2026

### Nuevo
- **Asistente de instalación web**: al abrir un Sotos recién descargado aparece un asistente de 9 pasos que:
  - elige dónde vivirá Sotos (este computador, hosting o VPS, Synology NAS u otro NAS), con detección automática y consejos para cada caso;
  - revisa los requisitos y muestra la base de datos integrada (SQLite, sin usuarios ni contraseñas de base de datos);
  - configura el sitio, crea la cuenta de administrador y fija las opciones;
  - si hay Docker, instala los servicios opcionales con su avance en vivo.
- **Presentación mientras se instala**: diapositivas con capturas reales de Sotos, barra de avance y registro técnico. Mientras se configura, la barra lateral también va mostrando las funciones.
- **Tema oscuro elegante** (por defecto) y claro, en español e inglés.
- En Windows, opción de **arrancar Sotos al encender** el equipo.
- `scripts/restablecer-clave.mjs` para cambiar la contraseña de una cuenta desde el servidor.

### Seguridad
- Desde otro equipo, el asistente pide un **código de instalación** que muestra la consola del servidor. Mientras Sotos no está instalado nadie puede registrarse, y al terminar el asistente deja de existir.

## 3.2 — 18 de noviembre de 2026

### Nuevo
- **Cine (Jellyfin)**: tus videos y tu música como en un servicio de streaming, con portadas, «continuar viendo» y subtítulos. Cada persona tiene su propia cuenta de Jellyfin, creada por Sotos, que solo ve sus archivos; entra sin otra contraseña.
- **Fotos (Immich)**: tus fotos y videos por fecha y lugar, con reconocimiento de caras, búsqueda inteligente y recuerdos. Immich lee tus fotos de Sotos en modo de solo lectura: nunca las copia ni las modifica.
- **Conectar Sotos como unidad (WebDAV)**: tus archivos como una carpeta más en Windows, Mac, Linux o el celular. Cada dispositivo usa su propia clave, que se puede revocar; lo que se borra va a la Papelera.
- **Videollamadas en los mundos**: video, audio y compartir pantalla directo entre los navegadores; los demás miembros reciben un aviso.
- **Avisos aunque Sotos esté cerrado**, como los de una app del celular (Web Push cifrado de extremo a extremo con el servicio de avisos).
- **Sotos instalable** en el celular o el computador, y **diseño para celular**: cada app a pantalla completa, Dock abajo que se desliza, un toque abre y mantener presionado muestra el menú.
- **Interfaz en inglés**, elegible en Ajustes → Región o en la pantalla de inicio; fechas y números también cambian. Nada de lo que escribe la gente se traduce.
- **Carpetas en el Dock**: arrástralas o usa el clic derecho.

### Seguridad y datos
- **Verificación en dos pasos** con Google Authenticator, Microsoft Authenticator o Authy, con 10 códigos de recuperación. El administrador puede quitarla si alguien pierde el celular.
- **Copias de seguridad automáticas** cada día a las 3:00, con las últimas 7. Los archivos que no cambian no ocupan espacio de nuevo. Pestaña «Copias» en Administración.
- **Papelera que se vacía sola** a los 30 días, con aviso 3 días antes, y **aviso de espacio** al pasar el 80 % y el 95 %.

### Más rápido
- La fuente de íconos pasó de 5,2 MB a 51 KB y cada app se descarga al abrirla: el arranque descarga mucho menos.

## 3.1 — 18 de noviembre de 2026

### Nuevo
- **Coedición en los mundos**: un Word, Excel o PowerPoint de la carpeta de un mundo se abre en Euro-Office u ONLYOFFICE y todos los miembros lo editan a la vez, en una sola sesión en vivo. Quien no es miembro no puede abrirlo.
- **Buscador general** (botón Buscar de la barra superior o `Ctrl + K`): apps, archivos, contactos, eventos, tareas, ajustes y búsqueda en internet, agrupados.
- **Dock personalizable**: arrastra una app desde Aplicaciones o el escritorio para agregarla, arrástrala fuera para quitarla (con deshacer), clic derecho para «Agregar al Dock», «Quitar del Dock» o «Mantener en el Dock». Las apps abiertas que no están fijadas aparecen al final.
- **Mover entre carpetas**: al arrastrar, las carpetas, la ruta de arriba y la barra lateral se abren solas si te detienes encima; y «Mover a…» en el clic derecho con un árbol de carpetas.
- **Galería**: clic derecho sobre una foto con «Abrir ubicación del archivo», usar como fondo, editar con Paint, compartir, propiedades y papelera.
- **Bóveda**: ahora se pueden arrastrar archivos y carpetas desde Archivos de Sotos (con opción de quitar los originales).
- **Bóvedas y administración**: al instalar se elige si el administrador puede revisar las bóvedas de los usuarios (`SOTOS_VAULT_ADMIN`). Si se permite, el panel de administración las lista y las abre, y cada apertura queda en el registro.

### Seguridad
- Cambiar la foto o el nombre del perfil pide la contraseña de la cuenta; el servidor la verifica.

## 3.0 — Lanzamiento oficial (18 de noviembre de 2026)

### Nuevo
- **WhatsApp dentro de Sotos**: cada cuenta vincula su propio WhatsApp con un código QR y lo usa con la interfaz de Sotos (chats, fotos, videos, audios, documentos, enviar archivos de tu nube, chat nuevo por número).
  - Antes de vincular se avisa con claridad que usa un cliente no oficial y que WhatsApp podría suspender el número.
- **Bóveda secreta**: un espacio oculto y cifrado con tu propia clave. No aparece en ninguna lista ni búsqueda, ni el servidor ni un administrador pueden ver lo que guardas, y se cierra sola al dejarla de usar.
- **Paint**: editor de dibujo propio con pincel, borrador, líneas, figuras, relleno, texto, cuentagotas, paleta, deshacer y guardar en Imágenes.
- **Diagramas** (draw.io), **Pizarra** (Excalidraw) y **Código** (el editor de VS Code): guardan en tus archivos; draw.io puede alojarse en tu propio servidor.
- **Correo profesional**: varias cuentas por persona, alias con remitente principal, firma en HTML y un editor con formato (estilos, letras, colores, listas, enlaces, imágenes). Respuestas y reenvíos con la cita en HTML.
- **Videos MKV con audio y subtítulos**: el servidor prepara una sola vez las películas cuyo audio el navegador no reproduce (AC3, E-AC3, DTS), copiando la imagen sin perder calidad.
  - Después se ven como un archivo normal: se adelanta al instante, se elige la pista de audio y los subtítulos, y todo va sincronizado.
  - También lee subtítulos .srt externos.
- **Gestor de transferencias**: barra con el avance de cada subida (velocidad, tiempo restante, cancelar). Los videos grandes se reproducen sin descargarse completos y las descargas van directo al navegador.
- **Avatares**: cinco fotos por defecto (perro, gato, persona, balón y partitura) o la tuya. Cada cuenta, contacto y chat muestra una foto en lugar de círculos con iniciales.
- **Iconos del escritorio arrastrables** a cualquier lugar, recordados en tu cuenta, con «Ordenar iconos».
- **Logo del sistema a elegir**: el actual o el clásico (el husky y la gata).

### Administración
- Tu cuenta aparece primero; puedes revisar los archivos de cada persona **carpeta por carpeta** y eliminar contenido que infrinja derechos de autor, con un motivo que le llega como notificación.
- **Registro** de todo lo que hacen los administradores (ver, abrir, eliminar, cambiar roles o cuotas).
- Quitarte el rol de administrador pide tu contraseña y muestra una advertencia.
- Cuotas de hasta 50 GB por cuenta y archivos de hasta 50 GB.

### Mejoras y correcciones
- iCloud envía correo (siempre por el puerto 587 con STARTTLS) y explica qué usuario usar.
- Colores para todas las apps en el tema Grafito, con iconos dibujados para las nuevas.
- Los widgets de monedas, reloj mundial, sistema y recientes ya no cortan los datos.
- WhatsApp no ocupa conexiones extra del navegador y no repite chats.
- El servidor ya no se cae si la base de datos está ocupada.
- El texto «Abriendo con…» muestra el motor real (ONLYOFFICE o Euro-Office).
- El demo en línea se retiró.

## 2.3 — 17 de noviembre de 2026
- Correo real (IMAP/SMTP) con contraseña cifrada.
- Calendario y tareas.
- Versiones de archivos y copias de seguridad.
- Tienda de apps y panel de administración.
- ONLYOFFICE y Euro-Office probados de punta a punta.
- Navegador virtual (Neko) y WhatsApp Web dentro de Sotos.

## 2.2 — 17 de noviembre de 2026
- Logo nuevo y once widgets.
- Juegos de Dos Lunas y de la sala clásica por separado.
- Miniaturas de video, portadas de música y carpetas con símbolo.
- Animaciones de ventana.

## 2.1 — 16 de noviembre de 2026
- Mundos: muro, carpeta y chat compartidos.
- Notificaciones y contactos con vCard.
- Visor de PDF propio y carátulas de música.
- El tema Grafito.

## 2.0 — 14 de noviembre de 2026
- Reconstrucción completa: archivos reales en la nube, cuentas y sincronización en vivo.
- Word, Excel y PowerPoint con archivos de Office auténticos.
- Navegador con proxy, terminal, enlaces para compartir e instaladores.
