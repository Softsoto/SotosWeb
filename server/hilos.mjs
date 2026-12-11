/* Sotos — primer módulo que carga el servidor.
   Node reparte el disco, la compresión y las contraseñas (scrypt) en un grupo de 4 hilos.
   Con muchos inicios de sesión a la vez, scrypt los ocupaba todos y las subidas esperaban
   (ver docs/carga). Se amplía a 8 antes de que el grupo exista; auth.mjs además deja
   como máximo 4 contraseñas calculándose a la vez.
   © 2026 Sebastian Sotomontes */
import os from "node:os";
if (!process.env.UV_THREADPOOL_SIZE) process.env.UV_THREADPOOL_SIZE = String(Math.min(16, Math.max(8, os.availableParallelism?.() || 8)));
