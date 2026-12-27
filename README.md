<p align="center"><img src="docs/banner.png" alt="Sotos Web" width="100%"></p>

<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

<p align="center">A complete computer inside your browser: cloud files, Word, Excel and PowerPoint, real email, calendar, tasks, a terminal and a visual identity of its own. Install it on your own machine. It is also a tribute to inevio.</p>

<p align="center"><a href="https://sotomontes.com/sotos-web/demo/"><b>Try the demo</b></a> · <a href="https://github.com/Softsoto/SotosWeb/releases/latest">Download</a> · <a href="#tour">Tour</a> · <a href="#installation">Installation</a> · <a href="#for-developers">For developers</a> · <a href="docs/README.en.md">Technical guide</a> · <a href="docs/CHANGELOG.en.md">Changelog</a></p>

| At a glance | |
|---|---|
| **Author** | Sebastian Sotomontes |
| **Type** | Web desktop · self-hosted cloud |
| **Platform** | Any modern browser (Chrome, Edge, Firefox, Safari), on a computer, tablet or phone |
| **Server** | This computer (Windows, Linux, macOS), a Linux server, Raspberry Pi 4/5, a NAS or Docker |
| **Version** | 3.12.0 |
| **Interface** | Spanish and English |
| **Stack** | React 18 · Vite · Node.js · SQLite · IndexedDB · Docker · Caddy · ONLYOFFICE / Euro-Office |
| **License** | [MIT](LICENSE), including the SDK and the storage engine |

---

## What it is

Sotos is a desktop that lives in a browser tab. It has windows, a dock, desktop icons, context menus, global search and more than fifteen applications. The files are real: they are stored on your server under your account and follow you to any device, or stay in the browser itself if you use it as a guest.

Documents are opened and saved in their usual formats (`.docx`, `.xlsx`, `.pptx`, `.pdf`), so anything created in Sotos can be downloaded and edited in another program, and the other way round.

<p align="center"><img src="docs/capturas/escritorio.webp" alt="The Sotos desktop with the Moderno theme and the Files window open" width="100%"></p>

The screenshots show the interface in Spanish. You can switch it to English.

## What's new in 3.12

