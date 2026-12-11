/* ============================================================
   Sotos — catálogo de los applets del Panel de control
   Aparte del Panel para que el buscador general (Ctrl+K) los encuentre sin cargar el Panel entero.
   © 2026 Sebastian Sotomontes
   ============================================================ */
export const APPLETS = {
  seguridad:       { name: "Seguridad y mantenimiento", icon: "health_and_safety", k: "seguridad mantenimiento problemas estado alertas avisos" },
  copias:          { name: "Copias de seguridad", icon: "backup", k: "copia respaldo backup restaurar importar exportar" },
  sistema:         { name: "Sistema", icon: "computer", k: "sistema versión procesador memoria pantalla navegador equipo información acerca actualizaciones" },
  herramientas:    { name: "Herramientas administrativas", icon: "admin_panel_settings", k: "administración registro eventos usuarios servidor monitor", admin: true },
  programas:       { name: "Programas y características", icon: "apps", k: "programas desinstalar quitar aplicaciones apps instaladas tamaño" },
  predeterminados: { name: "Programas predeterminados", icon: "open_in_new", k: "predeterminado abrir con asociar extensión tipo de archivo" },
  cuentas:         { name: "Cuentas de usuario", icon: "manage_accounts", k: "cuenta usuario contraseña foto nombre dos pasos verificación" },
  sesiones:        { name: "Sesiones abiertas", icon: "devices", k: "sesiones dispositivos cerrar sesión", cloud: true },
  personalizacion: { name: "Personalización", icon: "palette", k: "tema apariencia color acento oscuro claro época" },
  fondo:           { name: "Fondo de escritorio", icon: "wallpaper", k: "fondo pantalla imagen foto paisaje" },
  sonido:          { name: "Sonido", icon: "volume_up", k: "sonido altavoces audio micrófono grabación esquema" },
  dispositivos:    { name: "Dispositivos", icon: "devices_other", k: "dispositivos cámara micrófono batería red pantalla mando hardware" },
  reloj:           { name: "Fecha y hora", icon: "schedule", k: "fecha hora reloj zona horaria 24 horas relojes" },
  region:          { name: "Región e idioma", icon: "language", k: "región idioma formato fecha zona horaria extensiones" },
  almacenamiento:  { name: "Almacenamiento", icon: "cloud", k: "almacenamiento espacio disco liberar papelera caché archivos grandes" },
  accesibilidad:   { name: "Accesibilidad", icon: "accessibility_new", k: "accesibilidad puntero mouse ratón cursor doble clic teclado teclas foco visión tamaño texto zoom contraste daltonismo color lectura voz alta avisos movimiento animaciones transparencia luz nocturna comodidad" },
};
export const usableApplet = (id, user) => { const a = APPLETS[id]; return !!a && (!a.admin || user?.role === "admin") && (!a.cloud || !!user); };
