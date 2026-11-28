/* ============================================================
   Sotos — «localStorage» para apps aisladas
   Las apps corren en un origen opaco (sandbox), donde el localStorage del navegador no existe.
   Este archivo pone uno igual (getItem, setItem, removeItem, clear, key, length) guardado en la
   cuenta de la persona con sotos.storage, así el código de la app no cambia.
   Uso: cargar después de sotos-sdk.js y marcar los scripts de la app con type="text/sotos-despues":
   se ejecutan en orden cuando los datos ya están cargados.
   La primera vez trae (una sola vez) lo que la app tenía guardado en el escritorio antes de aislarse.
   © 2026 Sebastian Sotomontes
   ============================================================ */
(function () {
  "use strict";
  var KEY = "__local", cache = {}, timer = null;
  var sdk = !!(window.sotos && window.parent !== window);
  var flush = function () { if (!sdk) return; clearTimeout(timer); timer = setTimeout(function () { sotos.storage.set(KEY, cache).catch(function () {}); }, 250); };
  var shim = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null; },
    setItem: function (k, v) { cache[String(k)] = String(v); flush(); },
    removeItem: function (k) { delete cache[k]; flush(); },
    clear: function () { cache = {}; flush(); },
    key: function (i) { var ks = Object.keys(cache); return i < ks.length ? ks[i] : null; },
    get length() { return Object.keys(cache).length; },
  };
  // fuera de Sotos (abierta sola en una pestaña) se usa el localStorage normal si existe
  var nativo = null; try { nativo = window.localStorage; nativo.length; } catch (e) { nativo = null; }
  if (sdk || !nativo) { try { Object.defineProperty(window, "localStorage", { value: shim, configurable: true }); } catch (e) {} }
  window.addEventListener("pagehide", function () { if (timer) { clearTimeout(timer); sotos.storage.set(KEY, cache).catch(function () {}); } });

  var cargar = !sdk ? Promise.resolve() : sotos.ready
    .then(function () { return sotos.storage.get(KEY); })
    .then(function (v) {
      if (v && typeof v === "object") { cache = v; return; }
      return sotos.legacyLocal().then(function (old) { if (old && Object.keys(old).length) { cache = old; flush(); } }, function () {});
    })
    .catch(function () {});

  /* ejecuta en orden los scripts de la app (los que esperaban a los datos) */
  window.almacenListo = cargar.then(function () {
    var list = Array.prototype.slice.call(document.querySelectorAll('script[type="text/sotos-despues"]'));
    return list.reduce(function (p, old) {
      return p.then(function () { return new Promise(function (ok) {
        var s = document.createElement("script");
        if (old.dataset.module) s.type = "module";
        if (old.src) { s.src = old.src; s.onload = s.onerror = function () { ok(); }; old.replaceWith(s); }
        else { s.textContent = old.textContent; old.replaceWith(s); ok(); }
      }); });
    }, Promise.resolve()).then(function () {
      // el código que esperaba DOMContentLoaded/load ya se lo perdió: se lo repetimos
      document.dispatchEvent(new Event("DOMContentLoaded")); window.dispatchEvent(new Event("load"));
    });
  });
})();
