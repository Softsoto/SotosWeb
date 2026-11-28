/* ============================================================
   Sotos — clima para el escritorio (widget) con fuentes de uso comercial permitido
   Pronóstico: MET Norway (api.met.no, CC BY 4.0: se cita la fuente y el programa se identifica).
   Ciudades: Nominatim de OpenStreetMap (ODbL), una consulta por segundo como pide su política y sin
   autocompletar (se busca al pulsar Enter). Todo pasa por el servidor con caché y por la red segura.
     GET /api/clima?lat=&lon=      → { temp, code, day, max, min, fuente }
     GET /api/clima/buscar?q=      → { results: [{ name, admin, country, cc, lat, lon }] }
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { fail, json, rateLimit, clientIp } from "./http.mjs";
import { requireUser } from "./auth.mjs";
import { fetchSeguro } from "./red.mjs";

const UA = "Sotos/3.7 (+https://github.com/Softsoto/SotosWeb)";
/* símbolos de MET Norway → códigos WMO que ya entienden los íconos de Sotos */
const BASE = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45, lightrain: 61, rain: 63, heavyrain: 65, lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82,
  lightsleet: 66, sleet: 67, heavysleet: 67, lightsleetshowers: 66, sleetshowers: 67, heavysleetshowers: 67, lightsnow: 71, snow: 73, heavysnow: 75, lightsnowshowers: 85, snowshowers: 85, heavysnowshowers: 86 };
export function metCode(symbol) { const s = String(symbol || "").replace(/_(day|night|polartwilight)$/, ""); if (/thunder/.test(s)) return /heavy/.test(s) ? 99 : 95; return BASE[s] ?? 3; }
export const metIsDay = (symbol) => !/_night$/.test(String(symbol || ""));

const cache = new Map(); // clave → { at, data }
const cached = async (k, ms, fn) => { const h = cache.get(k); if (h && Date.now() - h.at < ms) return h.data; const data = await fn(); cache.set(k, { at: Date.now(), data }); if (cache.size > 500) cache.delete(cache.keys().next().value); return data; };
let lastNominatim = 0;
const get = async (url) => { const r = await fetchSeguro(url, { protocols: ["https:"], headers: { "user-agent": UA, accept: "application/json" }, timeout: 15_000 }); if (!r.ok) throw new Error("El servicio respondió " + r.status); return r.json(); };

export async function handleClima(req, res, parts) {
  // también para invitados (el escritorio sin cuenta muestra el widget): sin sesión, el límite va por IP
  let who; try { who = "u:" + requireUser(req).id; } catch { who = "ip:" + clientIp(req); rateLimit("clima-ip:" + who, 120, 600_000); }
  const q = new URL(req.url, "http://x").searchParams;
  if (parts[0] === "buscar") {
    const text = String(q.get("q") || "").trim().slice(0, 80); if (text.length < 2) return json(res, 200, { results: [] });
    rateLimit("clima-buscar:" + who, 30, 600_000);
    const data = await cached("n:" + text.toLowerCase(), 24 * 3600_000, async () => {
      const wait = 1100 - (Date.now() - lastNominatim); if (wait > 0) await new Promise(r => setTimeout(r, wait)); lastNominatim = Date.now(); // 1 consulta por segundo
      const list = await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=es&featureType=settlement&q=${encodeURIComponent(text)}`);
      return list.map(x => ({ name: x.address?.city || x.address?.town || x.address?.village || x.name, admin: x.address?.state || "", country: x.address?.country || "", cc: x.address?.country_code || "", lat: +(+x.lat).toFixed(4), lon: +(+x.lon).toFixed(4) }));
    }).catch(e => fail(502, e.message));
    return json(res, 200, { results: data, fuente: "© OpenStreetMap (ODbL)" });
  }
  const lat = Number(q.get("lat")), lon = Number(q.get("lon")); if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) fail(400, "Coordenadas no válidas");
  const la = lat.toFixed(2), lo = lon.toFixed(2); // MET pide redondear (mejor caché, menos carga)
  const out = await cached(`m:${la},${lo}`, 30 * 60_000, async () => {
    const d = await get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`);
    const ts = d.properties?.timeseries || []; const now = ts[0]; if (!now) throw new Error("Sin pronóstico");
    const sym = now.data.next_1_hours?.summary?.symbol_code || now.data.next_6_hours?.summary?.symbol_code;
    const next24 = ts.filter(t => new Date(t.time) - new Date(now.time) < 24 * 3600_000).map(t => t.data.instant.details.air_temperature);
    return { temp: now.data.instant.details.air_temperature, code: metCode(sym), day: metIsDay(sym), max: Math.max(...next24), min: Math.min(...next24), fuente: "MET Norway (CC BY 4.0)" };
  }).catch(e => fail(502, e.message));
  return json(res, 200, out);
}
