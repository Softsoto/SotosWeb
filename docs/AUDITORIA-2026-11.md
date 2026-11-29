# Auditoría de Sotos Web — noviembre de 2026

Estado de cada hallazgo de las dos revisiones externas («Informe de auditoría y plan» y «Lo que bloquea la venta hoy») y de la revisión propia hecha al corregirlas. Versiones: **3.7.0** (críticos), **3.8.0** (todo lo demás) y **3.9.0** (los tres puntos que quedaban).

Cada corrección tiene una prueba que se puede repetir:
- **Automáticas** (`npm test`, que también corre en GitHub Actions con cada cambio):
  - `tests/unitarias.test.mjs`: filtro de red, cifrado de copias, firma de versiones, manifiesto del SDK y motor de ajedrez.
  - `tests/servidor.test.mjs`: instala un Sotos limpio en una carpeta temporal y prueba la seguridad de punta a punta.
- **Manuales**, en un navegador real: las documentadas al final.

## 1. Críticos

| # | Hallazgo | Estado | Cómo se corrigió |
|---|---|---|---|
| C1 | Descargas llegaban a la red interna con `http://[::ffff:127.0.0.1]` (Node lo convierte en `[::ffff:7f00:1]`) | **Corregido** (3.7.0) | Un solo filtro para todo el servidor (`server/red.mjs`). Bloquea loopback, redes privadas, enlace local, CGNAT, multicast, documentación, 198.18/15 y las IPv6 que esconden una IPv4 (`::ffff:…`, `::a.b.c.d`, NAT64 64:ff9b::/96, 6to4 2002::/16, Teredo), además de los nombres internos (`localhost`, `*.local`, nombres sin punto). |
| C2 | DNS rebinding en descargas, permiso «net» de las apps y proxy | **Corregido** (3.7.0) | `fetchSeguro` se conecta a la misma IP que se revisó, sin volver a preguntar al DNS. TLS sigue comprobando el certificado del nombre. Las redirecciones se revisan una por una. Probado simulando el ataque: el DNS da una IP pública al revisar y 127.0.0.1 a una segunda consulta, y la conexión no llega al servidor interno. |
| C3 | Siete apps sin sandbox y con la sesión del usuario; tres cargaban librerías de CDN sin `integrity` | **Corregido** (3.7.0) | Afinador, Extractor de audio, Diagnóstico, Metadatos PDF, Pinball, Informes y Panel corren aisladas mediante el SDK. Lo que guardaban en el navegador pasa a la cuenta (`comun/almacen.js`, con migración automática). pdf.js y jsPDF van dentro del repositorio con sus licencias. El Extractor de audio se rehízo sin ffmpeg.wasm (núcleo GPL). |
| C4 | Neko: un solo Firefox compartido, con acceso a la red del servidor | **Corregido** (3.7.0) | Solo para el administrador. Un contenedor por persona, con salida solo a internet, queda para cuando se necesite multiusuario. |

## 2. Altos

