#!/usr/bin/env bash
# ============================================================
#  Sotos Storage Engine — instalador
#  Probado para: Debian 13 (también Debian 12, Ubuntu 24.04 y Raspberry Pi OS de 64 bits, que es Debian).
#  Sirve con las dos formas de instalar Sotos:
#    · modo servidor (./instalar.sh servidor → /opt/sotos-os, usuario «sotos»)
#    · instalador de un archivo (instalar-sotos.sh → ~/sotos, corre con tu usuario; lo normal en una Raspberry)
#  Instala: smartmontools, mdadm, btrfs-progs, xfsprogs, parted, samba, acl, quota, rsync, openssh-server.
#  Crea: grupos sotos-nas / sotos-sftp, /srv/sotos/volumenes, /etc/samba/sotos.conf (incluido en smb.conf),
#        SFTP enjaulado para el grupo sotos-sftp, clave SSH para replicar, y el servicio sotos-storage.
#  Uso: sudo storage/instalar.sh [--usuario NOMBRE] [--datos CARPETA]   (instala o actualiza)
#       sudo storage/instalar.sh --quitar                                (quita el servicio; no toca discos ni datos)
#    --usuario  quién corre Sotos (por defecto «sotos» si existe; si no, quien usó sudo)
#    --datos    carpeta de datos de Sotos, que el motor nunca desmonta (se detecta sola)
#  © 2026 Sebastian Sotomontes · Licencia MIT
# ============================================================
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Ejecútalo con sudo."; exit 1; }
MOTOR=/opt/sotos-storage
ORIGEN="$(cd "$(dirname "$0")" && pwd)"
USUARIO=""; DATOS=""
ok() { printf '  \033[32m✓\033[0m %s\n' "$1"; }
aviso() { printf '  \033[33m!\033[0m %s\n' "$1"; }
paso() { printf '\n\033[1m%s\033[0m\n' "$1"; }

if [[ "${1:-}" == "--quitar" ]]; then
  systemctl disable --now sotos-storage 2>/dev/null || true
  rm -f /etc/systemd/system/sotos-storage.service; systemctl daemon-reload
  ok "Servicio quitado. Los volúmenes, usuarios, carpetas compartidas y el registro siguen intactos."
  exit 0
fi
while [[ $# -gt 0 ]]; do case "$1" in
  --usuario) USUARIO="$2"; shift;; --datos) DATOS="$2"; shift;; *) echo "Opción desconocida: $1"; exit 2;; esac; shift; done

paso "1. Comprobaciones"
NODE="$(command -v node || true)"
[[ -n "$NODE" ]] || { echo "  Falta Node.js 22 o superior (instala Sotos primero)."; exit 1; }
NV=$("$NODE" -p 'process.versions.node.split(".")[0]'); (( NV >= 22 )) || { echo "  Node $NV es muy viejo: hace falta 22+."; exit 1; }
ok "Node $NV en $NODE"
# quién corre Sotos: el socket del motor será de su grupo
if [[ -z "$USUARIO" ]]; then if id sotos >/dev/null 2>&1; then USUARIO=sotos; else USUARIO="${SUDO_USER:-}"; fi; fi
[[ -n "$USUARIO" && "$USUARIO" != root ]] || { echo "  No sé quién corre Sotos: usa --usuario NOMBRE."; exit 1; }
id "$USUARIO" >/dev/null 2>&1 || { echo "  No existe el usuario $USUARIO."; exit 1; }
GID=$(id -g "$USUARIO"); GRUPO=$(id -gn "$USUARIO")
# carpeta de datos de Sotos (protegida: el motor nunca la desmonta)
if [[ -z "$DATOS" ]]; then
  if [[ "$USUARIO" == sotos ]]; then DATOS=/var/lib/sotos-os
  else
    CASA=$(getent passwd "$USUARIO" | cut -d: -f6); ENVF="$CASA/.local/share/sotos/sotos.env"
    DATOS=$(grep -s '^SOTOS_DATA=' "$ENVF" | head -n1 | cut -d= -f2- || true); DATOS="${DATOS:-$CASA/.local/share/sotos/datos}"
  fi
fi
ok "Sotos corre como $USUARIO (grupo $GRUPO); sus datos están en $DATOS"
# Raspberry Pi: avisos útiles
MODELO=$(tr -d '\0' < /proc/device-tree/model 2>/dev/null || true)
if [[ "$MODELO" == *Raspberry* ]]; then
  ok "Equipo: $MODELO ($(uname -m))"
  [[ "$(uname -m)" == aarch64 ]] || aviso "Sistema de 32 bits: funciona, pero Btrfs y discos grandes van mejor con Raspberry Pi OS de 64 bits."
  aviso "Discos por USB: usa una fuente oficial o un hub con alimentación propia; si un disco se desconecta, un RAID se degrada."
fi

paso "2. Paquetes del sistema"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq smartmontools mdadm btrfs-progs xfsprogs parted gdisk samba samba-vfs-modules acl quota rsync openssh-server >/dev/null
ok "Herramientas de discos, Samba y SSH instaladas"

