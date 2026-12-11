# Continuidad de Sotos

Manual para que otra persona pueda compilar, publicar, firmar y mantener Sotos sin depender de quien lo escribió. Para entender cómo está armado, lee primero [ARQUITECTURA.md](ARQUITECTURA.md).

© 2026 Sebastian Sotomontes

---

## 1. Lo que hay que guardar (y dónde)

| Qué | Dónde vive | Si se pierde |
|---|---|---|
| **Código** | GitHub `Softsoto/SotosWeb-src` (privado, remoto `origin`) | Se recupera de cualquier clon. |
| **Vitrina pública y versiones** | GitHub `Softsoto/SotosWeb` (remoto `publico`): README, capturas y releases firmadas | Se vuelve a publicar desde el código. |
| **Clave de firma** `sotos-firma.pem` | `..\SotosOS-firma\sotos-firma.pem`, junto a la carpeta del proyecto y **nunca dentro del repositorio** (o la ruta de `SOTOS_FIRMA_KEY`) | Los servidores instalados no aceptan versiones nuevas: ver la sección 6. |
| **Acceso a la organización Softsoto en GitHub** | La cuenta del mantenedor | Sin él no se pueden publicar releases. |
| **Dominio y página** | `sotomontes.com/sotos-web/` (repo `sotomontes-web`, GitHub Pages) | Se vuelve a publicar desde ese repo. |

**Qué guardar fuera del equipo (mínimo):**

1. `sotos-firma.pem`, en dos sitios sin conexión entre sí (por ejemplo una memoria USB guardada y un gestor de contraseñas con adjuntos). Nunca en un repositorio, un chat ni un correo.
2. El acceso de recuperación de la cuenta de GitHub (códigos de 2FA).

**En cada servidor con Sotos, lo que su administrador debe guardar:**

- `clave-copias.key`, de la carpeta de datos. Sin ella, las copias que salen del servidor no se pueden descifrar. Nunca entra en una copia.
- `clave-secretos.key`, o el valor de `SOTOS_SECRETS_KEY`. Descifra los secretos guardados en la base, como los tokens de WhatsApp Business.
- La carpeta de datos completa, que ya respaldan las copias diarias, mejor en otro disco.

## 2. Preparar un equipo de desarrollo

Requisitos: Node 22 o más nuevo, Git y, solo para los servicios opcionales, Docker.

```powershell
git clone https://github.com/Softsoto/SotosWeb-src.git SotosOS
cd SotosOS
npm --prefix web ci
# terminal 1: servidor en :8787
cd server; node --watch index.mjs
# terminal 2: escritorio con recarga en caliente en :5173
cd web; npm run dev
```

- La primera vez, el asistente de instalación pide el código que se escribe en `server/data/codigo-instalacion.txt`.
- **WhatsApp personal** se enciende en Administración → Servicios. La primera vez instala sus dependencias en la carpeta de datos.
- **Iconos:** si usas un icono de Material Symbols nuevo, vuelve a generar la fuente recortada con `node scripts/iconos.mjs`. Si no, el icono sale vacío.

## 3. Comprobar antes de guardar cambios

```powershell
npm test                                 # unitarias, Docker (política), actualizador, copias, servidor real y terminal
npm --prefix web run build               # el escritorio compila
node scripts/carga.mjs --niveles 10,100 --segundos 10   # opcional: rendimiento
```

Antes de cada commit, revisa que no entre nada secreto:

```powershell
git add -A
git diff --cached --name-only | Select-String 'node_modules|\.env$|server/data|dist-paquetes|\.pem$|\.key$|firma|creds\.json|media-cache|services/whatsapp/data'
```

Si la segunda línea muestra algo, quítalo con `git reset <archivo>` y revisa `.gitignore`.

## 4. Publicar una versión

1. Sube el número en `VERSION` y escribe la entrada en `CHANGELOG.md` (y `docs/CHANGELOG.en.md`).
2. Haz el commit y crea la etiqueta: `git tag v<versión>`. El empaquetador se niega a firmar si la etiqueta no apunta a `HEAD` o si hay cambios sin guardar.
3. Ejecuta `node scripts/empaquetar.mjs`, que:
   - compila el escritorio;
   - arma `sotos-<v>.zip` y `.tar.gz`, `Sotos-Setup-<v>.exe` y los instaladores de un archivo;
   - **arranca el paquete tal cual se va a publicar en una carpeta temporal**: si no arranca, se detiene;
   - escribe `SHA256SUMS.txt`, con el commit de la etiqueta, y lo firma con ed25519 en `SHA256SUMS.txt.sig`.