| # | Hallazgo | Estado | Cómo se corrigió |
|---|---|---|---|
| A1 | CSP `default-src *` en las apps del SDK | **Corregido** (3.7.0) | CSP por app: origen opaco, `connect-src 'self'` (la red solo por `sotos.net.fetch`), imágenes y medios solo de los sitios declarados, sin scripts de otros sitios. |
| A2 | `/apps/` se servía sin CSP sandbox | **Corregido** (3.7.0) | La misma CSP por app para `/apps/<id>/` y `/ext-apps/<id>/`. |
| A3 | Copias fuera del servidor sin cifrar y con `secrets.json` | **Corregido** (3.8.0) | Todo lo que sale va cifrado con AES-256-GCM por bloques autenticados (formato SOTB). La clave vive en `clave-copias.key`, nunca entra en ninguna copia, y el administrador la descarga con su contraseña. El script `scripts/restaurar-copia.mjs` descifra y verifica. Las copias viejas sin cifrar se borran del destino tras el primer envío cifrado. Probado de punta a punta con destino «carpeta»: restauración idéntica byte a byte, clave equivocada rechazada y un solo byte cambiado detectado. |
| A4 | Registro abierto por defecto | **Corregido** (3.7.0) | Cerrado por defecto en `.env.example`, Docker Compose e instaladores. El administrador lo abre en Administración. |
| A5 / F-09 | Las actualizaciones solo verificaban la huella que da GitHub, y si no venía instalaban igual | **Corregido** (3.8.0) | Cada versión publica `SHA256SUMS.txt` firmado con ed25519. La clave pública va dentro de Sotos y la privada nunca está en el repositorio. Sin firma válida, o si el paquete no está en la lista firmada, no se instala nada. |
| F-01 | La cuota no se aplicaba en subidas sin `Content-Length` | **Corregido** (3.8.0) | Se cuentan los bytes reales mientras llegan y se suma lo que la misma cuenta está subiendo en paralelo. Probado con subidas *chunked* y con dos subidas simultáneas. |
| F-02 | El proxy del Navegador era accesible sin sesión | **Corregido** (3.7.0) | Pase firmado de 12 horas que solo pide el escritorio con sesión, más un límite de peticiones por persona. |
| F-03 | DNS rebinding en el proxy | **Corregido** (3.7.0) | Igual que C2. |
| F-04 | Las copias no incluían Immich | **Corregido** (3.8.0) | La copia guarda la configuración, un volcado de Postgres (`pg_dumpall` dentro del contenedor, comprimido) y la biblioteca de fotos, enlazada para no ocupar dos veces. Si Docker no responde, la copia sigue y queda anotado. |
| F-05 | IMAP y SMTP podían apuntar a destinos internos | **Corregido** (3.7.0) | Las cuentas de cada persona solo van a servidores públicos y a puertos de correo, con la IP fijada. El SMTP del servidor, que configura el administrador, puede ser interno. `SOTOS_MAIL_ALLOW_LAN=1` permite un servidor de correo de la red local. |
| F-06 | La bóveda no era de conocimiento cero | **Corregido** (3.8.0) | La bóveda v2 cifra en el navegador. Las llaves salen de scrypt (N=2¹⁵) y HMAC; contenido y nombres van con AES-256-GCM. El servidor solo recibe bytes opacos y un verificador de un solo sentido, y las carpetas con contraseña se identifican por huellas HMAC. No hay llave del administrador. Las bóvedas v1 se pasan a v2 con un clic, recifrando en el navegador; las carpetas conservan su contraseña. Necesita HTTPS o localhost (WebCrypto). |

## 3. Medios

| # | Hallazgo | Estado | Cómo se corrigió |
|---|---|---|---|
| F-07 | S3 aceptaba `http://` | **Corregido** (3.7.0) | Solo HTTPS. `SOTOS_S3_ALLOW_HTTP=1` lo permite para un laboratorio. |
| F-08 | El saneado del correo dejaba vías de carga remota (`srcset`, CSS) | **Corregido** (3.7.0) | El visor de mensajes tiene su propia CSP: nada remoto hasta pulsar «Mostrar imágenes», ni por `srcset`, ni por CSS, ni por fuentes. |
| F-10 | Los límites de intentos vivían en memoria | **Corregido** (3.8.0) | Se guardan en SQLite cada 5 s y al apagarse, y se recuperan al arrancar. Probado: un bloqueo de inicio de sesión sobrevive a un reinicio. Con varias instancias haría falta un almacén compartido; Sotos corre en un proceso. |
| 11 | Instalador: `isLocal` se podía falsear detrás de un proxy | **Corregido** (3.7.0) | El servidor siempre exige el código. La página solo lo rellena sola si la conexión llega directo por loopback y sin cabeceras de proxy. El código también queda en `datos/codigo-instalacion.txt`. |
| 12 | WebDAV mostraba `.svg` con scripts en el origen de Sotos | **Corregido** (3.7.0) | Misma CSP sandbox que los enlaces compartidos. |
| 13 | `files.recent` daba acceso permanente y no se separaba por cuenta | **Corregido** (3.7.0) | Separado por cuenta y con vencimiento a los 90 días. |

## 4. Endurecimiento y calidad