paso "3. Archivos del motor"
mkdir -p "$MOTOR"
if [[ "$ORIGEN" != "$MOTOR" ]]; then cp "$ORIGEN"/*.mjs "$ORIGEN/sotos-storage.service" "$MOTOR/"; fi
chown -R root:root "$MOTOR"; chmod 0755 "$MOTOR"; chmod 0644 "$MOTOR"/*
ok "Motor en $MOTOR (propiedad de root: Sotos no puede modificarlo)"

paso "4. Grupos, carpetas y Samba"
getent group sotos-nas >/dev/null || groupadd --system sotos-nas
getent group sotos-sftp >/dev/null || groupadd --system sotos-sftp
mkdir -p /srv/sotos/volumenes; chmod 0755 /srv/sotos /srv/sotos/volumenes
touch /etc/samba/sotos.conf
if ! grep -q '^\s*include\s*=\s*/etc/samba/sotos.conf' /etc/samba/smb.conf; then
  cp /etc/samba/smb.conf "/etc/samba/smb.conf.antes-de-sotos"
  printf '\n# Carpetas compartidas de Sotos (las gestiona el motor de almacenamiento)\ninclude = /etc/samba/sotos.conf\n' >> /etc/samba/smb.conf
fi
# endurecimiento de Samba: solo SMB2+ y firma/cifrado si el cliente puede
grep -q 'server min protocol' /etc/samba/smb.conf || sed -i '/^\[global\]/a \   server min protocol = SMB2_10\n   server signing = default\n   smb encrypt = if_required\n   map to guest = never\n   usershare allow guests = no' /etc/samba/smb.conf
testparm -s >/dev/null 2>&1 && systemctl enable --now smbd >/dev/null 2>&1 && ok "Samba listo (SMB2 o superior, sin invitados)"

paso "5. SFTP enjaulado"
cat > /etc/ssh/sshd_config.d/sotos-sftp.conf <<'EOF'
# Sotos: los usuarios del grupo sotos-sftp solo pueden usar SFTP dentro de /srv/sotos/volumenes
Match Group sotos-sftp
    ChrootDirectory /srv/sotos/volumenes
    ForceCommand internal-sftp -d /
    AllowTcpForwarding no
    X11Forwarding no
    PermitTunnel no
    PasswordAuthentication yes
EOF
sshd -t && systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || true
ok "SFTP: grupo sotos-sftp, sin consola ni túneles"

paso "6. Clave para replicar a otro NAS"
mkdir -p /etc/sotos-storage; chmod 0700 /etc/sotos-storage
[[ -f /etc/sotos-storage/id_ed25519 ]] || ssh-keygen -q -t ed25519 -N "" -C "sotos-storage@$(hostname)" -f /etc/sotos-storage/id_ed25519
touch /etc/sotos-storage/known_hosts; chmod 0600 /etc/sotos-storage/id_ed25519 /etc/sotos-storage/known_hosts
ok "Clave pública: $(cut -d' ' -f1-2 /etc/sotos-storage/id_ed25519.pub | cut -c1-40)…"

paso "7. Servicio"
# la configuración se reescribe en cada instalación con lo detectado; el intervalo del vigía se conserva
WATCH=$(grep -s '^SOTOS_STORAGE_WATCH_MIN=' /etc/sotos-storage.env | cut -d= -f2 || true)
cat > /etc/sotos-storage.env <<EOF
# Sotos Storage Engine — la escribe storage/instalar.sh
# grupo dueño del socket: el de quien corre Sotos ($USUARIO)
SOTOS_STORAGE_GID=$GID
SOTOS_STORAGE_VOLUMES=/srv/sotos/volumenes
# carpetas que el motor nunca debe desmontar (separadas por :)
SOTOS_STORAGE_PROTECT=$DATOS
# cada cuántos minutos revisar SMART, RAID y espacio
SOTOS_STORAGE_WATCH_MIN=${WATCH:-10}
EOF
chmod 0600 /etc/sotos-storage.env
sed "s#^ExecStart=.*#ExecStart=$NODE $MOTOR/motor.mjs#" "$MOTOR/sotos-storage.service" > /etc/systemd/system/sotos-storage.service
systemctl daemon-reload; systemctl enable sotos-storage >/dev/null 2>&1; systemctl restart sotos-storage
for _ in $(seq 1 20); do [[ -S /run/sotos-storage/motor.sock ]] && break; sleep 0.5; done
[[ -S /run/sotos-storage/motor.sock ]] || { journalctl -u sotos-storage -n 30 --no-pager; exit 1; }
ok "sotos-storage activo en /run/sotos-storage/motor.sock (solo el grupo $GRUPO)"
# Sotos vuelve a leer si el motor está disponible
systemctl restart sotos-os 2>/dev/null || systemctl restart sotos 2>/dev/null || aviso "Reinicia Sotos para que vea el motor."

# avisos de SMART por su cuenta también (smartd) y de mdadm
systemctl enable --now smartd >/dev/null 2>&1 || systemctl enable --now smartmontools >/dev/null 2>&1 || true

paso "Listo"
echo "  Abre Sotos como administrador → Almacenamiento."
echo "  El registro de operaciones queda en /var/log/sotos-storage (encadenado: si alguien lo edita, se nota)."
echo "  RAID no es una copia de seguridad: programa copias a otro disco y a otro lugar (regla 3-2-1)."