4. Sube la etiqueta al repo privado: `git push origin main --tags`.
5. Crea la release `v<versión>` en **`Softsoto/SotosWeb`** y adjunta todo lo que hay en `dist-paquetes/`, incluidos `SHA256SUMS.txt` y `.sig`. Por ejemplo con `gh release create v<versión> dist-paquetes/* -R Softsoto/SotosWeb`.
6. Actualiza la vitrina pública (README y capturas) solo si cambió algo visible.

Los servidores lo detectan solos una vez al día. El administrador pulsa «Actualizar», y Sotos:

1. hace una copia;
2. comprueba la firma con la clave pública que lleva dentro (`server/updates.mjs`);
3. reemplaza la aplicación, nunca los datos;
4. se reinicia.

En Docker o en un NAS, la versión nueva va a `SOTOS_DATA/app`, y el lanzador usa la más nueva entre esa y la de la imagen.

## 5. Mantenimiento de un servidor

| Situación | Qué hacer |
|---|---|
| El administrador olvidó su contraseña | `node scripts/restablecer-clave.mjs correo@ejemplo.com`, en el servidor |
| No queda ningún administrador | `node scripts/crear-admin.mjs correo@ejemplo.com "Nombre"` y luego lo anterior |
| Recuperar una copia que salió del servidor | `node scripts/restaurar-copia.mjs --carpeta <ruta> --clave-archivo clave-copias.key --destino ./datos-restaurados` (o `--endpoint … --bucket …` para S3) |
| Recuperar una copia local | Detén Sotos y borra `sotos.db-wal` y `sotos.db-shm` de la carpeta de datos. Luego copia encima el contenido de `copias/<fecha>/` y arranca. Guarda antes la carpeta de datos actual por si acaso |
| Errores que no se ven | `errores.log` en la carpeta de datos |
| WhatsApp personal no conecta | Administración → Servicios → WhatsApp personal → «Ver registro» |
| Una actualización falló | Sotos vuelve solo a la versión anterior. Para volver a mano: Administración → Servidor |

## 6. Si se pierde o se filtra la clave de firma

La clave pública está incrustada en `server/updates.mjs`, y cada servidor solo acepta versiones firmadas con la privada correspondiente.

- **Se perdió** (nadie más la tiene):
  - Genera una clave nueva:
    ```
    node -e "const c=require('crypto');const k=c.generateKeyPairSync('ed25519');console.log(k.privateKey.export({type:'pkcs8',format:'pem'}));console.log(k.publicKey.export({type:'spki',format:'pem'}))"
    ```
  - Guarda la privada en `..\SotosOS-firma\sotos-firma.pem` y pon la pública en `FIRMA_PUB` de `server/updates.mjs`.
  - Las instalaciones existentes **no** aceptarán esa versión por el botón. Hay que actualizarlas una vez a mano: con el paquete descargado y `instalar.ps1`/`instalar.sh` → «Actualizar», o en Docker reconstruyendo la imagen. Desde ahí siguen solas.
- **Se filtró** (alguien más la tiene):
  - Haz lo mismo y además avisa a los administradores de que no actualicen por el botón hasta haber instalado a mano la versión con la clave nueva.
  - Retira de GitHub cualquier release que no hayas publicado tú.

## 7. Dónde está cada cosa

| Necesito cambiar… | Archivo |
|---|---|
| Una app del escritorio | `web/src/os/<app>.jsx`; se registra en `data.jsx` (APPS) y `shell.jsx` (APP_LOADERS) |
| Temas, colores, épocas | `web/src/os/styles.css`, `data.jsx` (ERAS) |
| Sonidos | `web/src/os/sonidos.js` |
| Terminal | `web/src/os/terminal.jsx`, `sh-parse.js`; pruebas en `tests/sotos-sh.test.mjs` |
| Rutas de la API | `server/index.mjs`, que reparte a cada `server/<área>.mjs` |
| Tablas de la base | `server/db.mjs` (se crean y migran al arrancar) |
| Qué puede pedir Sotos a Docker | `server/docker-politica.mjs` |
| Permisos de las apps de terceros | `sdk/manifest.mjs` |
| Instaladores | `instalar.ps1`, `instalar.sh`, `Dockerfile`, `docker-compose*.yml` |

## 8. Reglas del proyecto

- **Créditos:** © 2026 Sebastian Sotomontes, en cada archivo nuevo, README y paquete.
- **Identidad visual:** sin neón, brillos, glassmorphism ni aspecto genérico «hecho por IA».
- **Secretos:** nunca en el repositorio, ni siquiera de prueba (ver la revisión de la sección 3).
- **Probar de punta a punta** cada flujo tocado, y anotar lo que no se pudo probar.
