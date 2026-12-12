# Sotos en una Raspberry Pi

Sotos funciona en una Raspberry Pi: el servidor es JavaScript (Node.js), sin piezas compiladas para un procesador en particular, y la base de datos (SQLite) viene dentro de Node. El mismo paquete sirve para un PC con Intel o AMD y para una Raspberry con ARM.

Con el [motor de almacenamiento](../storage/README.md), la Raspberry además puede ser tu NAS: discos por USB, carpetas compartidas para Windows y macOS, instantáneas y copias.

© 2026 Sebastian Sotomontes · Licencia MIT

> Estado: el código es compatible y el instalador reconoce la Raspberry, pero esta guía **todavía no se ha probado en una Raspberry real**. Si la usas, cuéntanos cómo te fue en GitHub (Issues).

## Qué modelo sirve

| Modelo | ¿Sirve? | Para qué alcanza |
|---|---|---|
| **Raspberry Pi 5** (4 u 8 GB) | Sí, el mejor | Sotos completo, NAS, Fotos (Immich) y Cine (Jellyfin). Con 8 GB, también Office en línea |
| **Raspberry Pi 4** (4 u 8 GB) | Sí | Sotos completo y NAS. Fotos y Cine van, pero más lentos |
| Raspberry Pi 4 (2 GB) | Justo | Sotos con sus apps propias; sin Office en línea, Fotos ni Cine |
| Raspberry Pi 3 | Muy justo | Sotos para una o dos personas, sin servicios extra |
| Raspberry Pi Zero / 1 | No | Node.js 22 no existe para su procesador (ARMv6) |

**Usa Raspberry Pi OS de 64 bits** (Raspberry Pi Imager → "Raspberry Pi OS (64-bit)"). La versión Lite, sin escritorio, deja más memoria para Sotos. El sistema de 32 bits puede funcionar, pero Node.js y varias imágenes de Docker ya casi no lo soportan.

## Dónde guardar los archivos

La tarjeta microSD es lenta y se gasta con muchas escrituras. Para Sotos:

- **Lo ideal:** arrancar la Raspberry desde un SSD por USB (la Pi 4 y la Pi 5 pueden) y guardar todo ahí.
- **También sirve:** el sistema en la microSD y los datos de Sotos en un disco USB. Al instalar, usa `--datos /ruta/del/disco/sotos`.
- **Discos de datos:** usa la fuente oficial, porque un disco de 2,5" sin corriente propia se desconecta a ratos. Con dos o más discos, conéctalos a un hub USB con alimentación propia.

El instalador avisa si los datos van a quedar en la microSD.

## Instalación

1. Graba Raspberry Pi OS de 64 bits con Raspberry Pi Imager. En los ajustes del Imager activa SSH y pon el nombre del equipo, el usuario y la red Wi-Fi.
2. Entra por SSH: `ssh tu-usuario@nombre-del-equipo.local`.
3. Actualiza el sistema: `sudo apt update && sudo apt full-upgrade -y`.
4. Descarga e instala Sotos:

   ```bash
   curl -fsSLO https://github.com/Softsoto/SotosWeb/releases/latest/download/instalar-sotos.sh
   bash instalar-sotos.sh --servicio
   ```

   El instalador:
   - reconoce el modelo y comprueba la memoria y si es de 64 bits;
   - instala Node.js si falta;
   - descarga la última versión y comprueba su huella;
   - deja Sotos como servicio, para que arranque solo.

   Con los datos en un disco USB:

   ```bash
   bash instalar-sotos.sh --servicio --datos /mnt/disco/sotos
   ```

5. Abre en tu PC `http://IP-de-la-raspberry:8787` y termina la configuración en el navegador. El código de instalación aparece en el registro de Sotos (`journalctl -u sotos | grep Código`).

### Con Docker

Si ya usas Docker en la Raspberry, el `Dockerfile` y `docker-compose.nas.yml` del paquete sirven tal cual: parten de `node:24-alpine`, que existe para ARM de 64 bits.

## Convertirla en NAS

Con los discos USB conectados:

```bash
cd ~/sotos
sudo storage/instalar.sh
```

El instalador del motor:

- detecta que Sotos corre con tu usuario y dónde están sus datos;
- reconoce la Raspberry y te recuerda lo de la corriente de los discos.

Después, en Sotos: **Almacenamiento** → formatea los discos, crea un RAID o un pool y comparte carpetas. Sigue la guía del [motor de almacenamiento](../storage/README.md#4-primeros-pasos-de-discos-nuevos-a-una-carpeta-compartida).

El motor **nunca toca la microSD** (`/dev/mmcblk0`) ni la partición de arranque (`/boot/firmware`): las reconoce como disco del sistema.

Cosas de la Raspberry que conviene saber:

- **RAID por USB:** funciona, pero si un disco pierde corriente un segundo, el RAID se degrada y tiene que reconstruirse. Para dos discos, un **pool Btrfs raid1** se recupera mejor. Y sobre todo: programa copias.
- **SMART por USB:** muchas carcasas no dejan leer la salud del disco. Si "Discos" no muestra la salud, no es un error de Sotos.
- **El escritorio de Raspberry Pi OS monta los discos USB solo** en `/media/...`. Desmóntalos (`sudo umount /dev/sda1`) antes de formatearlos desde Sotos, o usa la versión Lite.
- **Temperatura:** la Pi 5 necesita su ventilador (Active Cooler). El vigía avisa si los discos pasan de 52 °C.

## Servicios extra (Docker)

Se instalan desde **Administración → Servicios** y necesitan Docker (`curl -fsSL https://get.docker.com | sh`).

| Servicio | En Raspberry de 64 bits | Memoria |
|---|---|---|
| Fotos (Immich) | Sí | 4 GB o más |
| Cine (Jellyfin) | Sí | 2 GB o más; puede convertir video con la GPU de la Pi 4, pero lento |
| Office en línea (ONLYOFFICE) | Sí, pero pesado | 8 GB recomendados |
| Office en línea (Euro-Office) | Sin comprobar | — |
| Diagramas (draw.io) | Sí | 1 GB |

Sin Office en línea, Sotos igual abre y guarda Word, Excel y PowerPoint con sus editores propios, que corren en el navegador.

## Problemas frecuentes

- **"Node.js 22 no existe para este procesador":** es una Raspberry Pi Zero o 1. Usa una Pi 3, 4 o 5.
- **Se cuelga o va lento al subir muchos archivos:** casi siempre es la microSD. Mueve los datos a un disco USB.
- **Un disco desaparece de vez en cuando:** falta corriente. Usa la fuente oficial (27 W en la Pi 5) o un hub con alimentación propia.
- **No llego a Sotos desde otro equipo:** usa la IP de la Raspberry (`hostname -I`), no `localhost`, y revisa que estén en la misma red.
