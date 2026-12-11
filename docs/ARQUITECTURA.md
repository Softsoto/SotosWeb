# Arquitectura de Sotos

Cómo está armado Sotos por dentro. Va un paso más allá de la sección «Cómo funciona por dentro» del README. Los diagramas usan Mermaid, que GitHub dibuja solo.

© 2026 Sebastian Sotomontes

---

## 1. Componentes

```mermaid
flowchart TB
  subgraph NAV["Navegador de cada persona"]
    SHELL["Escritorio React (web/src/os)<br/>ventanas, dock, menús, temas"]
    VFS["vfs.js<br/>árbol en IndexedDB + cola sin conexión"]
    APPS["Apps propias<br/>(carga diferida por app)"]
    EXT["Apps de terceros<br/>iframe con sandbox"]
    SHELL --- VFS
    SHELL --- APPS
    SHELL <-. "postMessage (puente del SDK)" .-> EXT
  end

  subgraph SRV["Servidor Sotos: un proceso Node ≥ 22, sin dependencias de npm"]
    IDX["index.mjs<br/>enrutador HTTP + archivos estáticos"]
    AUTH["auth.mjs · totp.mjs<br/>sesiones, 2FA, límites de intentos"]
    FS["fs.mjs · tree-ops.js · cuota.mjs<br/>árbol por operaciones, contenido, versiones"]
    SH["shares.mjs · worlds.mjs · social.mjs<br/>compartir, mundos, contactos"]
    MAIL["mail.mjs · agenda.mjs · caldav.mjs<br/>correo IMAP/SMTP, calendario"]
    ADM["admin.mjs · setup.mjs · updates.mjs<br/>administración, asistente, actualizaciones"]
    BK["backup.mjs · offsite.mjs · maintenance.mjs<br/>copias, copias fuera, limpieza"]
    APX["apps.mjs<br/>apps del SDK y su almacenamiento"]
    WA["wa.mjs + wa-servicio.mjs<br/>WhatsApp personal"]
    NAS["nas.mjs<br/>carpetas del equipo"]
    DB[("SQLite<br/>sotos.db (WAL)")]
    BL[("blobs/<br/>un archivo por contenido")]
    IDX --> AUTH & FS & SH & MAIL & ADM & BK & APX & WA & NAS
    FS --- DB & BL
    AUTH --- DB
  end

  subgraph OPC["Servicios opcionales"]
    WAS["services/whatsapp<br/>proceso hijo en 127.0.0.1"]
    DOCK["Docker: Office, draw.io,<br/>Jellyfin, Immich"]
    HELP["docker-ayudante.mjs<br/>único con acceso a Docker"]
  end

  VFS <-->|"HTTPS: /api/fs/ops, /api/fs/blob"| FS
  FS -->|"SSE /api/fs/events"| VFS
  WA <-->|"HTTP local + secreto"| WAS
  ADM -->|"token + política"| HELP --> DOCK
```

**Reglas del diseño:**

- **Un solo proceso y una sola base.** Así no hacen falta colas ni almacenes compartidos. El límite de intentos vive en memoria y se guarda en SQLite cada 5 s. Varias instancias a la vez necesitarían otro diseño.
- **Sin dependencias de npm en el servidor.** Solo usa módulos de Node (`node:sqlite`, `node:crypto`, `node:http`). La excepción es `services/whatsapp`, que corre en un proceso aparte con su propio `node_modules`.
- **El escritorio es una SPA compilada con Vite.** Cada app se carga cuando se abre (`APP_LOADERS` en `shell.jsx`).

## 2. Almacenamiento

```mermaid
flowchart LR
  subgraph CLIENTE["Navegador"]
    OP["Cambio del usuario<br/>(crear, mover, renombrar…)"]
    Q["Cola de operaciones<br/>{t, id, …} con ids decididos aquí"]
    IDB[("IndexedDB<br/>árbol + contenido en caché")]
    OP --> Q --> IDB
  end
  subgraph SERVIDOR["Servidor"]
    AP["applyOps()<br/>mismo tree-ops.js que el cliente"]
    ST[("fs_state<br/>árbol JSON + versión + bytes usados")]
    RS["cuota.mjs<br/>reserva atómica antes de subir"]
    B[("blobs/&lt;usuario&gt;/&lt;id&gt;<br/>se escribe .part y se renombra")]
    V[("historial de versiones")]
    AP --> ST
    RS --> B
    B -. "contenido anterior" .-> V
  end
  Q -->|"POST /api/fs/ops"| AP
  IDB -->|"PUT /api/fs/blob/&lt;id&gt;"| RS
  ST -->|"SSE: versión nueva"| CLIENTE
```

- **El árbol es una lista de operaciones deterministas** (`web/src/os/tree-ops.js`). El navegador y el servidor ejecutan el mismo código, así que dos dispositivos llegan al mismo estado. Sin conexión, las operaciones esperan en cola y se envían al volver.
- **El contenido nunca se modifica en su sitio.** Se escribe un archivo nuevo y se renombra. Por eso las copias diarias pueden enlazar el contenido (hard link) sin ocupar espacio extra, y cada copia conserva el día exacto.
- **La cuota se aparta antes de recibir los datos.** Dos subidas en paralelo no pueden pasarse juntas del límite.
- **Carpeta de datos (`SOTOS_DATA`):**