| Punto | Estado |
|---|---|
| Página de enlaces compartidos: `style` e imágenes remotas en `.docx` | **Corregido**: modo estricto, solo imágenes incrustadas y estilos de texto seguros. |
| `OO_VERSION=latest` | **Corregido**: fijada en 9.1.0. |
| Pruebas automáticas y CI | **Hecho**: `npm test` (18 casos) y GitHub Actions en cada cambio. |
| Docker usado directamente por el proceso de Sotos (equivale a root) | **Corregido** (3.9.0): todo pasa por un único punto (`server/docker.mjs`) con una política estricta (`server/docker-politica.mjs`): imágenes fijas, sin `--privileged`, `--cap-add`, red o PID del equipo, sin montar `docker.sock` ni carpetas fuera de los datos, compose de Immich revisado y solo dos `exec` fijos. Además existe el **ayudante de Docker** (`server/docker-ayudante.mjs`), un proceso aparte en 127.0.0.1 con token: Sotos corre sin acceso a Docker. El panel avisa cuando se usa Docker directo. Probado: `tests/docker.test.mjs` (permitidos, 15 casos prohibidos, compose malicioso, ayudante con token). |
| Las actualizaciones en modo «git» no verifican firma | **Corregido** (3.9.0): la lista firmada incluye el commit exacto de cada versión (`git:vX.Y.Z`). El actualizador trae solo esa etiqueta, comprueba que apunta a ese commit y avanza con `merge --ff-only` a ese commit, no a lo que haya en la rama. Sin firma válida no toca nada. |
| WhatsApp solo por un cliente no oficial (riesgo de bloqueo, términos de Meta) | **Corregido** (3.9.0): integración con la **API oficial de WhatsApp Business** (`server/wa-cloud.mjs`): webhook con firma HMAC, sin duplicados, ventana de 24 horas y plantillas, acceso por cuenta y token solo en el servidor. Probado de punta a punta sin red (`tests/servidor.test.mjs`) y en el navegador. |
| Copias locales (`datos/copias`) sin cifrar | **Aceptado**: están en el mismo disco que los datos. Lo que sale del servidor sí va cifrado. |

## 5. Hallazgos de la revisión propia

| Hallazgo | Estado |
|---|---|
| La bóveda no contaba en la cuota: se podía guardar sin límite en ella | **Corregido** (3.8.0): las dos versiones cuentan con lo de Archivos, y Archivos también cuenta la bóveda. Si el tamaño declarado no cabe, se rechaza antes de recibir nada (507). |
| Huellas malformadas en la bóveda v2 daban error 500 | **Corregido**: ahora 400. |
| Al pasar una bóveda v1 a v2, una carpeta con contraseña que no tenía marca desaparecía de la vista | **Corregido** antes de publicar: la migración crea la marca. Probado con una bóveda v1 real. |
| Comandos del sistema armados con texto del usuario | **Revisado, sin hallazgos**: todos los `spawn` y `execFile` usan listas de argumentos sin shell, y la terminal del escritorio es simulada. |
| Contraseñas de enlaces compartidos sin límite | **Revisado, sin hallazgos**: 10 intentos cada 15 minutos por IP y enlace. |

## 6. Licencias y servicios de terceros

Detalle en [LICENCIAS.md](LICENCIAS.md). En resumen:
- **Bibliotecas:** ninguna de las que se distribuyen prohíbe el uso comercial; todas son MIT, BSD, Apache-2.0 u OFL (las fuentes).
- **jszip y dompurify:** tienen doble licencia, y en ambos casos se usa la permisiva.
- **Clima:** pasó de Open-Meteo (gratis solo sin fines comerciales) a MET Norway (CC BY 4.0) y OpenStreetMap/Nominatim (ODbL), citando la fuente.
- **WhatsApp:** el cliente no oficial (Baileys) viola los términos de Meta y su biblioteca de cifrado (libsignal) es GPL-3.0. Viene apagado: el administrador lo instala aparte y cada persona acepta el riesgo. Su código GPL no va en los paquetes de Sotos; npm lo instala en el servidor de quien lo activa.
- **RAR:** se abre con unRAR oficial de RARLAB en WebAssembly. Su licencia permite usarlo gratis para descomprimir en cualquier programa, también comercial; solo prohíbe usarlo para hacer un compresor RAR.
- **Servicios opcionales:** ONLYOFFICE (AGPL-3.0), Immich (AGPL-3.0) y Jellyfin (GPL-2.0) corren como programas aparte y no obligan a abrir el código de Sotos. Si se modifican, hay que publicar esos cambios.

## 7. Pruebas manuales hechas en un navegador real

- **Críticos y apps:**
  - El Panel aislado recuperó una tarea guardada antes del aislamiento.
  - Metadatos PDF analizó un PDF con la copia local de pdf.js.
  - El Extractor de audio sacó el audio de un MP4 sin ffmpeg.
  - El Navegador abrió una página por el proxy con el pase.
