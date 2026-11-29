# Licencias de terceros

Sotos Web es software comercial (© 2026 Sebastian Sotomontes; ver [LICENSE](../LICENSE)). Las versiones hasta la 3.9.1 son MIT. Esta página lista lo que usa de otros y bajo qué condiciones. Todo permite el uso comercial; donde hay una condición, se indica.

## Bibliotecas incluidas en el escritorio

| Biblioteca | Licencia | Uso |
|---|---|---|
| React, React DOM | MIT | Interfaz |
| Monaco Editor | MIT | Editor de código |
| Excalidraw | MIT | Pizarra |
| docx, ExcelJS, PptxGenJS, mammoth | MIT / BSD-2-Clause | Documentos de Office |
| JSZip | MIT (doble licencia MIT o GPL-3.0; se usa MIT) | ZIP |
| pdf.js (pdfjs-dist) | Apache-2.0 | Visor de PDF y Metadatos PDF (`apps/pdfmeta/lib`, con su licencia) |
| jsPDF, jspdf-autotable | MIT | Informes técnicos (`apps/informes/lib`, con su licencia) |
| libarchive.js (+ libarchive) | MIT (+ BSD) | 7z, TAR, GZ, BZ2, XZ |
| node-unrar-js (+ unRAR de RARLAB) | MIT (+ licencia de unRAR) | RAR. La licencia de unRAR permite usar su código para extraer archivos RAR en cualquier programa, también comercial y gratis, pero no para crear un compresor compatible con RAR. Texto completo: https://www.rarlab.com/license.htm |
| DOMPurify | Apache-2.0 (doble licencia con MPL-2.0; se usa Apache) | Saneado de HTML |
| qrcode | MIT | Códigos QR |
| Material Symbols | Apache-2.0 | Íconos |
| Onest, Lato, Hanken Grotesk, Space Grotesk, JetBrains Mono | SIL OFL-1.1 | Fuentes (se pueden incluir en un producto comercial; no se venden sueltas) |

El servidor no tiene dependencias de npm.

## Datos y APIs externas (citando la fuente)

| Fuente | Licencia o términos | Dónde |
|---|---|---|
| MET Norway (api.met.no) | CC BY 4.0, uso comercial permitido; se cita y el programa se identifica | Widget y app Clima |
| OpenStreetMap / Nominatim | ODbL; una consulta por segundo, sin autocompletar, citando a los colaboradores de OpenStreetMap | Búsqueda de ciudades |
| Natural Earth (world-atlas) | Dominio público | Mapa de Sismos y Estación espacial |
| USGS Earthquake Hazards | Dominio público (gobierno de EE. UU.) | Sismos |
| wheretheiss.at | Uso libre con límite de frecuencia | Estación espacial |
| ExchangeRate-API (open access), Frankfurter (BCE) | Uso libre citando la fuente / datos del BCE | Monedas y Finanzas |
| Wikipedia / Wikimedia | CC BY-SA (textos) y licencias de cada imagen | Enciclopedia |

## Servicios opcionales (programas aparte)

Se instalan aparte, desde Administración o con Docker. Al ser programas independientes, no cambian la licencia de Sotos. Si alguno se modifica, sus cambios deben publicarse según su licencia.

| Servicio | Licencia | Nota |
|---|---|---|
| ONLYOFFICE Docs Community | AGPL-3.0 | Versión fija en 9.1.0. Revisa el límite de conexiones simultáneas de esa versión. |
| Euro-Office | AGPL-3.0 | Alternativa a ONLYOFFICE |
| Immich | AGPL-3.0 | Fotos |
| Jellyfin | GPL-2.0 | Cine |
| draw.io | Apache-2.0 | Diagramas |
| Neko | Apache-2.0 | Navegador virtual (solo para el administrador) |
| WhatsApp Business (API oficial de Meta) | Términos de Meta para WhatsApp Business; de pago por conversación | Integración propia de Sotos, sin bibliotecas de terceros. Es lo recomendado para un negocio. |
| WhatsApp personal (Baileys + libsignal) | MIT + **GPL-3.0** | **No oficial**: viola los términos de Meta y puede hacer que bloqueen el número. Viene apagado y npm lo instala en el servidor de quien lo activa; no va en los paquetes de Sotos. Para un negocio, usa WhatsApp Business (oficial), incluido en Sotos. |

© 2026 Sebastian Sotomontes