| Ruta | Qué es | ¿Copia? |
|---|---|---|
| `sotos.db` (+ `-wal`, `-shm`) | usuarios, sesiones, árbol, compartidos, mundos, ajustes | sí (VACUUM INTO) |
| `blobs/` | contenido de los archivos | sí (hard link si es el mismo disco) |
| `secrets.json` | secretos internos (JWT de Office, WhatsApp…) | sí |
| `clave-secretos.key` | clave de los secretos cifrados en la base (si no se usa `SOTOS_SECRETS_KEY`) | **guárdala aparte** |
| `vault/` | bóvedas cifradas en el navegador | sí |
| `apps/` | apps del SDK instaladas por el administrador | sí |
| `app/` | versión de Sotos instalada por «Actualizar» (Docker/NAS) | no hace falta |
| `servicios/` | datos de servicios (WhatsApp, Immich…) | parcial |
| `media-cache/`, `nas-miniaturas/` | cachés que se regeneran | no |
| `copias/` | copias diarias (mejor en otro disco: `SOTOS_BACKUP_DIR`) | — |
| `sotos.env` | configuración que escribe el asistente | sí |

## 3. Permisos

```mermaid
flowchart TB
  REQ["Petición HTTP"] --> CSRF{"¿Trae x-sotos?<br/>(si modifica datos)"}
  CSRF -- no --> X1["403"]
  CSRF -- sí --> SES{"¿Cookie de sesión válida?<br/>(sotos_sid, solo su SHA-256 en la base)"}
  SES -- no --> X2["401"]
  SES -- sí --> ROL{"¿Ruta de administración?"}
  ROL -- "sí y role ≠ admin" --> X3["403"]
  ROL -- no / admin --> OWN{"¿El recurso es suyo?<br/>árbol propio · share_users · world_members"}
  OWN -- no --> X4["404 (no se revela que existe)"]
  OWN -- sí --> LOCK{"¿Carpeta con contraseña?<br/>(candados.mjs)"}
  LOCK -- "bloqueada" --> X5["423"]
  LOCK -- "abierta" --> OK["Se atiende"]
```

| Quién | Qué puede |
|---|---|
| Visitante | Instalar solo con el código de instalación que se escribe en la carpeta de datos. Abrir enlaces públicos, que pueden pedir contraseña, tener un límite de descargas o ser «solo subir». |
| Persona | Su propio árbol y su cuota, lo que otros le compartieron, los mundos en los que es miembro, su correo y su bóveda (cifrada en su navegador). |
| Administrador | Lo anterior, más usuarios, cuotas, registro, copias, apps del servidor, servicios y actualizaciones. Las bóvedas ajenas solo si `SOTOS_VAULT_ADMIN=1`. |
| App de terceros | Solo lo que declara su `sotos-app.json` y la persona aceptó (sección 4). |
| Servicio de WhatsApp | Escucha solo en 127.0.0.1 y exige el secreto `wa` en cada petición. Cada cuenta de Sotos tiene su propia sesión. |
| Ayudante de Docker | Solo los comandos que permite `docker-politica.mjs`: imágenes de una lista fija, sin `--privileged`, sin montar `docker.sock` y sin `exec` libres. |

## 4. Comunicación con apps (SDK)

```mermaid
sequenceDiagram
  participant App as App (iframe sandbox, origen opaco)
  participant SDK as sotos-sdk.js (dentro de la app)
  participant Shell as Escritorio (puente)
  participant API as Servidor /api/apps/<id>/…
  App->>SDK: sotos.files.open()
  SDK->>Shell: postMessage {id, método, args}
  Shell->>Shell: ¿el manifiesto pide «files.read»?
  Shell->>Shell: selector de archivos (la persona elige)
  Shell-->>SDK: postMessage {id, resultado}
  App->>SDK: sotos.storage.set(k, v)
  SDK->>Shell: postMessage
  Shell->>API: PUT /api/apps/<id>/storage/<k> (cookie de la persona)
  API->>API: ¿la app tiene «storage»?
  API-->>Shell: 200
  Shell-->>SDK: resultado
```

- Las apps se sirven desde `/ext-apps/<id>/` con CSP `sandbox` y origen opaco: no pueden leer la cookie ni llamar a la API directamente.
- **Permisos** (`sdk/manifest.mjs`):
  - `files.read`, `files.write`, `storage`, `notify`, `user`;
  - `microphone` y `camera` (el navegador los pregunta de nuevo);
  - `net`: solo a los dominios que declara `hosts`.
- El servidor vuelve a comprobar los permisos en cada ruta. No se fía del puente.
- `notify` y `net` tienen límite de uso por persona y app.

## 5. Actualizaciones y firma

```mermaid
flowchart LR
  DEV["Equipo del mantenedor"] -->|"git tag v&lt;versión&gt;"| PKG["scripts/empaquetar.mjs"]
  PKG -->|"prueba de arranque del paquete"| SUMS["SHA256SUMS.txt<br/>(+ commit de la etiqueta)"]
  KEY[("sotos-firma.pem<br/>FUERA del repositorio")] -->|"ed25519"| SIG["SHA256SUMS.txt.sig"]
  SUMS --> SIG
  SIG --> REL["Release en GitHub<br/>Softsoto/SotosWeb"]
  REL --> SRVU["updates.mjs en cada servidor"]
  SRVU -->|"clave pública incrustada"| CHK{"¿firma y huella<br/>coinciden?"}
  CHK -- no --> STOP["No instala nada"]
  CHK -- sí --> BAK["copia de seguridad"] --> INST["reemplaza la app<br/>(nunca los datos)"] --> RST["reinicia"]
```

Cómo publicar una versión y qué hacer si se pierde la clave está en [CONTINUIDAD.md](CONTINUIDAD.md).

## 6. Rendimiento medido

Con 300 personas a la vez, en un Ryzen 7 con todo en el mismo equipo, Sotos atiende unas 770 peticiones/s sin errores. Detalle y método en [carga/README.md](carga/README.md).