- **Bóveda v2:**
  - Una v1 con imagen, carpeta vacía y carpeta con contraseña se pasó a v2, y la imagen se descifra en el navegador.
  - Se creó una bóveda nueva, rechazó una clave equivocada y se reabrió con la correcta.
  - En el servidor no quedan nombres ni contenido legibles.
- **Archivos comprimidos:**
  - RAR5, RAR5 con contraseña y nombres cifrados, 7z y ZIP.
  - Lo extraído es idéntico a los originales (SHA-256).
  - Se creó un ZIP con una carpeta y se volvió a abrir.
- **Clima:** el widget y la app con MET Norway: hora local, salida y puesta del sol a pocos minutos de las reales.

## 8. Plan de endurecimiento (3.10.0)

| Punto del plan | Estado | Prueba |
|---|---|---|
| Q-01..Q-04 Cuotas con reservas persistentes | **Hecho** (`server/cuota.mjs`, `fs.mjs`) | `servidor.test` (sin Content-Length, paralelas, sin enlazar, copiar, `replace` con tamaños falsos, reinicio) y `unitarias.test` (cuarentena y limpieza) |
| V-01..V-03 Bóveda E2E: longitud SOTV exacta y reservas | **Hecho** (`vault.mjs`) | size=0, menor, mayor, negativo, no entero, vacío, marca, exacto y dos a la vez |
| D-01 Rutas canónicas (enlaces simbólicos) | **Hecho** (`docker-politica.mjs` realPath/insideReal) | `docker.test` con *junction* real |
| D-02 Compose efectivo contra lista cerrada | **Hecho** (`docker compose config --format json` en modo directo y en el ayudante) | Compose oficial pasa; anclas, forma larga, variables, imagen o servicio ajeno, entrypoint, driver_opts y red externa se rechazan |
| D-03 Ayudante remoto HTTP, modo directo en producción | **Hecho** (`docker.mjs`) | HTTP a otra IP rechazado sin enviar el token; producción cerrada salvo `SOTOS_DOCKER_DIRECT=1` |
| W-01/W-02 Secretos de WhatsApp | **Hecho** (`secretos.mjs`, sobres `sv1` con AAD por campo) | SQLite sin secretos en claro, migración idempotente, sobre manipulado sin sobrescribir, lectura tras reinicio |
| U-01 Actualizador git reversible | **Hecho** (worktree temporal, historial, `reset --keep`) | `actualizador.test`: firma y etiqueta equivocadas, cambios propios, compilado y arranque fallidos, falla al activar con vuelta sola, vuelta manual |
| B-01 Immich real | **Pendiente**: necesita Docker encendido y un Immich de laboratorio. Lo que sí está: la copia sin volcado queda marcada como **parcial** y el panel lo avisa | — |
| B-02 S3 | **Hecho contra un S3 simulado** (servidor local en memoria). **Falta un bucket real** | `copias.test`: sin nombres ni contenido a la vista, archivo editado del mismo tamaño, rotación, restauración funcional (un Sotos nuevo arranca sobre lo restaurado y lee el archivo) y clave equivocada |

Hallazgos propios durante el endurecimiento, corregidos:
- Copiar un archivo y `replace` aceptaban los tamaños del navegador.
- En S3, `copia.json` subía sin cifrar.
- Un archivo editado con el mismo tamaño no se volvía a subir.
- La limpieza de S3 borraba contenido si una lista no se podía leer.

**Sin probar (3.9.0):**
- WhatsApp Business contra la API real de Meta: hacen falta una app de Meta, un número y una dirección HTTPS pública. Se probaron el webhook firmado, la bandeja, los permisos y la ventana de 24 horas con mensajes simulados.
- El ayudante de Docker instalando un servicio real: este equipo no tenía Docker encendido. Se probaron la política, el token y la ejecución de `docker info` por el ayudante.
- Una actualización real con git firmada: se comprueba al pasar de 3.9.0 a la siguiente.

**Sin probar (3.8.0):**
- El volcado real de Immich, porque no había Docker encendido.
- El envío de copias cifradas a un S3 real; sí se probó con destino «carpeta».
- El Afinador y el Diagnóstico con micrófono o cámara de verdad.
- El botón Actualizar contra la primera versión firmada; se comprueba al publicar la siguiente.

© 2026 Sebastian Sotomontes
