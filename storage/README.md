# Sotos Storage Engine (motor de almacenamiento)

La parte de Sotos que administra discos. Convierte un mini PC con Debian (un Intel N100 basta) o una **Raspberry Pi 4/5** en un NAS para la casa o la oficina, administrado desde la app **Almacenamiento** de Sotos:

- salud de los discos (SMART, temperatura, desgaste de NVMe);
- volúmenes, RAID 1/5/6/10 y pools Btrfs;
- carpetas compartidas por la red (SMB, para Windows, macOS y Linux) y por SFTP;
- usuarios y grupos del NAS, permisos por carpeta (ACL) y cuotas;
- instantáneas programadas que se pueden restaurar archivo por archivo;
- copias a otro disco o a otro NAS por SSH;
- alertas a los administradores y un registro de cada cambio que no se puede editar sin que se note.

© 2026 Sebastian Sotomontes · Licencia MIT

---

## Índice

1. [Cómo está armado](#1-cómo-está-armado)
2. [Requisitos](#2-requisitos)
3. [Instalación](#3-instalación)
4. [Primeros pasos: de discos nuevos a una carpeta compartida](#4-primeros-pasos-de-discos-nuevos-a-una-carpeta-compartida)
5. [Qué hace cada parte](#5-qué-hace-cada-parte)
6. [Seguridad](#6-seguridad)
7. [Alertas](#7-alertas)
8. [Instantáneas y copias](#8-instantáneas-y-copias)
9. [Registro de operaciones](#9-registro-de-operaciones)
10. [Configuración](#10-configuración)
11. [Archivos que crea en el sistema](#11-archivos-que-crea-en-el-sistema)
12. [API: lista completa de operaciones](#12-api-lista-completa-de-operaciones)
13. [Desarrollo y pruebas](#13-desarrollo-y-pruebas)
14. [Problemas frecuentes](#14-problemas-frecuentes)
15. [Desinstalar](#15-desinstalar)

---

## 1. Cómo está armado

El motor es un **servicio aparte**. Sotos, que es lo que ves en el navegador, corre con un usuario sin privilegios y **nunca toca un disco**: le pide operaciones al motor por un socket local, y el motor solo hace las que están en su lista.

```
navegador ──HTTPS──▶ Sotos (usuario sin privilegios) ──/run/sotos-storage/motor.sock──▶ motor (root, endurecido)
                     POST /api/almacen/op (solo admin)                                     │
                                                                                           ├─ lsblk, smartctl, mdadm, btrfs, mkfs…
                                                                                           ├─ /etc/samba/sotos.conf (se regenera)
                                                                                           └─ /var/log/sotos-storage (registro encadenado)
```

¿Por qué dos procesos? Formatear, montar, crear RAID o usuarios exige ser root. Si Sotos fuera root, una falla en cualquier app del escritorio podría acabar en el disco. Así, aunque alguien tomara el control de Sotos, lo más que podría hacer es pedir operaciones de la lista, y las que borran datos piden una confirmación aparte.

El motor son seis archivos sin dependencias:

| Archivo | Qué hace |
|---|---|
| `motor.mjs` | El servicio: escucha en el socket, confirma lo destructivo, hace una operación a la vez, vigila los discos y lanza lo programado |
| `politica.mjs` | La lista cerrada de operaciones (`OPS`). Lo que no está aquí no existe |
| `dispositivos.mjs` | Valida discos, nombres y rutas: protege el disco del sistema, lo montado y lo que está en un RAID |
| `ejecutor.mjs` | Ejecuta programas de una lista blanca, sin consola y con un entorno mínimo; en modo de prueba lee respuestas de `muestras/` |
| `lectores.mjs` | Interpreta lo que responden `lsblk`, `smartctl`, `mdadm`, `btrfs`, `smbstatus` y `getfacl` |
| `auditoria.mjs` | El registro de operaciones con cadena de hashes SHA-256 |

## 2. Requisitos

| | Mínimo | Recomendado |
|---|---|---|
| Sistema | Debian 12, Ubuntu 24.04, Raspberry Pi OS | **Debian 13** o **Raspberry Pi OS de 64 bits** |
| Equipo | Raspberry Pi 4 (4 GB) o mini PC | Mini PC con puertos SATA o una Raspberry Pi 5 |
| Node.js | 22 | 24 |
| Disco del sistema | Cualquiera; el motor nunca lo modifica | Un SSD aparte de los discos de datos |
| Sotos | Instalado y funcionando | Instalado como servicio |

Funciona con las dos formas de instalar Sotos: en **modo servidor** (`./instalar.sh servidor`, usuario `sotos` en `/opt/sotos-os`) y con el **instalador de un archivo** (`instalar-sotos.sh`, con tu propio usuario). El instalador del motor detecta cuál es.

**Raspberry Pi:** mira también [docs/RASPBERRY.md](../docs/RASPBERRY.md). En resumen: usa el sistema de 64 bits, alimenta bien los discos USB y guarda los datos en un disco, no en la tarjeta microSD. El motor reconoce la microSD (`/dev/mmcblk0`) y su partición de arranque (`/boot/firmware`) como disco del sistema y no las toca.

## 3. Instalación

Primero instala Sotos y comprueba que abre en el navegador. Luego, desde la carpeta de Sotos:

```bash
sudo storage/instalar.sh
```

El instalador hace esto, en orden:

1. **Comprueba** Node.js 22+, quién corre Sotos y dónde están sus datos. En una Raspberry dice el modelo y avisa si el sistema es de 32 bits.
2. **Instala los paquetes**: smartmontools, mdadm, btrfs-progs, xfsprogs, parted, gdisk, samba, acl, quota, rsync y openssh-server.
3. **Copia el motor** a `/opt/sotos-storage`, con root como dueño, para que Sotos no pueda modificarlo.
4. **Prepara Samba**: crea los grupos `sotos-nas` y `sotos-sftp` y la carpeta `/srv/sotos/volumenes`. Agrega `include = /etc/samba/sotos.conf` a `smb.conf` (antes guarda una copia en `smb.conf.antes-de-sotos`) y deja Samba en SMB2 o superior, sin invitados.
5. **Configura el SFTP enjaulado**: los usuarios del grupo `sotos-sftp` solo ven `/srv/sotos/volumenes`, sin consola ni túneles.
6. **Crea la clave SSH** que se usa para copiar a otro NAS (`/etc/sotos-storage/id_ed25519`).
7. **Instala el servicio** `sotos-storage` y lo arranca. Después reinicia Sotos para que lo vea.

Opciones:

```bash
sudo storage/instalar.sh --usuario pi                # quién corre Sotos (si no es «sotos» ni quien usó sudo)
sudo storage/instalar.sh --datos /mnt/ssd/sotos      # carpeta de datos de Sotos, si no se detecta sola
```

Para actualizar el motor, vuelve a correr el mismo comando. No toca discos, usuarios ni carpetas compartidas.

Después abre Sotos como administrador → **Almacenamiento**.

## 4. Primeros pasos: de discos nuevos a una carpeta compartida

Un ejemplo completo con dos discos nuevos en espejo (RAID 1). Todo se hace desde la app; entre paréntesis va la operación que se usa por debajo.

1. **Discos**: revisa que los dos discos aparecen y que su salud dice "bien" (`inventario`, `smart`).
2. **RAID y pools → Crear RAID**: nivel 1, nombre `espejo`, los dos discos. Hay que escribir `espejo` para confirmar (`raid.crear`). El RAID empieza a sincronizarse, y mientras tanto ya se puede usar.
3. **Discos → Formatear** el RAID nuevo (`/dev/md0`) como ext4 o Btrfs. Hay que escribir `/dev/md0` (`disco.formatear`). Elige **Btrfs** si quieres instantáneas.
4. **Montar** `/dev/md0` como volumen `datos` (`volumen.montar`). Queda en `/srv/sotos/volumenes/datos` y vuelve a montarse solo al reiniciar.
5. **Usuarios → Nuevo**: `ana` y su clave (`usuario.crear`, `usuario.clave`).
6. **Compartidos → Nueva**: carpeta `familia` en el volumen `datos`, con `ana` en "puede escribir" (`smb.guardar`).
7. En Windows, abre `\\IP-del-NAS\familia`; en macOS, `smb://IP-del-NAS/familia`. Entra como `ana`.
8. **Instantáneas** (solo Btrfs): programa una diaria y conserva 30 (`instantanea.programar`).
9. **Copias**: agrega un destino, que puede ser otro disco u otro NAS, y programa una copia semanal (`copia.destino`, `copia.programar`).

Con Btrfs también puedes saltarte el RAID: **Crear pool** con perfil `raid1` y los dos discos (`pool.crear`), y luego montar cualquiera de ellos.

## 5. Qué hace cada parte

| Área | Operaciones |
|---|---|
| **Discos** | Inventario con el disco del sistema marcado. SMART: sectores reasignados y pendientes, temperatura, horas de uso y desgaste de NVMe. Partición GPT única, formato ext4 o Btrfs, borrar firmas |
| **Volúmenes** | Montar en `/srv/sotos/volumenes/<nombre>` con una unidad de systemd. Usa `nofail`, así que el equipo arranca aunque falte un disco. Btrfs se monta con compresión zstd. También desmontar |
| **RAID** | mdadm, niveles 1, 5, 6 y 10: crear (con bitmap interno y registro en `mdadm.conf`), añadir un disco para reconstruir, quitar uno, verificar |
| **Pools** | Btrfs con perfil single, raid1, raid1c3 o raid10: crear, crecer y repartir los datos (balance), verificar (scrub), contadores de errores |
| **Compartidos** | SMB con lectura y escritura por usuario o `@grupo`, papelera por usuario (`.papelera/<usuario>`) y cifrado cuando el cliente lo admite. SFTP enjaulado por usuario |
| **Usuarios** | Cuentas del NAS sin consola ni carpeta personal, grupos propios. La clave se manda por la entrada estándar, nunca en los argumentos |
| **Permisos** | ACL POSIX por usuario o grupo, que heredan las carpetas nuevas y se pueden aplicar recursivamente |
| **Cuotas** | En ext4, por usuario o grupo. En Btrfs, por carpeta (subvolumen) |
| **Instantáneas** | Btrfs de solo lectura en `.instantaneas/<fecha>`, programadas por hora, día o semana con un número fijo para conservar. La restauración **nunca sobrescribe**: guarda la copia como «archivo (restaurado AAAA-MM-DD)» |
| **Copias** | rsync a otro volumen o a otro NAS por SSH, con la clave del servidor fijada. Cada copia es una carpeta con fecha; lo que no cambió se enlaza con la copia anterior (`--link-dest`), así que diez copias no ocupan diez veces el espacio |
| **Alertas** | Disco que falla o se desgasta, temperatura alta, RAID degradado o reconstruyéndose, pool al que le falta un disco, volumen lleno, copia fallida. Ver [7. Alertas](#7-alertas) |
| **Registro** | Cada cambio queda en un JSONL con cadena SHA-256. Las claves aparecen como `***` |

Las copias **fuera** del equipo de los datos propios de Sotos (cuentas, configuración, bóveda) hacia S3 o Backblaze ya están en **Administración → Copias**. El motor se ocupa de los discos del NAS.

## 6. Seguridad

- **No acepta órdenes libres.** Solo existen las operaciones de `politica.mjs`, y cada una valida sus datos:
  - dispositivos con forma de nombre del kernel (`/dev/sdX`, `/dev/nvmeXnY`, `/dev/mmcblkX`, `/dev/mdN`) que además estén conectados;
  - nombres que cumplan `^[a-z][a-z0-9_]{0,31}$`;
  - rutas dentro de los volúmenes, comprobadas con `realpath` para que un enlace simbólico no se escape.

  Los programas se ejecutan sin consola y con argumentos fijos. Un nombre como `/dev/sdc;rm -rf /` se rechaza antes de llegar a ejecutarse.
- **El disco del sistema no se toca nunca.** Es el que tiene `/`, `/boot`, `/boot/efi`, `/boot/firmware`, `/usr`, `/var`, `/home` o swap, o un RAID o pool que lo incluya. Cualquier operación que lo modifique responde **403**.
- **Tampoco lo que está en uso.** Un disco montado, o que es parte de un RAID activo o de un pool montado, responde **409** hasta que lo liberes.
- **Lo que borra datos pide dos pasos.**
  1. La primera llamada no hace nada: responde **428** con un resumen de lo que va a pasar y el texto que hay que escribir, casi siempre el disco o el nombre.
  2. La segunda llamada tiene que traer ese token y ese texto exacto. El token es de un solo uso, vence a los 2 minutos y solo vale para esa operación, con esos mismos datos y para la misma persona.
- **Los datos de Sotos están protegidos.** El volumen donde vive la carpeta de datos de Sotos no se puede desmontar desde la app (variable `SOTOS_STORAGE_PROTECT`).
- **Solo escucha en un socket local**, con permisos `0660` y el grupo de quien corre Sotos. No abre puertos de red. El modo TCP (`SOTOS_STORAGE_PORT` + `SOTOS_STORAGE_TOKEN`) es solo para desarrollo y escucha únicamente en 127.0.0.1.
- **Solo los administradores.** En Sotos, `POST /api/almacen/op` exige una cuenta de administrador y tiene límite de intentos.
- **systemd lo encierra:**
  - no ve `/home`;
  - no puede cargar módulos del kernel ni cambiar la hora;
  - solo usa llamadas del sistema nativas;
  - tiene una lista corta de capacidades;
  - solo puede salir a la red por SSH, para replicar.
- **Hace un cambio a la vez.** Las operaciones que modifican algo pasan por una cola; las consultas no esperan.
- **Samba queda endurecido:** SMB2 o superior, sin invitados, con firma y cifrado si el cliente puede. El archivo `/etc/samba/sotos.conf` se genera entero desde el estado del motor y se valida con `testparm` antes de aplicarlo. Si Samba lo rechaza, queda el anterior.

## 7. Alertas

El vigía revisa todo cada `SOTOS_STORAGE_WATCH_MIN` minutos (10 por defecto) y la primera vez a los 5 segundos de arrancar. Sotos convierte cada alerta nueva en una notificación para los administradores, con la campana del escritorio y Web Push si está activado.

| Alerta | Nivel | Cuándo |
|---|---|---|
| El disco está fallando | crítico | SMART dice que falla |
| El disco muestra desgaste | aviso | Hay sectores reasignados o pendientes, o el NVMe está gastado |
| Disco muy caliente | crítico | 60 °C o más |
| Disco caliente | aviso | 52 °C o más (lo ideal es menos de 45 °C) |
| RAID degradado | crítico | Le falta un disco: si falla otro, se pierden los datos |
| RAID reconstruyéndose | aviso | Muestra el porcentaje y los minutos que faltan |
| Al pool le falta un disco | crítico | Btrfs no encuentra un dispositivo |
| Volumen lleno | crítico | 95 % o más |
| Volumen casi lleno | aviso | 85 % o más |
| Falló una copia | aviso | La copia falló en las últimas 24 horas |

Cuando el problema se arregla, la alerta desaparece sola. Si la descartas a mano, deja de avisar hasta que cambie algo.

## 8. Instantáneas y copias

- **Instantáneas** (solo en volúmenes Btrfs):
  - se guardan en `<volumen>/.instantaneas/AAAA-MM-DDTHH-MM-SS`, de solo lectura;
  - son casi instantáneas y al principio no ocupan espacio, porque solo crecen con lo que cambia después;
  - para restaurar, eliges la instantánea y el archivo o la carpeta, y se copia **al lado** del original. Nunca se sobrescribe nada;
  - la programación conserva las N más recientes y borra las viejas.
- **Copias** (`rsync -aHAX --numeric-ids`):
  - conservan permisos, ACL, enlaces y atributos, y no copian `.instantaneas/` ni `.papelera/`;
  - **a otro volumen**: la copia queda en `<volumen>/<carpeta>/<fecha>/`;
  - **a otro NAS**: van por SSH con la clave `/etc/sotos-storage/id_ed25519`. Al agregar el destino hay que pegar la clave pública **del servidor de destino**, así que la copia nunca va a un equipo que se haga pasar por él. En el destino, agrega la clave pública que muestra **Almacenamiento → Copias** al `authorized_keys` del usuario de copia;
  - cada copia nueva enlaza los archivos que no cambiaron con la anterior;
  - la programación conserva las N más recientes (14 por defecto).

Recuerda: **un RAID no es una copia de seguridad.** Si borras un archivo, el RAID lo borra en todos los discos. Sigue la regla 3-2-1: tres copias, en dos tipos de medio, una fuera de casa.

## 9. Registro de operaciones

Cada cambio, hecho a mano o por un programa, se anota en `/var/log/sotos-storage/auditoria.jsonl` con:

- la fecha, quién lo hizo, la operación y sus datos (las claves se guardan como `***`);
- si salió bien o mal, y el motivo;
- el hash de la línea anterior.

Si alguien edita o borra una línea, la cadena se rompe, y **Almacenamiento → Registro** lo muestra en rojo. Las consultas, que no cambian nada, no se anotan.

## 10. Configuración

El instalador escribe `/etc/sotos-storage.env`:

| Variable | Por defecto | Para qué |
|---|---|---|
| `SOTOS_STORAGE_GID` | grupo de quien corre Sotos | Grupo dueño del socket |
| `SOTOS_STORAGE_VOLUMES` | `/srv/sotos/volumenes` | Donde se montan los volúmenes |
| `SOTOS_STORAGE_PROTECT` | carpeta de datos de Sotos | Rutas cuyo volumen nunca se desmonta (separadas por `:`) |
| `SOTOS_STORAGE_WATCH_MIN` | `10` | Minutos entre revisiones del vigía |
| `SOTOS_STORAGE_SOCKET` | `/run/sotos-storage/motor.sock` | Socket (también lo lee Sotos) |
| `SOTOS_STORAGE_LOG` | `/var/log/sotos-storage` | Carpeta del registro |
| `SOTOS_STORAGE_STATE` | `/var/lib/sotos-storage` | Estado: carpetas compartidas, programas, destinos, alertas |

Solo para desarrollo y pruebas:

| Variable | Para qué |
|---|---|
| `SOTOS_STORAGE_PORT` + `SOTOS_STORAGE_TOKEN` | Escucha por TCP en 127.0.0.1 con un token de 24 caracteres o más, en lugar del socket |
| `SOTOS_STORAGE_MOCK` | Carpeta de muestras: no ejecuta nada real |
| `SOTOS_STORAGE_ETC`, `_PROC`, `_SYS` | Cambian `/etc`, `/proc` y `/sys` por carpetas de prueba |

En Sotos, `SOTOS_STORAGE_URL` + `SOTOS_STORAGE_TOKEN` apuntan a un motor por TCP (solo localhost).

## 11. Archivos que crea en el sistema

| Ruta | Qué es |
|---|---|
| `/opt/sotos-storage/` | El motor (root, solo lectura para los demás) |
| `/etc/systemd/system/sotos-storage.service` | El servicio |
| `/etc/sotos-storage.env` | Su configuración |
| `/etc/sotos-storage/id_ed25519`, `known_hosts` | Clave para copiar a otro NAS y claves de los destinos |
| `/etc/systemd/system/srv-sotos-volumenes-*.mount` | Una unidad por volumen montado |
| `/etc/samba/sotos.conf` | Carpetas compartidas, generadas por el motor; no lo edites a mano |
| `/etc/samba/smb.conf.antes-de-sotos` | Copia de tu `smb.conf` antes de instalar |
| `/etc/ssh/sshd_config.d/sotos-sftp.conf` | El SFTP enjaulado |
| `/etc/mdadm/mdadm.conf` | Se le agregan los RAID creados, para que se reconozcan al reiniciar |
| `/srv/sotos/volumenes/` | Punto de montaje de los volúmenes |
| `/var/lib/sotos-storage/estado.json` | Estado del motor |
| `/var/log/sotos-storage/auditoria.jsonl` | El registro encadenado |

## 12. API: lista completa de operaciones

Por el socket: `POST /op`, con la cabecera `x-sotos-quien` (quién lo pide, para el registro). Desde Sotos: `POST /api/almacen/op` (solo administradores). Desde una app del SDK: `sotos.nas.status()`, `volumes()` y `alerts()`, solo lectura y con el permiso `nas.read`.

```json
{ "op": "volumenes" }
{ "op": "instantanea.crear", "args": { "volumen": "fotos" } }
{ "op": "disco.formatear", "args": { "dev": "/dev/sdc1", "fs": "btrfs" } }
→ 428 { "ok": false, "confirmar": { "token": "…", "resumen": "Formatear /dev/sdc1 como Btrfs…", "escribir": "/dev/sdc1" } }
{ "op": "disco.formatear", "args": { "dev": "/dev/sdc1", "fs": "btrfs" }, "confirmacion": "…", "texto": "/dev/sdc1" }
→ 200 { "ok": true, "data": { "dev": "/dev/sdc1", "fs": "btrfs", "label": "sotos" } }
```

La respuesta siempre es `{ ok: true, data }` o `{ ok: false, error }`. Códigos: 400 datos no válidos, 403 prohibido (disco del sistema, ruta fuera de los volúmenes), 404 no existe, 409 en uso o la confirmación no corresponde, 428 hace falta confirmar.

**Consultas** (no cambian nada y no se anotan):

| Operación | Datos | Devuelve |
|---|---|---|
| `estado` | — | Raíz de volúmenes, herramientas instaladas, clave SSH pública, alertas activas |
| `inventario` | — | Discos y particiones, con el disco del sistema y el RAID de cada uno |
| `smart` | `dev` | Salud, temperatura, horas, problemas |
| `volumenes` | — | Volúmenes montados con tamaño, uso y sistema de archivos |
| `raid` | — | Arreglos mdadm con su estado y avance |
| `pools` | — | Pools Btrfs, sus discos y errores |
| `compartidos` | — | Carpetas compartidas |
| `sesiones` | — | Quién está conectado por SMB |
| `usuarios` | — | Usuarios y grupos del NAS |
| `acl` | `ruta` | Permisos de una carpeta |
| `cuotas` | `volumen` | Cuotas del volumen |
| `instantaneas` | `volumen` | Instantáneas, de la más nueva a la más vieja |
| `copias` | — | Destinos, programas, historial y copias en curso |
| `alertas` | — | Alertas activas |
| `auditoria` | `n` | Las últimas `n` entradas del registro y si la cadena está intacta |

**Cambios** (las marcadas con ⚠ piden confirmación en dos pasos; entre paréntesis, lo que hay que escribir):

| Operación | Datos |
|---|---|
| `volumen.montar` | `dev`, `nombre` |
| `volumen.desmontar` ⚠ (`nombre`) | `nombre` |
| `disco.particionar` ⚠ (`dev`) | `dev` |
| `disco.formatear` ⚠ (`dev`) | `dev`, `fs` (`ext4` o `btrfs`), `etiqueta` |
| `disco.limpiar` ⚠ (`dev`) | `dev` |
| `pool.crear` ⚠ (`nombre`) | `nombre`, `perfil` (`single`, `raid1`, `raid1c3`, `raid10`), `devs` |
| `pool.agregar` ⚠ (`dev`) | `volumen`, `dev` |
| `pool.verificar` | `volumen` (inicia un scrub) |
| `pool.verificacion` | `volumen` (estado del scrub) |
| `raid.crear` ⚠ (`nombre`) | `nombre`, `nivel` (1, 5, 6, 10), `devs` |
| `raid.agregar` ⚠ (`dev`) | `raid`, `dev` |
| `raid.quitar` ⚠ (`dev`) | `raid`, `dev` |
| `raid.verificar` | `raid` |
| `usuario.crear` | `usuario`, `nombre` |
| `usuario.clave` | `usuario`, `clave` (de 10 a 128 caracteres) |
| `usuario.borrar` ⚠ (`usuario`) | `usuario` (sus archivos se quedan) |
| `grupo.crear` | `grupo` |
| `grupo.miembro` | `grupo`, `usuario`, `accion` (`agregar` o `quitar`) |
| `sftp.permitir` | `usuario`, `activo` |
| `smb.guardar` | `nombre`, `volumen`, `carpeta`, `comentario`, `lectura`, `escritura` (usuarios o `@grupo`), `papelera` |
| `smb.borrar` ⚠ (`nombre`) | `nombre` (los archivos se quedan) |
| `acl.poner` | `ruta`, `entradas` (`[{ tipo: "u" o "g", nombre, permisos: "rwx" }]`), `heredar`, `recursivo` |
| `cuota.poner` | `volumen`, `tipo` (`usuario`, `grupo` o `carpeta`), `nombre`, `bytes` (0 = sin límite) |
| `carpeta.crear` | `volumen`, `nombre` (en Btrfs crea un subvolumen) |
| `instantanea.crear` | `volumen` |
| `instantanea.borrar` ⚠ (`instantanea`) | `volumen`, `instantanea` |
| `instantanea.restaurar` | `volumen`, `instantanea`, `ruta` |
| `instantanea.programar` | `volumen`, `cada` (`hora`, `dia`, `semana`, `nunca`), `conservar` |
| `copia.destino` | `nombre`, `tipo` (`volumen` o `remoto`) y luego `volumen` + `carpeta`, o `host` + `usuario` + `ruta` + `clavePublicaHost` |
| `copia.ejecutar` | `origen`, `carpeta`, `destino` |
| `copia.programar` | `origen`, `carpeta`, `destino`, `cada`, `conservar` |
| `alerta.descartar` | `clave` |

## 13. Desarrollo y pruebas

El motor se puede probar en cualquier sistema, también en Windows, **sin tocar ningún disco**:

```bash
npm test     # incluye tests/almacen.test.mjs (14 pruebas)

# el motor con muestras, por TCP
SOTOS_STORAGE_MOCK=storage/muestras SOTOS_STORAGE_PORT=8794 SOTOS_STORAGE_TOKEN=una-clave-de-prueba-larga-123 node storage/motor.mjs
# Sotos apuntando a ese motor
SOTOS_STORAGE_URL=http://127.0.0.1:8794 SOTOS_STORAGE_TOKEN=una-clave-de-prueba-larga-123 node server/index.mjs
```

En modo de prueba, el ejecutor lee lo que respondería cada programa desde `storage/muestras/<programa>__<argumentos>.txt` y anota lo que habría ejecutado. Las muestras imitan un NAS con:

- un NVMe del sistema;
- dos discos de 4 TB, uno con desgaste y caliente;
- un pool Btrfs de dos SSD;
- un disco USB.

Las pruebas comprueban, entre otras cosas, que:

- el disco del sistema nunca se toca, tampoco la microSD de una Raspberry;
- la confirmación es de un solo uso y no sirve para otros datos;
- la clave de un usuario no aparece en los argumentos ni en el registro;
- una restauración nunca sobrescribe;
- el registro detecta si lo editan.

## 14. Problemas frecuentes

**Almacenamiento dice "El motor no está instalado".**
- Revisa `systemctl status sotos-storage` y que exista `/run/sotos-storage/motor.sock`.
- Si Sotos corre con otro usuario, vuelve a instalar con `--usuario`.

**No aparece un disco USB.**
- Revisa `lsblk`.
- En una Raspberry, casi siempre es falta de corriente: usa la fuente oficial o un hub con alimentación propia.

**SMART no muestra datos de un disco USB.** Muchas carcasas USB no dejan pasar SMART. Prueba con otra carcasa, o comprueba si `smartctl -d sat -a /dev/sdX` responde.

**"Es el disco del sistema: nunca se modifica".** Es a propósito. Si ese disco no es el del sistema, revisa con `lsblk` si alguna de sus particiones está montada en `/`, `/boot`, `/boot/firmware` o como swap.

**"Está montado; desmóntalo primero".** Lo montó el sistema (por ejemplo, el escritorio de la Raspberry monta los USB en `/media`). Desmóntalo con `sudo umount /dev/sdX1` y vuelve a intentar.

**Windows no ve la carpeta compartida.**
- Abre `\\IP\carpeta` a mano (Windows ya no lista equipos SMB1).
- Comprueba que el usuario tiene clave en el NAS.
- Revisa el firewall del equipo (puerto 445).

**El RAID tarda horas en sincronizar.** Es normal: un RAID 1 de 4 TB puede tardar de 6 a 10 horas. Se puede usar mientras tanto, pero no apagues el equipo.

## 15. Desinstalar

```bash
sudo storage/instalar.sh --quitar
```

Detiene y quita el servicio. **No toca** discos, volúmenes montados, usuarios del NAS, carpetas compartidas ni el registro. Para dejar de compartir, borra las carpetas desde la app antes de desinstalar, o quita la línea `include = /etc/samba/sotos.conf` de `smb.conf`.
