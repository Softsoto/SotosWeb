# Sotos Storage Engine

The part of Sotos that manages disks. It turns a Debian mini PC (an N100 is enough) into a home NAS: SMART health, volumes, RAID, Btrfs pools, Samba and SFTP shares, snapshots, copies to another disk or another NAS, and alerts.

It's a **separate service**. Sotos (web interface, `sotos` user, no privileges) never touches a disk. It asks the engine for operations from a closed list, over a local socket.

```
navegador ──HTTPS──▶ Sotos (usuario sotos) ──/run/sotos-storage/motor.sock──▶ motor (root, endurecido)
                     /api/almacen/op (solo admin)                                │
                                                                                 ├─ lsblk, smartctl, mdadm, btrfs, mkfs…
                                                                                 ├─ /etc/samba/sotos.conf (regenerado)
                                                                                 └─ /var/log/sotos-storage (registro encadenado)
```

## Installation

Install Sotos first in server mode (`./instalar.sh servidor`). Then run:

```bash
sudo storage/instalar.sh
```

This installs the tools (smartmontools, mdadm, btrfs-progs, samba, acl, quota, rsync), creates the `sotos-nas` and `sotos-sftp` groups, and adds `include = /etc/samba/sotos.conf` to `smb.conf` after making a backup. It also sets up chrooted SFTP and the SSH key used for replication, and starts the `sotos-storage` service.

Then open **Almacenamiento** in Sotos as an administrator.

`sudo storage/instalar.sh --quitar` stops the service and removes it. It doesn't touch disks, users or data.

## What it does

| Area | Operations |
|---|---|
| Disks | inventory, SMART (reallocated/pending sectors, temperature, NVMe wear), single-partition GPT, ext4/Btrfs format, signature wipe |
| Volumes | mount under `/srv/sotos/volumenes/<name>` with a systemd unit (`nofail`: the machine still boots if a disk is missing), unmount |
| RAID | mdadm RAID 1/5/6/10: create, add a disk (rebuild), remove a disk, check |
| Pools | Btrfs single/raid1/raid1c3/raid10: create, grow, scrub, error counters |
| Shares | SMB (per-user/group read and write, recycle bin, SMB2+ encryption), chrooted SFTP |
| Users | NAS accounts without a shell or home, groups, passwords via stdin (never in arguments), POSIX ACLs, quotas |
| Snapshots | read-only Btrfs snapshots, scheduled with retention, granular restore that **never overwrites** (the copy is saved as "(restaurado …)") |
| Backups | rsync to another volume or to another NAS over SSH (pinned host key), dated folders with `--link-dest`, scheduled with retention |
| Alerts | failing disk, high temperature, degraded RAID, pool with errors, volume over 90 %, failed backup → notification to the admins in Sotos |
| Audit | every change is written to a JSONL log with a SHA-256 hash chain; passwords and keys go in as `***` |

Off-site copies to S3 or Backblaze for Sotos's own data already live in **Administración → Copias**.

## Security

- **No arbitrary commands.** The engine accepts only the operations in `politica.mjs`. Each one validates its arguments: device names `/dev/sdX`, `nvmeXnY`, `mdN`; names matching `^[a-z][a-z0-9_]{0,31}$`; paths inside the volume (with realpath, so symlinks can't escape). It runs only binaries from an allowlist, without a shell and with a minimal environment.
- **The system disk can't be touched.** Anything that holds `/`, `/boot`, `/var`, `/home` or swap, or is part of a RAID or pool that does, is rejected with 403. A mounted disk, or one that's part of an active RAID or a mounted pool, can't be formatted (409).
- **Destructive operations need two steps.** The first request returns `428` with a summary and the text the user must type, usually the device or name. The second request must carry the token (single use, valid 2 minutes, bound to the operation, its arguments and the person) and that exact text.
- **Local socket only.** `0660` and the `sotos` group; no network port. The TCP mode (`SOTOS_STORAGE_PORT` + `SOTOS_STORAGE_TOKEN`) is for development and only listens on 127.0.0.1.
- **Hardened systemd.** No `/home`, no kernel modules, no clock changes, native syscalls only, a limited set of capabilities.
- **One change at a time.** Mutations go through a queue.

## Development and tests

```bash
npm test                                   # incluye tests/almacen.test.mjs (13 pruebas, sin tocar discos)
SOTOS_STORAGE_MOCK=storage/muestras SOTOS_STORAGE_PORT=8794 SOTOS_STORAGE_TOKEN=… node storage/motor.mjs
SOTOS_STORAGE_URL=http://127.0.0.1:8794 SOTOS_STORAGE_TOKEN=… node server/index.mjs
```

In test mode (`SOTOS_STORAGE_MOCK`), the engine reads command output from `storage/muestras/<binario>__<args>.txt` and records what it would have run.

## API (for integrations and the SDK)

`POST /op` on the socket, with the `x-sotos-quien` header. In Sotos the endpoint is `POST /api/almacen/op` (admin only):

```json
{ "op": "volumenes" }
{ "op": "instantanea.crear", "args": { "volumen": "fotos" } }
{ "op": "disco.formatear", "args": { "dev": "/dev/sdc1", "fs": "btrfs" } }
→ 428 { "confirmar": { "token": "…", "resumen": "…", "escribir": "/dev/sdc1" } }
{ "op": "disco.formatear", "args": { … }, "confirmacion": "…", "texto": "/dev/sdc1" }
```

The response is always `{ ok, data }` or `{ ok:false, error }`. Every operation is listed in `OPS` in `politica.mjs`; the ones marked `destructiva` ask for confirmation.

© 2026 Sebastian Sotomontes — MIT
