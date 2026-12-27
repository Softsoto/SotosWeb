# Línea de tiempo de Sotos

Cómo pasó Sotos de un prototipo de una sola página a un escritorio en la nube con servidor propio, en un mes. Cada etapa tiene una captura real de esa época, tomada de la versión de ese día.

© 2026 Sebastian Sotomontes · [Volver al README](../README.es.md) · [Historial de cambios completo](../CHANGELOG.md)

---

## 13 de noviembre de 2026 · El prototipo

<p align="center"><img src="linea-de-tiempo/01-prototipo.jpg" alt="Primer prototipo de Sotos: fondo azul, barra de menú arriba, dock de colores abajo y la ventana de Archivos" width="100%"></p>

Todo empezó como un solo archivo HTML que se abría sin servidor. Fondo azul, barra de menú arriba, dock de íconos de colores abajo, ventanas con los tres botones de colores y un widget del clima de ejemplo. Las apps ya estaban (Archivos, Documentos, Hojas, Presentaciones, Galería, Correo, Mensajes, Navegador, Música, Juegos, Terminal, Tienda y Ajustes), pero los archivos y los datos eran de mentira: nada se guardaba.

## 14 de noviembre · Versión 2.0: la reconstrucción

<p align="center"><img src="linea-de-tiempo/02-reconstruccion.jpg" alt="Sotos 2.0: identidad de papel y tinta con el fondo ilustrado Páramo, carpetas mostaza y botones arcilla" width="100%"></p>

Al día siguiente el proyecto se rehízo desde cero con Vite y un servidor en Node.js:

- **Archivos de verdad**: cuentas, nube por usuario y sincronización en vivo.
- **Office auténtico**: Word, Excel y PowerPoint que leen y escriben `.docx`, `.xlsx` y `.pptx`.
- Terminal, enlaces para compartir e instaladores.
- **Identidad propia**: papel y tinta, carpetas mostaza, acentos arcilla y ocho fondos ilustrados de paisajes colombianos que se dibujan a la resolución de la pantalla. En la captura, el Páramo con frailejones.

## 16 y 17 de noviembre · Versiones 2.1 a 2.3: Grafito y la oficina completa

<p align="center"><img src="linea-de-tiempo/03-grafito.jpg" alt="Tema Grafito: escritorio gris y carbón con dock lateral de altura completa y ventanas planas" width="100%"></p>

Llega el segundo estilo, **Grafito**: gris y carbón, con un riel lateral de altura completa, ventanas planas y fondo en blanco y negro, en claro y oscuro. Es un homenaje a inevio. En los mismos días llegan:

- **Para compartir**: Mundos (muro, carpeta y chat compartidos), notificaciones, contactos y visor de PDF.
- **Para la oficina**: correo real con IMAP y SMTP, calendario, tareas, versiones de archivos, Tienda y panel de administración.
- **Euro-Office y ONLYOFFICE** dentro de Sotos.

## 18 de noviembre · Versión 3.0: lanzamiento oficial

Primera versión pública:

- WhatsApp dentro de Sotos.
- **Bóveda secreta** cifrada.
- Paint, Diagramas, Pizarra y Código.
- Películas MKV con audio y subtítulos.
- Avatares.

Ese mismo día salieron la 3.1 (coedición en vivo, buscador general) y la 3.2 (Cine con Jellyfin, Fotos con Immich, Sotos como unidad de red y verificación en dos pasos).

## 20 y 21 de noviembre · Versiones 3.3 a 3.5: instalarlo en cualquier parte

- **Asistente de instalación**: computador, hosting, Synology u otro NAS, con una presentación mientras se instala.
- **Paquetes**: instalador `.exe` para Windows, instalador de un solo archivo para Linux y paquete para Synology.
- **Para crear apps**: el SDK para las apps de la Tienda.
- **Sincronización con el celular**: calendario y contactos (CalDAV y CardDAV).

## 23 de noviembre · Versión 3.6: los temas de época

<p align="center"><img src="linea-de-tiempo/04-epoca-prado.jpg" alt="Tema de época Prado: barra azul, botón verde de Inicio, menú de dos columnas y colinas verdes" width="100%"></p>
<p align="center"><img src="linea-de-tiempo/04-epoca-cristal.jpg" alt="Tema de época Cristal: barra oscura translúcida, botón de Inicio redondo, menú de dos columnas y fondo de ondas azul petróleo" width="100%"></p>

