# Seguridad de Sotos

## Cómo avisar de un fallo

Si encuentras un fallo de seguridad, **no abras un issue público**. Avísalo en privado:

- En GitHub: pestaña **Security** → **Report a vulnerability** (aviso privado de GitHub).
- Cuenta qué hiciste, qué pasó y, si puedes, los pasos para repetirlo.

Respondo en un plazo de **7 días**. Si el fallo se confirma, la corrección sale en una versión nueva con su prueba automática, y te cito en el historial si quieres.

## Versiones con soporte

| Versión | Recibe correcciones de seguridad |
|---|---|
| 3.12.x | Sí |
| 3.11.x y anteriores | No: actualiza desde Administración → Actualizaciones |

## Qué entra en el alcance

- El servidor de Sotos (`server/`), el escritorio (`web/`), el SDK de apps (`sdk/`) y los instaladores.
- El motor de almacenamiento del NAS (`storage/`).

Fuera del alcance: los servicios aparte que Sotos puede encender (ONLYOFFICE, Immich, Jellyfin, draw.io), salvo que el fallo esté en cómo Sotos los conecta.

## Más información

- [Qué protege Sotos y qué no](docs/SEGURIDAD.md)
- [Auditoría de diciembre de 2026](docs/AUDITORIA-2026-12.md) (versión 3.12)
- [Auditoría de noviembre de 2026](docs/AUDITORIA-2026-11.md) (versiones 3.7 a 3.10)

© 2026 Sebastian Sotomontes
