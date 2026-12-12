/* ============================================================
   Sotos SDK — para apps de la Tienda de Sotos
   Inclúyelo en tu app:   <script src="/sdk/sotos-sdk.js"></script>
   y usa el objeto global `sotos`. Todo devuelve promesas.

     const info = await sotos.ready;              // { app, lang, theme, user? }
     const [f] = await sotos.files.pick({ exts: ["md", "txt"] });
     const texto = await (await sotos.files.read(f)).text();
     await sotos.files.save({ name: "nota.md", data: texto });
     await sotos.storage.set("ajustes", { fuente: 16 });
     sotos.notify({ title: "Listo", body: "Se guardó tu nota" });
     sotos.on("theme", t => document.body.classList.toggle("oscuro", t.dark));
     sotos.on("open", file => abrir(file));        // «Abrir con» desde Archivos
     sotos.on("layout", l => …);                   // { mobile, touch, width, height }: celular o ventana angosta
     // CSS: html[data-sotos-mobile] .lateral { display: none }

   Tu app corre aislada: no ve la sesión ni la API de Sotos. Cada función pide al
   escritorio lo que necesita, y este comprueba los permisos de tu sotos-app.json.
   Versión 1.1 · © 2026 Sebastian Sotomontes · Licencia MIT
   ============================================================ */