Cinco escritorios completos que recuerdan otras épocas, cada uno con arte, íconos, fondos y sonidos propios: **Prado** (2001), **Cristal** (2007), **Vidrio**, **Mosaico** y **Aluminio**. Ninguno lleva logos ni marcas de nadie. Después llegaron el Panel de control, las carpetas del NAS, actualizar con un botón, las carpetas con contraseña y más de veinte apps nuevas en la Tienda: Lector, Facturas, Ventas, Ajedrez con motor propio, Sismos, Estación espacial y otras.

## 28 y 29 de noviembre · Versiones 3.7 a 3.10: seguridad

Una auditoría de seguridad completa y sus arreglos:

- red saliente con un solo filtro;
- todas las apps aisladas;
- bóveda cifrada en el navegador de extremo a extremo;
- copias fuera del servidor cifradas;
- actualizaciones firmadas;
- WhatsApp Business con la API oficial.

El modo oscuro pasa a un carbón frío con acento azul.

## 11 de diciembre · Versión 3.11: Moderno, Studio, vidrio y NAS

<p align="center"><img src="linea-de-tiempo/06-moderno-vidrio.webp" alt="Tema Moderno con transparencias sobre el fondo Ondas: dock flotante, ventanas con título de vidrio y bandeja abajo a la derecha" width="100%"></p>

El diseño se ordena en **tres personalidades**:

- **Clásico**: Sotos, Grafito y los temas de época.
- **Moderno**: dock flotante, lanzador con categorías, bandeja abajo a la derecha e íconos propios con volumen.
- **Studio**: el tema lo arma cada persona.

En Moderno y Studio, la barra, el dock, los paneles y los títulos de las ventanas son de **vidrio esmerilado** que toma el color del fondo. Llegan también:

- fondos en 4K;
- el **motor de almacenamiento** que convierte un mini PC en un NAS;
- WhatsApp integrado sin Docker.

Sotos vuelve a ser software libre con licencia MIT.

## 12 de diciembre · Hoy: utilidades y el celular con tu tema

<p align="center"><img src="linea-de-tiempo/07-celular.jpg" alt="Pantalla de inicio de Sotos en el celular con el tema Moderno y transparencias" width="38%"></p>

- **Moderno es el tema principal**, con **Ondas**, un fondo 4K hecho para Sotos (y sus variantes Ondas de noche y Laguna): lo reciben todas las cuentas nuevas, los invitados y el demo, también en la pantalla de acceso y dentro de las apps de la Tienda.
- **Cinco apps nuevas**: Convertidor, Autenticador, Grabadora, Prueba de velocidad y Contenedores.
- **DNS dinámico** con DuckDNS, No-IP, Dynu, FreeDNS y Cloudflare.
- Word y Excel abren el editor propio cuando el servidor de documentos no está encendido.
- La pantalla del celular toma los colores y las transparencias del tema elegido.

---

## En números

| Fecha | Versión | Hito |
|---|---|---|
| 13 nov | prototipo | Un archivo HTML, datos de ejemplo |
| 14 nov | 2.0 | Servidor, cuentas, nube y Office real |
| 16 nov | 2.1 | Mundos y tema Grafito |
| 17 nov | 2.2 – 2.3 | Correo, calendario, tareas, Tienda, Euro-Office |
| 18 nov | 3.0 – 3.2 | Lanzamiento, WhatsApp, bóveda, Cine y Fotos |
| 20 nov | 3.3 – 3.4 | Asistente e instaladores |
| 21 nov | 3.5 | SDK, CalDAV y CardDAV |
| 23 nov | 3.6 | Temas de época |
| 24 – 27 nov | 3.6.1 – 3.6.9 | Panel de control, NAS, más de 20 apps |
| 28 – 29 nov | 3.7 – 3.10 | Auditoría de seguridad |
| 11 dic | 3.11 | Moderno, Studio, vidrio, motor de almacenamiento, MIT |
| 12 dic | en desarrollo | Moderno con el fondo Ondas como tema principal, utilidades, DNS dinámico |
