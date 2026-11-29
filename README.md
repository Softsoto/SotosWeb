<p align="center"><img src="docs/banner.png" alt="Sotos Web, tu ordenador en la nube" width="100%"></p>

<h1 align="center">Sotos Web</h1>
<p align="center"><b>Tu escritorio en la nube, en tu propio servidor.</b><br>Archivos, documentos de Office, correo, calendario, fotos, cine, intranet y apps, en una pestaña del navegador.</p>

<p align="center">
  <a href="https://sotomontes.com/sotos-web/"><b>Página del proyecto</b></a> ·
  <a href="https://sotomontes.com/sotos-web/demo/"><b>Probar el demo</b></a> ·
  <a href="https://github.com/Softsoto/SotosWeb/releases/latest"><b>Descargar</b></a> ·
  <a href="CHANGELOG.md">Novedades</a>
</p>

| | |
|---|---|
| **Versión** | 3.10.0 |
| **Funciona en** | Windows, Linux, Docker y NAS (Synology, QNAP, TrueNAS, Unraid) |
| **Licencia** | [Comercial](LICENSE): gratis para uso personal y de prueba |
| **Autor** | Sebastian Sotomontes |

<p align="center"><img src="docs/capturas/escritorio.jpg" alt="Escritorio de Sotos con ventanas, dock y widgets" width="100%"></p>

## Qué es

Sotos es un sistema operativo web que instalas en tu equipo, en un servidor o en tu NAS. Tus archivos y tus datos se quedan contigo, no en la nube de otro. Lo abres desde cualquier navegador y encuentras tu escritorio tal como lo dejaste: ventanas, dock, carpetas y apps.

Está pensado para personas, familias y empresas que quieren su propia nube con la comodidad de un escritorio de verdad.

## Lo que trae

- **Archivos**: tu disco en la nube, con subidas grandes, versiones, papelera, carpetas con contraseña, enlaces públicos con contraseña o vencimiento y unidad de red WebDAV.
- **Office**: documentos, hojas de cálculo y presentaciones compatibles con Word, Excel y PowerPoint. Con el servidor de documentos opcional, también hay edición en grupo.
- **Correo**: varias cuentas, alias, firma y editor en HTML.
- **Calendario, tareas y contactos**: se sincronizan con el celular (CalDAV y CardDAV).
- **Fotos y cine**: reconocimiento de caras, recuerdos y videos MKV con subtítulos.
- **Anuncios (intranet)**: banners, avisos importantes con imagen y notificaciones para todo el equipo, con fechas y conteo de quién los vio.
- **Mundos**: espacios compartidos con muro, chat y carpeta común.
- **Bóveda de extremo a extremo**: se cifra en tu navegador, así que ni el servidor ni el administrador pueden abrirla.
- **WhatsApp Business**: con la API oficial de Meta, como bandeja compartida para tu empresa.
- **Tienda de apps** y un **SDK** para crear las tuyas (el SDK es libre, con licencia MIT).
- **Accesibilidad**: tamaño, contraste, filtros para daltonismo, lectura en voz alta, doble clic y puntero ajustables, y luz nocturna.
- **Administración**: cuentas, cuotas, registro, copias diarias, copias cifradas fuera del servidor y actualizaciones firmadas con un clic.

<p align="center"><img src="docs/capturas/word.jpg" alt="Documento de Word abierto en Sotos" width="49%"> <img src="docs/capturas/excel.jpg" alt="Hoja de cálculo en Sotos" width="49%"></p>
<p align="center"><img src="docs/capturas/correo.jpg" alt="Correo en Sotos" width="49%"> <img src="docs/capturas/calendario.jpg" alt="Calendario en Sotos" width="49%"></p>
<p align="center"><img src="docs/capturas/archivos.jpg" alt="Archivos en Sotos" width="49%"> <img src="docs/capturas/tienda.jpg" alt="Tienda de apps de Sotos" width="49%"></p>

## Temas

Además del tema propio de Sotos y de Grafito, hay temas de época que recuerdan los escritorios de distintos años, cada uno con sus ventanas, íconos y sonidos dibujados desde cero.

<p align="center"><img src="docs/capturas/tema-grafito-light.jpg" alt="Tema Grafito" width="32%"> <img src="docs/capturas/tema-prado.jpg" alt="Tema Prado" width="32%"> <img src="docs/capturas/tema-cristal.jpg" alt="Tema Cristal" width="32%"></p>
<p align="center"><img src="docs/capturas/tema-vidrio.jpg" alt="Tema Vidrio" width="32%"> <img src="docs/capturas/tema-aluminio.jpg" alt="Tema Aluminio" width="32%"> <img src="docs/capturas/tema-mosaico.jpg" alt="Tema Mosaico" width="32%"></p>

## Seguridad

- **Contraseñas**: se guardan con scrypt, con verificación en dos pasos opcional y límite de intentos.
- **Bóveda**: cifrada de extremo a extremo.
- **Copias**: las que salen del servidor van cifradas.
- **Actualizaciones**: firmadas con ed25519; Sotos solo instala versiones de su autor.
- **Apps**: corren aisladas y solo llegan a internet por los sitios que declaran.
- **Red**: hay un filtro de red contra el acceso a equipos internos.
- **Auditoría**: el detalle de la auditoría de seguridad está en la página del proyecto.

## Instalar

1. Descarga la última versión en [Releases](https://github.com/Softsoto/SotosWeb/releases/latest):
   - **Windows**: `Sotos-Setup.exe`.
   - **Linux o un hosting**: `instalar-sotos.sh`.
   - **Windows por consola**: `instalar-sotos.ps1`.
   - **Docker o un NAS**: el paquete `.zip` o `.tar.gz`.
2. Abre la dirección que te indica y termina la configuración en el asistente: cuenta de administrador, nombre y servicios opcionales.
3. Para actualizar, usa el botón **Actualizar** en Administración. Cada versión va firmada.

Cada descarga trae su huella en `SHA256SUMS.txt`, firmada en `SHA256SUMS.txt.sig`.

## Licencia

Sotos es software comercial (© 2026 Sebastian Sotomontes, ver [LICENSE](LICENSE)).
- **Gratis:** usarlo en tus equipos para uso personal o para probarlo.
- **Con licencia comercial:** venderlo, redistribuirlo u ofrecerlo como servicio.
- **Versiones anteriores:** hasta la 3.9.1 siguen siendo MIT.
- **Terceros:** los componentes de terceros conservan sus licencias ([docs/LICENCIAS.md](docs/LICENCIAS.md)).

Para licencias comerciales: [sotomontes.com](https://sotomontes.com).

## Un homenaje a inevio

Sotos también es un homenaje a inevio, aquel escritorio en la nube que demostró que un sistema operativo completo podía vivir en una pestaña del navegador. Todo el diseño, el código y el arte de Sotos son propios; Sotos no está afiliado a inevio ni a sus dueños.

<p align="center"><img src="docs/homenaje-inevio.png" alt="Homenaje a inevio" width="70%"></p>

---

<p align="center">Hecho por <a href="https://sotomontes.com">Sebastian Sotomontes</a> · © 2026 · Gracias a Basted y Lyanna</p>