(function () {
  "use strict";
  if (window.sotos) return;
  var parentWin = window.parent !== window ? window.parent : null;
  var seq = 0, pending = {}, handlers = {}, queue = [];
  function call(method, params) {
    if (!parentWin) return Promise.reject(new Error("Esta app debe abrirse dentro de Sotos"));
    return new Promise(function (resolve, reject) {
      var id = ++seq; pending[id] = { resolve: resolve, reject: reject };
      parentWin.postMessage({ sotos: "req", v: 1, id: id, method: method, params: params || {} }, "*");
    });
  }
  window.addEventListener("message", function (e) {
    if (e.source !== parentWin) return; var m = e.data; if (!m || typeof m !== "object") return;
    if (m.sotos === "res" && pending[m.id]) { var p = pending[m.id]; delete pending[m.id]; m.ok ? p.resolve(m.result) : p.reject(Object.assign(new Error(m.error || "Error"), { code: m.code })); }
    else if (m.sotos === "event") { (handlers[m.name] || []).forEach(function (f) { try { f(m.data); } catch (err) { console.error(err); } }); if (!handlers[m.name] && m.name === "open") queue.push(m.data); }
  });
  var toData = function (d) { return d instanceof Blob || d instanceof ArrayBuffer || ArrayBuffer.isView(d) ? d : typeof d === "string" ? d : JSON.stringify(d); };
  var sotos = {
    version: 1.1,
    /** se resuelve cuando el escritorio responde: { app, lang, theme: { dark, accent }, layout: { mobile, touch, width, height }, user? } */
    ready: null,
    /** nombre, idioma y avatar de quien usa la app (permiso «user») */
    user: function () { return call("user"); },
    files: {
      /** abre el selector de Sotos: { title?, types?: ["img"...], exts?: ["md"...], multiple? } → [archivo] o [] si se cancela */
      pick: function (o) { return call("files.pick", o); },
      /** contenido de un archivo elegido → Blob (permiso «files.read») */
      read: function (f) { return call("files.read", { id: f && f.id || f }); },
      /** guarda con «Guardar como»: { name, data: Blob|string|ArrayBuffer, type?, title? } → archivo o null (permiso «files.write») */
      save: function (o) { return call("files.save", Object.assign({}, o, { data: toData(o && o.data) })); },
      /** la persona elige una carpeta de Sotos Drive → carpeta o null (permiso «files.write») */
      pickFolder: function (o) { return call("files.pickFolder", o); },
      /** guarda un archivo nuevo dentro de una carpeta elegida con pickFolder: { name, data, type? } (no pisa: agrega «(2)») */
      saveIn: function (folder, o) { return call("files.saveIn", Object.assign({}, o, { folder: folder && folder.id || folder, data: toData(o && o.data) })); },
      /** reescribe un archivo que el usuario ya te dio (permiso «files.write») */
      write: function (f, data) { return call("files.write", { id: f && f.id || f, data: toData(data) }); },
      /** archivos que la persona ya le dio a tu app antes (en este navegador) y que siguen existiendo; se pueden leer sin volver a elegirlos (permiso «files.read») */
      recent: function () { return call("files.recent"); },
      /** saca un archivo de la lista de recientes */
      forget: function (f) { return call("files.forget", { id: f && f.id || f }); }
    },
    /** internet (permiso «net»): Sotos hace la petición por la app, solo a los sitios declarados en «hosts».
        net.fetch(url, { method?, headers?, body?, fresh? }) → { ok, status, type, json(), text(), blob() }
        Las consultas GET se guardan un minuto; fresh: true pide siempre la respuesta nueva (datos en vivo). */
    net: {
      fetch: function (url, o) {
        return call("net.fetch", Object.assign({ url: String(url) }, o || {})).then(function (r) {
          var bytes = function () { var s = atob(r.base64 || ""), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
          return { ok: r.ok, status: r.status, type: r.type,
            text: function () { return Promise.resolve(r.text != null ? r.text : new TextDecoder().decode(bytes())); },
            json: function () { return Promise.resolve(JSON.parse(r.text != null ? r.text : new TextDecoder().decode(bytes()))); },
            blob: function () { return Promise.resolve(r.text != null ? new Blob([r.text], { type: r.type }) : new Blob([bytes()], { type: r.type })); } };
        });
      }
    },
    /** aviso en la campana de Sotos: { title, body? } (permiso «notify») */
    /** uso interno de las apps de la casa: trae una sola vez lo que guardaban en el escritorio antes de aislarse */
    legacyLocal: function () { return call("legacy.local", {}); },
    notify: function (o) { return call("notify", typeof o === "string" ? { title: o } : o); },
    /** datos de tu app en la cuenta de la persona, hasta 8 MB (permiso «storage») */
    storage: {
      get: function (k) { return call("storage.get", { key: k }); },
      set: function (k, v) { return call("storage.set", { key: k, value: v }); },
      remove: function (k) { return call("storage.remove", { key: k }); },
      keys: function () { return call("storage.keys"); }
    },
    /** ¿la app se ve en un celular o en una ventana angosta? (se actualiza solo; también en html[data-sotos-mobile]) */
    layout: { mobile: false, touch: false, width: 0, height: 0 },
    /** almacenamiento del servidor, solo lectura (permiso «nas.read»; solo funciona si quien usa la app es administrador) */
    nas: {
      /** { tools: { smartctl, mdadm, btrfs… }, alerts: número } */
      status: function () { return call("nas.status"); },
      /** [{ name, fstype, size, used, avail }] en bytes */
      volumes: function () { return call("nas.volumes"); },
      /** [{ level: "aviso"|"critico", title, detail, since }] */
      alerts: function () { return call("nas.alerts"); }
    },
    window: {
      /** texto de la barra de título de la ventana */
      setTitle: function (t) { return call("window.setTitle", { title: String(t) }); },
      close: function () { return call("window.close"); }
    },
    /** eventos: "theme" ({ dark, skin, glass, accent }), "open" (archivo de «Abrir con»), "layout" ({ mobile, touch, width, height }) */
    on: function (name, fn) { (handlers[name] = handlers[name] || []).push(fn); if (name === "open") { var q = queue; queue = []; q.forEach(function (d) { fn(d); }); } return function () { handlers[name] = (handlers[name] || []).filter(function (f) { return f !== fn; }); }; }
  };
  // celular: html[data-sotos-mobile] y sotos.layout (si el escritorio es viejo y no lo informa, se mide aquí)
  function applyLayout(l) {
    l = l || { mobile: innerWidth < 620, touch: matchMedia("(pointer: coarse)").matches, width: innerWidth, height: innerHeight };
    sotos.layout = l; var d = document.documentElement;
    if (l.mobile) d.setAttribute("data-sotos-mobile", ""); else d.removeAttribute("data-sotos-mobile");
    if (l.touch) d.setAttribute("data-sotos-touch", ""); else d.removeAttribute("data-sotos-touch");
  }
  applyLayout();
  // tema: html[data-sotos-theme] (light/dark), html[data-sotos-skin] (moderno, sotos, grafito…) y --sotos-accent
  function applyTheme(t) {
    var d = document.documentElement; d.dataset.sotosTheme = t.dark ? "dark" : "light";
    if (t.skin) d.dataset.sotosSkin = t.skin; else delete d.dataset.sotosSkin;
    d.style.setProperty("--sotos-accent", t.accent || "#4c8dff");
  }
  var hostLayout = false;
  window.addEventListener("resize", function () { if (!hostLayout) applyLayout(); });
  sotos.ready = call("hello", { sdk: 1.1 }).then(function (info) {
    var t = info && info.theme; if (t) applyTheme(t);
    if (info && info.layout) { hostLayout = true; applyLayout(info.layout); }
    return info;
  });
  sotos.on("layout", function (l) { hostLayout = true; applyLayout(l); });
  sotos.on("theme", applyTheme);
  window.sotos = sotos;
})();