- **Other clouds inside Files:** Google Drive, OneDrive, Dropbox, Box, pCloud, MEGA, WebDAV/Nextcloud, S3, SFTP and FTP, through [rclone](https://rclone.org).
- **Search inside documents:** Word, Excel, PowerPoint, OpenDocument, PDF, notes, code and HTML, with the matching passage highlighted.
- **Large accounts:** with 20,000 files, each change only saves what changed.
- **Optional AI:** connect Ollama or an OpenAI-compatible service to summarise a file, ask about it, draft emails or explain code. It is off by default.
- **OpenID Connect and passkeys:** sign in with Authentik, Authelia, Keycloak, Pocket ID, Zitadel and others, or with your fingerprint, face or security key.

Earlier versions are in the [changelog](docs/CHANGELOG.en.md). The [Spanish changelog](CHANGELOG.md) is the most detailed.

## Tour

### Files

Icons or a list with columns, multiple selection, drag and drop (whole folders too), trash with undo, `.zip` download and extraction, file versions, and links to share with anyone or with specific accounts, with an optional expiry date.

<p align="center"><img src="docs/capturas/archivos.webp" alt="Files in Sotos Drive" width="100%"></p>

### Documents, spreadsheets and presentations

The built-in editors open and save real `.docx`, `.xlsx`, `.csv` and `.pptx` files. Spreadsheets have their own formula engine. If you want full office editors, connect ONLYOFFICE or Euro-Office.

<p align="center"><img src="docs/capturas/word.webp" alt="A Word document open in Sotos" width="49%">&nbsp;<img src="docs/capturas/excel.webp" alt="A budget with formulas in the spreadsheet" width="49%"></p>

### Mail, calendar and tasks

Several IMAP/SMTP accounts with aliases. HTML messages are shown isolated and without scripts, and external images stay blocked until you ask for them. Calendar with reminders and `.ics`, contacts with `.vcf`, and sync through CalDAV and CardDAV.

<p align="center"><img src="docs/capturas/correo.webp" alt="Mail with a newsletter open" width="49%">&nbsp;<img src="docs/capturas/calendario.webp" alt="Calendar in month view" width="49%"></p>

### Worlds

Shared spaces for several accounts, with a wall, a common folder and a chat, all updated live.

<p align="center"><img src="docs/capturas/mundos-muro.webp" alt="The wall of a world with a post and a comment" width="100%"></p>

### Store and SDK

Games, tools and apps for work and home, installed from the Store. Anyone can write one with the [SDK](sdk/README.md), using HTML, CSS and JavaScript. Apps run isolated and can only do what their permissions say.

<p align="center"><img src="docs/capturas/tienda.webp" alt="The app Store" width="100%"></p>

### On your phone

On a narrow screen Sotos switches to a touch home screen, and each app opens full screen.

<p align="center"><img src="docs/capturas/movil-inicio.jpg" alt="Sotos home screen on a phone" width="38%">&nbsp;&nbsp;<img src="docs/capturas/movil-app.jpg" alt="The speed test open on a phone" width="38%"></p>

### Themes from other eras

Complete desktops that recall other times, each with its own taskbar, sign-in screen, wallpapers, icons and sounds. All the artwork is original.

| | |
|---|---|
| ![Prado, 2001](docs/capturas/tema-prado.jpg) | ![Cristal, 2007](docs/capturas/tema-cristal.jpg) |
| ![Vidrio, 2009](docs/capturas/tema-vidrio.jpg) | ![Mosaico, 2012](docs/capturas/tema-mosaico.jpg) |

There are more screenshots in the [Spanish README](README.es.md#recorrido).

## Features

- **Files:** versions, trash, WebDAV, `.zip`, search inside documents, other clouds, storage quotas, and offline use with sync.
- **Office:** documents, spreadsheets, presentations, PDF viewer and notes.
- **Accounts:** passwords with two-factor verification, passkeys and OpenID Connect.
- **Media:** gallery, music with covers and playlists, and video, including MKV with subtitles. Optional Jellyfin and Immich.
- **Creativity:** Paint, diagrams (draw.io), whiteboard (Excalidraw) and code (Monaco).
- **Privacy:** a vault encrypted in the browser, and encrypted off-site backups.
- **WhatsApp Business** through Meta's official API. A personal WhatsApp service is also available, but it uses an unofficial client and your number could be blocked.
- **Administration:** users, quotas, services, backups, dynamic DNS and an activity log.

## Storage (NAS)

Sotos can manage the disks of the machine it runs on. It is designed for a mini PC with Debian 13 or a **Raspberry Pi 4 or 5**.

<p align="center"><img src="docs/capturas/almacenamiento.webp" alt="The Storage app with disk alerts, volumes and disks" width="100%"></p>

- SMART disk health, partitioning, and ext4 or Btrfs volumes.
- RAID 1/5/6/10 with mdadm, and Btrfs pools.
- Shared folders over SMB and SFTP, with users, groups, ACLs and quotas.
- Scheduled snapshots, and copies to another disk or NAS.
- Alerts for failing or hot disks, degraded RAID and volumes that are almost full.

The engine runs **separately** from Sotos with minimal permissions, only performs the operations on its list and never touches the system disk. To install it: `sudo storage/instalar.sh`. The [full guide](storage/README.md) is in Spanish.

## Installation

Start Sotos, open its address in the browser and a wizard sets it up. The database is SQLite and is already included.

From the [latest release](https://github.com/Softsoto/SotosWeb/releases/latest):

| File | What it is for |
|---|---|
| `Sotos-Setup-x.y.z.exe` | **Windows**: double click. It offers to install Node.js if it is missing, installs Sotos and opens the wizard. |
| `instalar-sotos.ps1` / `instalar-sotos.sh` | **Single-file installer** for Windows or Linux: downloads the latest version, checks its SHA-256 and installs it. |
| `sotos-x.y.z.zip` / `.tar.gz` | The ready-made package, with a `Dockerfile` and `docker-compose.nas.yml` for Synology and other NAS systems. |
| `SHA256SUMS.txt` | Checksums for every download. |

```bash
# Linux / VPS, as a systemd service
curl -fsSLO https://github.com/Softsoto/SotosWeb/releases/latest/download/instalar-sotos.sh && bash instalar-sotos.sh --servicio
```

```bash
# Docker, from the source code
docker build -t sotos . && docker run -d --name sotos --restart unless-stopped -p 8787:8787 -v sotos-datos:/data sotos

# Docker, from the extracted package (already built)
docker compose -f docker-compose.nas.yml up -d --build
```

Then open `http://YOUR-MACHINE-IP:8787` and finish in the wizard. The application and your data live in separate folders, so updating or uninstalling does not touch your files.

It needs Node.js 22 or later, or Docker. The messages of the command-line installers are in Spanish. More options are in the [technical guide](docs/README.en.md#2-installer), and there is a [Raspberry Pi guide](docs/RASPBERRY.md) in Spanish.

## For developers

```bash
# terminal 1: server (API) on :8787, this machine only
cd server
npm run dev

# terminal 2: desktop with hot reload on :5173
cd web
npm install
npm run dev
```

Open <http://localhost:5173>. Without the server, the desktop works in guest mode.

- [Technical guide](docs/README.en.md): environment variables, repository layout, architecture and API.
- [App SDK](sdk/README.md), [architecture diagrams](docs/ARQUITECTURA.md) and [theme guide](docs/GUIA-DE-TEMAS.md), in Spanish.

The server is Node.js with no npm dependencies. It stores accounts and the file tree in SQLite, and the content as one file per blob. The browser applies each change at once, keeps a queue while offline and syncs it when the connection returns.

## Security

- Passwords use scrypt; the session is a random token in an `HttpOnly` cookie, and only its hash is stored.
- Sign-in attempts are limited by IP address and by email.
- Shared content is served isolated, and apps run in a sandbox.
- Updates are signed with ed25519.
- Mail passwords are encrypted on the server, and the vault is encrypted in the browser.
- Passkeys require fingerprint, face or PIN, and each answer works only once; single sign-on (OIDC) only links accounts by an email the provider confirms.
- Password-protected folders stay closed everywhere: search, AI, WebDAV, shared links and Office.
- No feature can reach the internal network (downloads, mail, apps, connected clouds).
- HSTS over HTTPS, `nosniff` on every response, and desktop libraries checked against known vulnerabilities on every change.

There are two internal security audits, in Spanish: [December 2026](docs/AUDITORIA-2026-12.md) (version 3.12, 9 findings fixed) and [November 2026](docs/AUDITORIA-2026-11.md). Each attack became an automated test. What Sotos protects and what it doesn't: [docs/SEGURIDAD.md](docs/SEGURIDAD.md). To report a vulnerability privately, see [SECURITY.md](SECURITY.md). Sotos has not been audited by an external company. It is a young project: keep backups, and prefer your home network or a VPN over exposing it to the internet.

### Security: Docker helper (ayudante de Docker)

Whoever can use Docker can, in practice, control the whole machine. On a server exposed to the internet, Sotos can run **without** access to Docker and ask a separate process, the helper, for what it needs. The helper only listens on the machine itself, requires a token and only runs what the policy allows.

```bash
# 1) the helper, with a user that does belong to the docker group
SOTOS_DATA=/srv/sotos/datos SOTOS_DOCKER_HELPER_TOKEN=<secret of 32+ characters> node server/docker-ayudante.mjs
# 2) Sotos, with its usual user (outside the docker group), in server/.env:
SOTOS_DOCKER_HELPER=http://127.0.0.1:8793
SOTOS_DOCKER_HELPER_TOKEN=<the same secret>
```

## Known limitations

- When you open Sotos by IP address without HTTPS, the browser does not allow the Paste option of the menu; `Ctrl + V` still works.
- The document server needs Docker and about 4 GB of RAM.
- The English interface is translated with a dictionary, so some uncommon text may remain in Spanish.
- Windows only accepts the WebDAV drive over HTTPS.
- Immich does not work under a subpath: it opens on its own port or subdomain.

## Contributing

[Report a bug or suggest an idea](https://github.com/Softsoto/SotosWeb/issues), in English or Spanish. You can also contribute code, publish an app with the [SDK](sdk/README.md) or help with the translation.

## A tribute to inevio

Sotos is a tribute to **inevio**, the cloud desktop that showed years ago that a whole operating system could live in a browser tab. Sotos does not use inevio's code, graphics or assets: everything is written from scratch. inevio is a trademark of its respective owners, and Sotos is not affiliated with it or with them.

**Credits:** React, Vite, mammoth, docx, ExcelJS, PptxGenJS, JSZip, pdf.js, libarchive.js, Material Symbols, the Onest, Hanken Grotesk, Space Grotesk, Lato and JetBrains Mono typefaces, Caddy, ONLYOFFICE Docs, Euro-Office, the MET Norway forecast (CC BY 4.0), place search by OpenStreetMap/Nominatim (ODbL), RARLAB's unRAR and ExchangeRate-API rates. Licenses are in [docs/LICENCIAS.md](docs/LICENCIAS.md). Photographic wallpapers are in the public domain (CC0). Thanks to Basted and Lyanna.

---

<sub>© 2026 Sebastian Sotomontes · [MIT](LICENSE) License.</sub>
