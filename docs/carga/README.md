# Pruebas de carga

`node scripts/carga.mjs` levanta un Sotos nuevo en una carpeta temporal, crea 300 cuentas de prueba y simula 10, 50, 100 y 300 personas usándolo a la vez. Nunca se conecta a una instalación real. Al terminar borra la carpeta y deja el informe aquí (`carga-AAAA-MM-DD.md` y `.json`).

Opciones: `--niveles 10,50`, `--segundos 30`, `--kb 256`.

## Qué hace cada persona simulada

1. Inicia sesión con su propia IP.
2. Lee su árbol de archivos.
3. Repite este ciclo:
   - crea un archivo, sube 64 KB, lo baja y comprueba que llegó idéntico;
   - relee el árbol;
   - una de cada tres veces manda el archivo a la papelera;
   - espera de 0,2 a 0,5 s, como una persona real.

## Resultado del 11-12-2026

Equipo: Ryzen 7 2700X, Windows 11. El servidor y los 300 clientes corrían en la misma máquina.

| Usuarios a la vez | Peticiones/s | Errores | Subir 64 KB p95 | Leer árbol p95 | Memoria máx. |
|---:|---:|---:|---:|---:|---:|
| 10 | 99 | 0 | 19 ms | 15 ms | 92 MB |
| 50 | 433 | 0 | 95 ms | 22 ms | 140 MB |
| 100 | 663 | 0 | 194 ms | 115 ms | 258 MB |
| 300 | 768 | 0 | 708 ms | 235 ms | 321 MB |

### Lo que encontró la prueba y se corrigió

- **SQLite guardaba en disco a la fuerza en cada cambio.** El modo WAL usaba `synchronous=FULL`. Ahora usa `NORMAL`, el ajuste recomendado para WAL:
  - la base no se corrompe si el equipo se apaga;
  - como mucho se pierde el último instante de cambios.
  - Con 100 usuarios se pasó de 244 a 663 peticiones/s, y la subida p95 bajó de 1229 ms a 194 ms.
- **Una avalancha de inicios de sesión frenaba las subidas.** Las contraseñas se comprueban con scrypt en el grupo de hilos de Node, que tenía 4 hilos y también atiende el disco. Con 300 personas entrando a la vez, las subidas esperaban detrás. Ahora:
  - el grupo tiene 8 hilos o más (`server/hilos.mjs`);
  - se calculan como máximo 4 contraseñas a la vez (`server/auth.mjs`).
  - Con 300 usuarios, la subida p95 bajó de 3213 ms a 708 ms.

### Límites conocidos

- **Iniciar sesión es lento si 300 personas entran en el mismo segundo:** unos 3,5 s de mediana. Es a propósito: scrypt cuesta unos 50 ms por contraseña para frenar a quien intente adivinarlas. En uso normal la gente no entra toda a la vez, y con 10 entradas simultáneas tarda unos 0,1 s.
- **Con 300 usuarios el servidor llega a su techo en este equipo,** unas 770 peticiones/s. Sotos corre en un solo proceso. Por encima de eso, las esperas crecen pero no hay errores.
- **No se midieron:**
  - archivos grandes;
  - Office, fotos ni vídeo;
  - WebDAV, SMB ni correo;
  - un NAS ARM de pocos núcleos (se espera bastante menos capacidad);
  - una red real entre clientes y servidor.

© 2026 Sebastian Sotomontes
