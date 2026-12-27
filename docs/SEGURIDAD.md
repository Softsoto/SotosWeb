# Qué protege Sotos y qué no

Una página corta y honesta. El detalle técnico está en las auditorías ([diciembre](AUDITORIA-2026-12.md) y [noviembre](AUDITORIA-2026-11.md)), y cada punto tiene una prueba automática que corre con cada cambio en GitHub.

## Lo que protege

**Tu cuenta**
- Las contraseñas se guardan con scrypt: ni el administrador puede leerlas.
- Verificación en dos pasos con códigos de una app autenticadora.
- Passkeys: entrar con la huella, la cara o el PIN de una llave. Sotos exige que la passkey te verifique, y cada respuesta sirve una sola vez.
- Inicio de sesión con tu proveedor (Authentik, Keycloak, Authelia, Pocket ID…). Una cuenta solo se une por correo si el proveedor confirma ese correo.
- Límite de intentos de acceso, que se mantiene aunque el servidor se reinicie.
- El registro de cuentas nuevas viene cerrado.

**Tus archivos**
- **Bóveda:** se cifra en tu navegador. El servidor solo guarda bytes que no puede leer. Nadie más tiene la llave, tampoco el administrador.
- **Carpetas con contraseña:** su contenido no sale por ningún lado sin la contraseña, ni por la búsqueda, la IA, WebDAV, los enlaces compartidos u Office.
- **Copias de seguridad fuera del servidor:** van cifradas, y la clave nunca viaja con ellas.
- La cuota cuenta los bytes reales, no lo que dice el navegador.

**El servidor**
- Ninguna función se puede usar para llegar a la red interna: descargas, correo, apps, nubes conectadas.
- Las apps de la Tienda corren aisladas, sin acceso a tu sesión ni salida libre a internet.
- Docker y el NAS solo hacen lo que permite una lista cerrada.
- Las actualizaciones van firmadas. Si la firma no cuadra, no se instala nada; si la versión nueva falla, vuelve sola a la anterior.
- Cabeceras de seguridad: HSTS con HTTPS, `nosniff`, sin incrustar el escritorio en otros sitios.
- Las librerías se revisan contra fallos conocidos con cada cambio.

## Lo que no protege (o depende de ti)

- **El administrador del servidor puede ver tus archivos normales.** Las carpetas con contraseña no están cifradas. Para algo que nadie más deba ver, usa la Bóveda.
- **HTTPS lo pones tú.** Sotos debe ir detrás de un proxy con certificado (Caddy, Nginx, Cloudflare Tunnel). Sin HTTPS, la Bóveda y las passkeys no funcionan desde otros equipos.
- **Los servicios aparte** (ONLYOFFICE, Immich, Jellyfin, WhatsApp) tienen su propia seguridad. WhatsApp usa un cliente no oficial: actívalo sabiendo que Meta puede bloquear el número.
- **La IA:** si la conectas a un servicio externo (OpenAI, Groq…), el texto de los documentos que le pides resumir sale hacia ese servicio. Con Ollama en tu servidor, no sale de casa.
- **Un solo mantenedor y sin auditoría externa pagada.** Las revisiones están escritas y probadas, pero nadie de fuera ha hecho una prueba de penetración. Si encuentras algo, avisa como dice [SECURITY.md](../SECURITY.md).

© 2026 Sebastian Sotomontes
