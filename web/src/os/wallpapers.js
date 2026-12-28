/* ============================================================
   Sotos OS — fondos ilustrados (serigrafía de paisajes colombianos)
   © 2026 Sebastian Sotomontes

   Cada fondo se dibuja por código en un <canvas>, a la resolución de
   la pantalla: capas planas de tinta con un leve desfase de registro,
   tramado de puntos en el cielo y grano de papel. Sin imágenes externas.
   ============================================================ */

export const WALLS = [
  { id: "paramo",  name: "Páramo",    hint: "Amanecer entre frailejones" },
  { id: "cerros",  name: "Cerros",    hint: "La ciudad al pie de la montaña" },
  { id: "cafetal", name: "Cafetal",   hint: "Lomas verdes y palmas de cera" },
  { id: "cano",    name: "Caño",      hint: "El río de los cinco colores" },
  { id: "tatacoa", name: "Tatacoa",   hint: "Noche despejada en el desierto" },
  { id: "caribe",  name: "Caribe",    hint: "Mediodía frente al mar" },
  { id: "papel",   name: "Papel",     hint: "Liso, con la marca de Sotos" },
  { id: "tinta",   name: "Tinta",     hint: "Oscuro, para el tema nocturno" },
  { id: "noche",   name: "Noche",     hint: "Estrellas sobre la laguna" },
];
/* fondos de los temas de época (arte propio, dibujado por código) */
export const ERA_WALLS = [
  { id: "era-prado",    name: "Prado",    hint: "Colina verde y cielo de verano" },
  { id: "era-cristal",  name: "Cristal",  hint: "Cintas de luz sobre la noche" },
  { id: "era-vidrio",   name: "Vidrio",   hint: "Haces de luz turquesa" },
  { id: "era-mosaico",  name: "Mosaico",  hint: "Facetas de color" },
  { id: "era-aluminio", name: "Aluminio", hint: "Montañas al atardecer" },
  { id: "era-nucleo",   name: "Núcleo",   hint: "Núcleo verde sobre una rejilla" },
  { id: "era-circuito", name: "Circuito", hint: "Rejilla de luz y estelas" },
];

/* fondos de cielo con nubes de algodón, atardeceres y noches (estilo de fondo de animación, arte propio por código) */
export const ANIME_WALLS = [
  { id: "cielo-verano",    name: "Verano",       hint: "Nubes altas sobre el potrero" },
  { id: "cielo-atardecer", name: "Arrebol",      hint: "Nubes encendidas sobre la ciudad" },
  { id: "cielo-ciudad",    name: "Ciudad",       hint: "Ventanas encendidas de noche" },
  { id: "cielo-estrellas", name: "Estrellas",    hint: "Vía láctea sobre la loma" },
  { id: "cielo-nubes",     name: "Mar de nubes", hint: "Amanecer por encima de las nubes" },
];

/* Fotos (licencia CC0, Wikimedia Commons), en web/public/fondos; las nuevas en 4K (3840 px). Combinan con el tema Grafito,
   que las pasa a blanco y negro. Autor y enlace se muestran en Ajustes como crédito. */
const C = "https://commons.wikimedia.org/wiki/File:";
export const PHOTO_WALLS = [
  { id: "foto-usaquen", file: "usaquen",       name: "Bogotá",         hint: "La ciudad desde Usaquén",            author: "Alejandro Turola", link: C + "Panor%C3%A1mica_de_Usaquen,_Bogot%C3%A1_D.C.jpg" },
  { id: "foto-centro",  file: "centro-bogota", name: "Centro",         hint: "Bogotá desde el Ricaurte",           author: "Apphiron",         link: C + "Centro_de_Bogota_desde_el_Ricaurte.jpg" },
  { id: "foto-cable",   file: "cable-bogota",  name: "TransMiCable",   hint: "Ciudad Bolívar desde el cable",      author: "Mussi Katz",       link: C + "Cablecar_in_Bogot%C3%A1_(52421535060).jpg" },
  { id: "foto-cielo",   file: "cielo-bogota",  name: "Atardecer",      hint: "El cielo sobre Bogotá",              author: "Cristian Baron",   link: C + "El_cielo_del_atardecer_sobre_Bogot%C3%A1,_Colombia,_2015,_por_Cristian_Baron_(Unsplash).jpg" },
  { id: "foto-cocora",  file: "cocora",        name: "Cocora",         hint: "Palmas de cera al anochecer",        author: "Deivid Sáenz",     link: C + "Valle_Del_Cocora_silhouette_(Unsplash).jpg" },
  { id: "foto-salento", file: "salento",       name: "Salento",        hint: "Camino entre montañas del Quindío",  author: "Maifiredragon",    link: C + "Salento_tierra_quindiense.jpg" },
  // 4K (3840 px), arte propio de Sotos: ondas de capas suaves (el principal de Moderno)
  { id: "foto-ondas", file: "ondas", name: "Ondas", hint: "Capas de azul con luz de la mañana" },
  { id: "foto-ondas-noche", file: "ondas-noche", name: "Ondas de noche", hint: "Las mismas ondas en azul profundo" },
  { id: "foto-laguna", file: "laguna", name: "Laguna", hint: "Ondas del turquesa al azul petróleo" },
  // 4K (3840 px), CC0 de Wikimedia Commons
  { id: "foto-paramo-frailejones", file: "paramo-frailejones", name: "Páramo", hint: "Frailejones en la niebla", author: "SergioM01", link: C + "Paisaje_de_Frailejones.jpg" },
  { id: "foto-tatacoa-roja", file: "tatacoa-roja", name: "Tatacoa", hint: "El desierto rojo del Huila", author: "CesarRincon", link: C + "Paisaje_del_Desierto_de_La_Tatacoa_en_el_Huila_Colombia.jpg" },
  { id: "foto-tatacoa-gris", file: "tatacoa-gris", name: "Desierto gris", hint: "Cárcavas de la Tatacoa", author: "Cathetovar", link: C + "Formaciones_rocosas_del_desierto_gris_de_la_Tatacoa.jpg" },
  { id: "foto-tatacoa-bosque", file: "tatacoa-bosque", name: "Bosque seco", hint: "Cactus y cerros de la Tatacoa", author: "Mfrancoavellaneda", link: C + "Paisaje_bosque_seco_tropical_Tatacoa.jpg" },
  { id: "foto-nevado-ruiz", file: "nevado-ruiz", name: "Nevado del Ruiz", hint: "Parque Nacional Los Nevados", author: "Tomas Arciniegas", link: C + "Paisaje_del_Nevado_del_Ruiz%2C_Parque_Nacional_Natural_Los_Nevados.jpg" },
  { id: "foto-tayrona", file: "tayrona", name: "Tayrona", hint: "Playa del Caribe colombiano", author: "Faby4521", link: C + "Playa_parque_nacional_Tayrona.jpg" },
  { id: "foto-andes-azules", file: "andes-azules", name: "Andes azules", hint: "Cordillera al atardecer", author: "Miguel A. Amutio", link: C + "Blue_Andes_(Unsplash).jpg" },
  { id: "foto-valle-andino", file: "valle-andino", name: "Valle andino", hint: "Montañas y nubes bajas", author: "Anna Goncharova", link: C + "Mountain_valley_in_the_Andes_(Unsplash).jpg" },
  { id: "foto-annapurna", file: "annapurna", name: "Cordillera", hint: "Cumbres nevadas en panorámica", author: "Ali", link: C + "Snowy_Annapurna_Range_-_panorama.jpg" },
  { id: "foto-valle-san-juan", file: "valle-san-juan", name: "Valle verde", hint: "Montañas y bosque", author: "Wilfredo Rodríguez (Wilfredor)", link: C + "San_Juan_Valley.jpg" },
  { id: "foto-llanura-messara", file: "llanura-messara", name: "Llanura", hint: "Campos al pie de la sierra", author: "Jebulon", link: C + "Mount_Ida_chain_Messara_plain_from_Phaistos_Crete_Greece.jpg" },
  { id: "foto-bahia-murlough", file: "bahia-murlough", name: "Bahía", hint: "Acantilados verdes sobre el mar", author: "Salvatore", link: C + "Murlough_bay_(48770060832).jpg" },
  { id: "foto-cayo-atardecer", file: "cayo-atardecer", name: "Cayo", hint: "Veleros al atardecer", author: "Julian", link: C + "Sunset_Key_and_Sailboats%2C_Florida%2C_2025.jpg" },
  { id: "foto-via-lactea-costa", file: "via-lactea-costa", name: "Vía Láctea", hint: "Estrellas sobre la costa", author: "Robson Hatsukami Morgan", link: C + "Milky_Way_Big_Sur_(Unsplash).jpg" },
  { id: "foto-via-lactea-lago", file: "via-lactea-lago", name: "Lago de noche", hint: "La galaxia sobre el agua", author: "Paul", link: C + "Moke_Lake_-_Milky_Way.jpg" },
  { id: "foto-aurora-lofoten", file: "aurora-lofoten", name: "Aurora", hint: "Luces del norte en el fiordo", author: "Johannes Groll", link: C + "Lofoten%2C_Norway_(Unsplash).jpg" },
  { id: "foto-aurora-nieve", file: "aurora-nieve", name: "Aurora en la nieve", hint: "Bosque nevado bajo la aurora", author: "Vincent Guth", link: C + "Aurora_borealis_over_Lapland_(Unsplash).jpg" },
  { id: "foto-aurora-bosque", file: "aurora-bosque", name: "Aurora verde", hint: "Pinos bajo la aurora", author: "Vincent Guth", link: C + "Polar_lights_over_dark_trees_(Unsplash).jpg" },
  // 4K (3840 px), paisajes de noche libres de Wikimedia Commons: rotan solos en el demo
  { id: "foto-noche-luna-dunas", file: "noche-luna-dunas", name: "Luna llena", hint: "Luna sobre la sierra y las dunas", author: "NPS / Great Sand Dunes", lic: "Dominio público", link: C + "Beaver_Moon_over_the_Dunes_and_Mt_Zwischen_(54144865454).jpg" },
  { id: "foto-noche-desierto-estrellado", file: "noche-desierto-estrellado", name: "Desierto estrellado", hint: "Cielo azul de noche sobre las dunas", author: "Jared Evans", lic: "CC0", link: C + "Clear_Desert_Night_Sky_(Unsplash).jpg" },
  { id: "foto-noche-montanas-azules", file: "noche-montanas-azules", name: "Montañas azules", hint: "Cumbres nevadas a la hora azul", author: "Janusz Sobolewski", lic: "CC BY 2.0", link: C + "Crazy_Mountains,_Montana_(31907528007).jpg" },
  { id: "foto-noche-crepusculo", file: "noche-crepusculo", name: "Crepúsculo", hint: "Nubes al caer la tarde", author: "BLM Oregon and Washington", lic: "CC BY 2.0", link: C + "Dusk_(11519145815).jpg" },
  { id: "foto-noche-dunas-anochecer", file: "noche-dunas-anochecer", name: "Dunas al anochecer", hint: "Arena y arbustos en el valle", author: "Z3lvs", lic: "CC0", link: C + "Dusk_over_the_sand_and_scattered_shrubs,_Mesquite_Flat_Sand_Dunes,_Death_Valley_National_Park.jpg" },
  { id: "foto-noche-dunas-luz", file: "noche-dunas-luz", name: "Dunas con luz", hint: "Rayos de sol sobre la arena", author: "BLM Utah", lic: "Dominio público", link: C + "LSRA_Dunes_Landscape_(49991871846).jpg" },
  { id: "foto-noche-dunas-noche", file: "noche-dunas-noche", name: "Dunas de noche", hint: "Curvas de arena bajo las estrellas", author: "NPS / Great Sand Dunes", lic: "Dominio público", link: C + "Mars_Over_Dunes_(49179272651).jpg" },
  { id: "foto-noche-pirineos", file: "noche-pirineos", name: "Pirineos", hint: "Montaña nevada a la hora azul", author: "Krzysztof Golik", lic: "CC BY-SA 4.0", link: C + "Pyrenees_in_Andorra_(10).jpg" },
  { id: "foto-noche-rio-atardecer", file: "noche-rio-atardecer", name: "Río al atardecer", hint: "Nubes encendidas sobre el agua", author: "Luke Price", lic: "CC BY 2.0", link: C + "Sand_Dunes,_Dusk_(8335106890).jpg" },
  { id: "foto-noche-dunas-costa", file: "noche-dunas-costa", name: "Dunas de la costa", hint: "Siluetas al final del día", author: "Sergei Gussev", lic: "CC BY 2.0", link: C + "Sunset_over_the_sand_dunes_in_the_Parque_Natural_do_Litoral_Norte_near_Esposende,_Braga,_Portugal,_January_2024_(53523488756).jpg" },
  { id: "foto-noche-hora-azul", file: "noche-hora-azul", name: "Hora azul", hint: "Franja rosada bajo las estrellas", author: "P. Horálek / ESO", lic: "CC BY 4.0", link: C + "The_blue_hour_(potw1853a).jpg" },
];
/* colección que rota sola (Ajustes → Fondo → Cambiar solo) */
export const NIGHT_WALLS = PHOTO_WALLS.filter(p => p.id.startsWith("foto-noche-")).map(p => p.id);
const photoOf = (id) => PHOTO_WALLS.find(p => p.id === id);
const photoSrc = (p, small) => `${import.meta.env.BASE_URL}fondos/${p.file}${small ? "-mini" : ""}.jpg`;

/* ---------------- utilidades de dibujo ---------------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))); return "#" + c.map(v => v.toString(16).padStart(2, "0")).join(""); };

function makeKit(g, W, H, rand) {
  const u = Math.min(W, H) / 1000; // unidad relativa
  const kit = {
    u, W, H, rand,
    // capa con desfase de registro: primero una copia más oscura corrida, luego el color
    print(pathFn, color, off = 1) {
      g.save(); g.translate(3 * u * off, 2 * u * off); g.fillStyle = shade(color, -0.28); g.globalAlpha = 0.55; pathFn(); g.fill(); g.restore();
      g.fillStyle = color; pathFn(); g.fill();
    },
    ridge(baseY, amp, waves, rough, color, off) {
      const pts = []; const ph = rand() * 10, ph2 = rand() * 10;
      for (let x = -20; x <= W + 20; x += Math.max(6, 10 * u)) {
        const t = x / W;
        const y = baseY - amp * (0.55 * Math.sin(t * waves * Math.PI + ph) + 0.3 * Math.sin(t * waves * 2.3 * Math.PI + ph2) + 0.15 * Math.sin(t * waves * 5.1 * Math.PI)) - (rand() - 0.5) * rough;
        pts.push([x, y]);
      }
      kit.print(() => { g.beginPath(); g.moveTo(-20, H + 20); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W + 20, H + 20); g.closePath(); }, color, off);
      return (x) => { const i = Math.max(0, Math.min(pts.length - 1, Math.round((x + 20) / Math.max(6, 10 * u)))); return pts[i][1]; };
    },
    // cielo plano + tramado de puntos que crece hacia el horizonte
    halftone(top, bottom, dot, from = 0, to = 0.7) {
      g.fillStyle = top; g.fillRect(0, 0, W, H);
      const lg = g.createLinearGradient(0, H * from, 0, H * to); lg.addColorStop(0, top); lg.addColorStop(1, bottom);
      g.fillStyle = lg; g.fillRect(0, H * from, W, H);
      const s = 14 * u; g.fillStyle = dot;
      g.save(); g.translate(W / 2, H / 2); g.rotate(0.26); g.translate(-W, -H);
      for (let y = 0; y < H * 2; y += s) for (let x = 0; x < W * 2; x += s) {
        // posición real en pantalla para graduar el tamaño
        const sy = (y - H) * Math.cos(0.26) + (x - W) * Math.sin(0.26) + H / 2;
        const k = Math.max(0, Math.min(1, (sy / H - from) / (to - from)));
        const r = s * 0.42 * k * k; if (r < 0.4) continue;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    },
    sun(x, y, r, color, rings) {
      kit.print(() => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }, color);
      if (rings) { g.strokeStyle = shade(color, -0.12); g.lineWidth = 3 * u; for (let k = 1; k <= rings; k++) { g.beginPath(); g.arc(x, y, r * (1 - k * 0.18), 0, Math.PI * 2); g.stroke(); } }
    },
    stars(n, color, maxY) { g.fillStyle = color; for (let i = 0; i < n; i++) { const r = rand() < 0.08 ? 2.4 * u : 1.2 * u; g.globalAlpha = 0.4 + rand() * 0.6; g.beginPath(); g.arc(rand() * W, rand() * H * maxY, r, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; },
    // frailejón: tallo grueso y roseta de hojas
    // frailejón: tronco grueso y lanudo (hojas secas pegadas) + roseta de hojas en punta hacia arriba
    frailejon(x, groundY, h, stem, leaf) {
      const w = h * 0.2, top = groundY - h * 0.78;
      kit.print(() => {
        g.beginPath(); g.moveTo(x - w * 0.55, groundY);
        for (let y = groundY; y > top; y -= h * 0.05) g.lineTo(x - w * (0.5 + 0.12 * Math.sin(y * 0.9)) - (rand() * w * 0.12), y);
        g.lineTo(x - w * 0.62, top); g.lineTo(x + w * 0.62, top);
        for (let y = top; y < groundY; y += h * 0.05) g.lineTo(x + w * (0.5 + 0.12 * Math.cos(y * 0.8)) + (rand() * w * 0.12), y);
        g.lineTo(x + w * 0.55, groundY); g.closePath();
      }, stem);
      // vetas del tronco
      g.strokeStyle = shade(stem, -0.35); g.lineWidth = Math.max(1, h * 0.008);
      for (let y = groundY - h * 0.06; y > top + h * 0.04; y -= h * 0.06) { g.beginPath(); g.moveTo(x - w * 0.4, y); g.quadraticCurveTo(x, y + h * 0.03, x + w * 0.4, y); g.stroke(); }
      const cx = x, cy = top + h * 0.02, R = h * 0.3;
      const rosette = () => {
        g.beginPath();
        for (let i = 0; i < 26; i++) {
          const a = Math.PI * (1.05 + (i / 25) * 0.9) + (rand() - 0.5) * 0.12; // abanico hacia arriba
          const L = R * (0.7 + rand() * 0.45), wd = R * 0.09;
          const tx = cx + Math.cos(a) * L, ty = cy + Math.sin(a) * L * 0.95;
          const nx = -Math.sin(a) * wd, ny = Math.cos(a) * wd;
          g.moveTo(cx + nx, cy + ny); g.quadraticCurveTo((cx + tx) / 2 + nx * 1.6, (cy + ty) / 2 + ny * 1.6, tx, ty);
          g.quadraticCurveTo((cx + tx) / 2 - nx * 1.6, (cy + ty) / 2 - ny * 1.6, cx - nx, cy - ny); g.closePath();
        }
        g.ellipse(cx, cy, R * 0.32, R * 0.16, 0, 0, Math.PI * 2);
      };
      kit.print(rosette, leaf);
      // flores amarillas en algunos
      if (rand() < 0.45) { g.strokeStyle = shade(leaf, -0.3); g.lineWidth = Math.max(1, h * 0.01); for (let i = 0; i < 3; i++) { const fx = cx + (i - 1) * R * 0.35, fy = cy - R * (1.05 + rand() * 0.25); g.beginPath(); g.moveTo(cx + (i - 1) * R * 0.1, cy - R * 0.2); g.lineTo(fx, fy); g.stroke(); g.fillStyle = "#e9b93a"; g.beginPath(); g.arc(fx, fy, R * 0.07, 0, Math.PI * 2); g.fill(); } }
    },
    // palma de cera: tronco muy alto y corona
    palm(x, groundY, h, trunk, fronds) {
      const w = h * 0.018;
      kit.print(() => { g.beginPath(); g.moveTo(x - w, groundY); g.lineTo(x - w * 0.7, groundY - h); g.lineTo(x + w * 0.7, groundY - h); g.lineTo(x + w, groundY); g.closePath(); }, trunk);
      const cy = groundY - h;
      g.strokeStyle = fronds; g.lineCap = "round"; g.lineWidth = Math.max(2, h * 0.012);
      for (let i = 0; i < 11; i++) { const a = -Math.PI + (i / 10) * Math.PI; const L = h * (0.16 + 0.06 * Math.sin(i * 1.7)); g.beginPath(); g.moveTo(x, cy); g.quadraticCurveTo(x + Math.cos(a) * L * 0.7, cy + Math.sin(a) * L * 0.7 - L * 0.1, x + Math.cos(a) * L, cy + Math.sin(a) * L * 0.4 + L * 0.35); g.stroke(); }
    },
    cactus(x, groundY, h, color) {
      const w = h * 0.16;
      kit.print(() => {
        g.beginPath(); g.roundRect(x - w / 2, groundY - h, w, h, w / 2);
        g.roundRect(x - w * 1.7, groundY - h * 0.62, w * 0.75, h * 0.32, w * 0.37); g.rect(x - w * 1.7, groundY - h * 0.42, w * 1.3, w * 0.6);
        g.roundRect(x + w * 0.95, groundY - h * 0.78, w * 0.75, h * 0.36, w * 0.37); g.rect(x + w * 0.3, groundY - h * 0.5, w * 1.3, w * 0.6);
      }, color);
    },
    // grano de papel encima de todo
    grain(alpha = 0.09) {
      const t = document.createElement("canvas"); t.width = t.height = 220; const tg = t.getContext("2d"); const id = tg.createImageData(220, 220);
      for (let i = 0; i < id.data.length; i += 4) { const v = rand() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      tg.putImageData(id, 0, 0);
      g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = "overlay"; g.fillStyle = g.createPattern(t, "repeat"); g.fillRect(0, 0, W, H); g.restore();
      // fibras sueltas
      g.save(); g.globalAlpha = alpha * 0.6; g.strokeStyle = "#ffffff"; g.lineWidth = 0.6 * u;
      for (let i = 0; i < 120; i++) { const x = rand() * W, y = rand() * H, l = (6 + rand() * 18) * u, a = rand() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      g.restore();
    },
  };
  return kit;
}

/* ---------------- escenas ---------------- */
const SCENES = {
  paramo(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#f2c27b", "#e88f62", "#f7d9a4", 0.05, 0.62);
    k.sun(W * 0.72, H * 0.36, 90 * u, "#fbe6b3", 2);
    k.ridge(H * 0.5, 70 * u, 3, 10 * u, "#7d6fa3", 0.6);
    k.ridge(H * 0.58, 60 * u, 4, 12 * u, "#5a5689", 0.8);
    // banda de niebla
    // niebla ondulada en dos pasadas
    [[0.6, 0.45, 26], [0.635, 0.3, 18]].forEach(([y0, a, th]) => { g.fillStyle = `rgba(251,236,214,${a})`; g.beginPath(); g.moveTo(-20, H * y0); for (let x = -20; x <= W + 20; x += 30 * u) g.lineTo(x, H * y0 + Math.sin(x / (120 * u)) * 6 * u); for (let x = W + 20; x >= -20; x -= 30 * u) g.lineTo(x, H * y0 + th * u + Math.sin(x / (90 * u) + 1) * 7 * u); g.closePath(); g.fill(); });
    const near = k.ridge(H * 0.72, 40 * u, 2.5, 8 * u, "#6f7b46");
    k.ridge(H * 0.86, 25 * u, 3, 6 * u, "#4f5a31");
    // fila lejana sobre la loma y fila cercana, más grande, abajo
    for (let i = 0; i < 12; i++) { const x = W * (0.03 + i * 0.085 + (rand() - 0.5) * 0.03); k.frailejon(x, near(x) + 10 * u, 95 * u * (0.75 + rand() * 0.5), "#6a5642", "#a3ad78"); }
    for (let i = 0; i < 6; i++) { const x = W * (0.06 + i * 0.18 + (rand() - 0.5) * 0.05); k.frailejon(x, H * 0.99, 260 * u * (0.8 + rand() * 0.35), "#4a3a2b", "#bcc596"); }
  },
  cerros(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#2f4f7a", "#d9714a", "#e79a6c", 0.0, 0.7);
    k.sun(W * 0.24, H * 0.5, 70 * u, "#f5c26b", 0);
    const top = k.ridge(H * 0.48, 110 * u, 1.6, 6 * u, "#3a3756", 0.8);
    // capilla en la cima
    const cx = W * 0.58, cy = top(cx);
    k.print(() => { g.beginPath(); g.rect(cx - 22 * u, cy - 34 * u, 44 * u, 36 * u); g.moveTo(cx - 26 * u, cy - 34 * u); g.lineTo(cx, cy - 58 * u); g.lineTo(cx + 26 * u, cy - 34 * u); g.rect(cx - 5 * u, cy - 76 * u, 10 * u, 20 * u); }, "#2a2840");
    k.ridge(H * 0.64, 40 * u, 3, 8 * u, "#2c2a44");
    // ciudad
    const base = H * 0.78;
    for (let x = 0; x < W; x += (28 + rand() * 40) * u) {
      const w = (24 + rand() * 36) * u, h = (40 + rand() * 170) * u;
      k.print(() => { g.beginPath(); g.rect(x, base - h, w, h + H); }, rand() < 0.5 ? "#1f1d33" : "#26243c", 0.4);
      g.fillStyle = "#f2c477"; for (let wy = base - h + 10 * u; wy < base - 6 * u; wy += 14 * u) for (let wx = x + 5 * u; wx < x + w - 6 * u; wx += 10 * u) if (rand() < 0.32) g.fillRect(wx, wy, 4 * u, 6 * u);
    }
    k.print(() => { g.beginPath(); g.rect(0, base, W, H); }, "#1a1829");
  },
  cafetal(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#cfe3e0", "#f3e3b8", "#ffffff", 0.0, 0.5);
    k.ridge(H * 0.42, 50 * u, 2.2, 6 * u, "#9fb9a8", 0.5);
    const mid = k.ridge(H * 0.55, 60 * u, 2.8, 8 * u, "#6d9a5a", 0.7);
    const front = k.ridge(H * 0.72, 55 * u, 2, 8 * u, "#4f7a3a");
    // surcos de café
    g.strokeStyle = "#3d6430"; g.lineWidth = 5 * u; g.setLineDash([9 * u, 7 * u]);
    for (let r = 0; r < 9; r++) { g.beginPath(); for (let x = 0; x <= W; x += 20 * u) { const y = front(x) + 30 * u + r * 34 * u + Math.sin(x / W * 6 + r) * 8 * u; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.setLineDash([]);
    k.palm(W * 0.18, mid(W * 0.18) + 30 * u, 380 * u, "#7a6a55", "#46703a");
    k.palm(W * 0.26, mid(W * 0.26) + 40 * u, 300 * u, "#7a6a55", "#46703a");
    k.palm(W * 0.83, front(W * 0.83) + 20 * u, 470 * u, "#5f5240", "#2f5a2c");
    // casa campesina
    const hx = W * 0.6, hy = mid(W * 0.6) + 8 * u;
    k.print(() => { g.beginPath(); g.rect(hx, hy - 38 * u, 70 * u, 40 * u); }, "#f4efe4", 0.5);
    k.print(() => { g.beginPath(); g.moveTo(hx - 8 * u, hy - 36 * u); g.lineTo(hx + 35 * u, hy - 62 * u); g.lineTo(hx + 78 * u, hy - 36 * u); g.closePath(); }, "#c4532f", 0.5);
  },
  cano(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#bfe1e6", "#e9f1d6", "#ffffff", 0, 0.4);
    k.ridge(H * 0.3, 40 * u, 3, 8 * u, "#2f6b4a", 0.6);
    k.ridge(H * 0.36, 30 * u, 5, 10 * u, "#24563b", 0.6);
    // río serpenteante en bandas
    const bands = ["#d8362f", "#f07a3a", "#f2c443", "#2e7d6b", "#1f3f6e", "#c22a5a"];
    for (let i = 0; i < 26; i++) {
      const y = H * 0.38 + i * (H * 0.64 / 26);
      const col = bands[(i + (rand() < 0.3 ? 1 : 0)) % bands.length];
      k.print(() => { g.beginPath(); g.moveTo(-20, y); for (let x = -20; x <= W + 20; x += 24 * u) g.lineTo(x, y + Math.sin(x / W * 7 + i * 0.6) * 14 * u + (rand() - 0.5) * 6 * u); g.lineTo(W + 20, y + 40 * u); g.lineTo(-20, y + 40 * u); g.closePath(); }, col, 0.4);
    }
    // piedras
    for (let i = 0; i < 14; i++) { const x = rand() * W, y = H * (0.45 + rand() * 0.5), r = (18 + rand() * 40) * u; k.print(() => { g.beginPath(); g.ellipse(x, y, r * 1.4, r * 0.7, 0, 0, Math.PI * 2); }, rand() < 0.5 ? "#c9b48a" : "#a8936a"); }
  },
  tatacoa(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#0f1a3a", "#3b3a72", "#1b2a55", 0, 0.75);
    k.stars(520, "#f5ecd6", 0.7);
    k.sun(W * 0.8, H * 0.2, 46 * u, "#f3e6c4", 0);
    g.fillStyle = "#0f1a3a"; g.beginPath(); g.arc(W * 0.8 + 18 * u, H * 0.2 - 8 * u, 40 * u, 0, Math.PI * 2); g.fill();
    k.ridge(H * 0.66, 50 * u, 6, 26 * u, "#8a3f2c", 0.8);
    k.ridge(H * 0.74, 40 * u, 9, 30 * u, "#a8502f", 0.8);
    const ground = k.ridge(H * 0.86, 18 * u, 3, 10 * u, "#6e2f22");
    [0.12, 0.3, 0.55, 0.7, 0.9].forEach((p, i) => k.cactus(W * p, ground(W * p) + 30 * u, (i % 2 ? 150 : 230) * u, "#2c3b2a"));
  },
  caribe(g, k) {
    const { W, H, u, rand } = k;
    k.halftone("#7cc4d8", "#f6e2a8", "#ffffff", 0.05, 0.55);
    k.sun(W * 0.5, H * 0.46, 150 * u, "#f6b84a", 3);
    // mar en bandas
    ["#1f6f8b", "#2a86a0", "#3aa0b0", "#63b8b9"].forEach((c, i) => {
      const y = H * (0.55 + i * 0.07);
      k.print(() => { g.beginPath(); g.moveTo(-20, y); for (let x = -20; x <= W + 20; x += 18 * u) g.lineTo(x, y + Math.sin(x / (40 * u) + i) * 5 * u); g.lineTo(W + 20, H); g.lineTo(-20, H); g.closePath(); }, c, 0.5);
    });
    k.print(() => { g.beginPath(); g.moveTo(-20, H * 0.86); g.quadraticCurveTo(W * 0.5, H * 0.8, W + 20, H * 0.9); g.lineTo(W + 20, H + 20); g.lineTo(-20, H + 20); g.closePath(); }, "#ecd39a");
    // palmeras inclinadas
    const lean = (x, h, dir) => { g.save(); g.translate(x, H * 0.92); g.rotate(dir * 0.22); k.palm(0, 0, h, "#7a5a3a", "#2f6b3a"); g.restore(); };
    lean(W * 0.08, 420 * u, 1); lean(W * 0.92, 360 * u, -1);
  },
  papel(g, k) {
    const { W, H, u } = k;
    g.fillStyle = "#efe7d8"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(31,29,26,.06)"; g.lineWidth = 1;
    for (let x = 0; x < W; x += 40 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 40 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    k.sun(W * 0.82, H * 0.74, 210 * u, "#c4532f", 0);
    k.sun(W * 0.82, H * 0.74, 140 * u, "#d9a441", 0);
  },
  /* ---------- épocas ---------- */
  "era-prado"(g, k) {
    const { W, H, u } = k; const lin = (y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
    g.fillStyle = lin(0, H * 0.7, [[0, "#1d5fd0"], [0.55, "#5d9be8"], [1, "#b9dcf6"]]); g.fillRect(0, 0, W, H);
    // nubes: grupos de círculos suaves
    g.save(); g.filter = `blur(${6 * u}px)`; g.fillStyle = "rgba(255,255,255,.86)";
    const cloud = (x, y, s) => { for (const [dx, dy, r] of [[0, 0, 60], [55, -18, 50], [105, 2, 58], [160, -6, 44], [-50, 8, 40], [60, 22, 52]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill(); } };
    cloud(W * 0.18, H * 0.2, 1.4 * u); cloud(W * 0.66, H * 0.12, 1.1 * u); cloud(W * 0.86, H * 0.32, 0.8 * u); cloud(W * 0.42, H * 0.36, 0.7 * u); g.restore();
    // colina del fondo
    g.fillStyle = lin(H * 0.55, H, [[0, "#5e9b3a"], [1, "#3f7a25"]]);
    g.beginPath(); g.moveTo(-10, H * 0.72); g.bezierCurveTo(W * 0.3, H * 0.58, W * 0.55, H * 0.62, W + 10, H * 0.7); g.lineTo(W + 10, H); g.lineTo(-10, H); g.fill();
    // colina principal, más clara arriba a la izquierda
    const gr = g.createRadialGradient(W * 0.32, H * 0.62, 20 * u, W * 0.4, H * 0.9, W * 0.7); gr.addColorStop(0, "#9fd25a"); gr.addColorStop(0.45, "#5fa52c"); gr.addColorStop(1, "#2f6a17");
    g.fillStyle = gr; g.beginPath(); g.moveTo(-10, H * 0.82); g.bezierCurveTo(W * 0.18, H * 0.6, W * 0.62, H * 0.6, W + 10, H * 0.86); g.lineTo(W + 10, H + 10); g.lineTo(-10, H + 10); g.fill();
    // brillo de pasto
    g.strokeStyle = "rgba(220,245,160,.10)"; g.lineWidth = 1.2 * u;
    for (let i = 0; i < 900; i++) { const x = k.rand() * W, y = H * 0.7 + k.rand() * H * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (k.rand() - 0.5) * 6 * u, y - 10 * u * k.rand()); g.stroke(); }
  },
  "era-cristal"(g, k) {
    const { W, H, u } = k; const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#04121a"); bg.addColorStop(0.6, "#082833"); bg.addColorStop(1, "#04161b"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = "lighter";
    const ribbon = (y, amp, col, width, phase) => { for (let s = 0; s < 26; s++) { g.strokeStyle = col.replace("A", (0.035 * (1 - s / 26)).toFixed(3)); g.lineWidth = width * (1 - s / 30) * u; g.beginPath();
      for (let x = -50; x <= W + 50; x += 20 * u) { const yy = y + Math.sin(x / W * Math.PI * 2 + phase + s * 0.05) * amp + Math.sin(x / W * 7 + phase) * amp * 0.25 + s * 3 * u; x === -50 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); } };
    ribbon(H * 0.46, 110 * u, "rgba(90,230,190,A)", 9, 0.4); ribbon(H * 0.58, 80 * u, "rgba(60,190,230,A)", 7, 1.9); ribbon(H * 0.36, 60 * u, "rgba(170,240,140,A)", 5, 3.1);
    g.fillStyle = "rgba(200,255,240,.5)"; for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(k.rand() * W, H * 0.25 + k.rand() * H * 0.55, k.rand() * 1.6 * u, 0, Math.PI * 2); g.fill(); }
    g.restore();
  },
  "era-vidrio"(g, k) {
    const { W, H, u } = k; const bg = g.createRadialGradient(W * 0.5, H * 0.62, 10, W * 0.5, H * 0.62, Math.max(W, H) * 0.8); bg.addColorStop(0, "#7fe3f2"); bg.addColorStop(0.35, "#1f9bc2"); bg.addColorStop(1, "#06425f"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (i - 6.5) * 0.17 + (k.rand() - 0.5) * 0.06, w = 0.025 + k.rand() * 0.04, L = Math.max(W, H) * 1.2;
      g.fillStyle = `rgba(255,255,255,${(0.025 + k.rand() * 0.04).toFixed(3)})`; g.beginPath(); g.moveTo(W * 0.5, H * 0.66); g.lineTo(W * 0.5 + Math.cos(a - w) * L, H * 0.66 + Math.sin(a - w) * L); g.lineTo(W * 0.5 + Math.cos(a + w) * L, H * 0.66 + Math.sin(a + w) * L); g.fill(); }
    for (let i = 0; i < 40; i++) { const r = (8 + k.rand() * 50) * u, x = k.rand() * W, y = k.rand() * H; const b = g.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, "rgba(255,255,255,.10)"); b.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  },
  "era-mosaico"(g, k) {
    const { W, H, u } = k; g.fillStyle = "#1f5f4b"; g.fillRect(0, 0, W, H);
    const cols = ["#246c55", "#1b5443", "#2b7a60", "#174a3b", "#2f8468", "#20614d"];
    const pts = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) pts.push([W * 0.38 + i * W * 0.05 + (k.rand() - 0.5) * W * 0.03, j * H * 0.13 + (k.rand() - 0.5) * H * 0.05]);
    for (let i = 0; i < 13; i++) for (let j = 0; j < 8; j++) { const p = (a, b) => pts[a * 9 + b]; const A = p(i, j), B = p(i + 1, j), C = p(i, j + 1), D = p(i + 1, j + 1);
      for (const tri of [[A, B, C], [B, D, C]]) { g.fillStyle = cols[Math.floor(k.rand() * cols.length)]; g.globalAlpha = Math.min(1, 0.25 + (i / 13) * 0.9); g.beginPath(); g.moveTo(...tri[0]); g.lineTo(...tri[1]); g.lineTo(...tri[2]); g.fill(); } }
    g.globalAlpha = 1;
  },
  /* suelo de rejilla en perspectiva (Núcleo y Circuito) */
  "era-nucleo"(g, k) {
    const { W, H, u } = k, hz = H * 0.62, cx = W * 0.5, cy = H * 0.34, R = Math.min(W, H) * 0.17;
    g.fillStyle = "#020402"; g.fillRect(0, 0, W, H);
    // estrellas
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(220,255,200,${(0.1 + k.rand() * 0.6).toFixed(2)})`; g.fillRect(k.rand() * W, k.rand() * hz, k.rand() < 0.1 ? 2 * u : 1, k.rand() < 0.1 ? 2 * u : 1); }
    g.save(); g.globalCompositeOperation = "lighter";
    // gran resplandor verde detrás del núcleo y sobre el horizonte
    const glow = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, Math.max(W, H) * 0.7); glow.addColorStop(0, "rgba(150,240,40,.55)"); glow.addColorStop(0.25, "rgba(70,160,13,.32)"); glow.addColorStop(1, "rgba(20,60,5,0)"); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const hzGlow = g.createLinearGradient(0, hz - 90 * u, 0, hz + 40 * u); hzGlow.addColorStop(0, "rgba(120,220,30,0)"); hzGlow.addColorStop(0.7, "rgba(160,250,60,.45)"); hzGlow.addColorStop(1, "rgba(120,220,30,0)"); g.fillStyle = hzGlow; g.fillRect(0, hz - 90 * u, W, 130 * u);
    // suelo de rejilla en perspectiva
    g.strokeStyle = "rgba(150,240,60,.55)"; g.lineWidth = 1.4 * u;
    for (let i = -24; i <= 24; i++) { g.beginPath(); g.moveTo(cx + i * 6 * u, hz); g.lineTo(cx + i * W * 0.14, H); g.stroke(); }
    for (let j = 1; j < 22; j++) { const y = hz + (H - hz) * Math.pow(j / 21, 2.2); g.globalAlpha = 0.25 + j / 30; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1;
    // el núcleo: esfera de gel con anillo metálico
    g.restore();
    const ring = g.createLinearGradient(cx, cy - R * 1.3, cx, cy + R * 1.3); ring.addColorStop(0, "#e8e6ea"); ring.addColorStop(0.45, "#6f6e72"); ring.addColorStop(0.55, "#2a2a2a"); ring.addColorStop(1, "#9a999a");
    g.fillStyle = ring; g.beginPath(); g.arc(cx, cy, R * 1.28, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#0b0b0b"; g.beginPath(); g.arc(cx, cy, R * 1.08, 0, Math.PI * 2); g.fill();
    const core = g.createRadialGradient(cx, cy + R * 0.45, R * 0.05, cx, cy, R); core.addColorStop(0, "#f3f0bd"); core.addColorStop(0.3, "#d1fd59"); core.addColorStop(0.65, "#47a10d"); core.addColorStop(1, "#163f03");
    g.fillStyle = core; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(cx, cy - R * 0.55, R * 0.6, R * 0.28, 0, 0, Math.PI * 2); g.fill();
  },
  "era-circuito"(g, k) {
    const { W, H, u } = k, hz = H * 0.5, cx = W * 0.5;
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, "#000000"); sky.addColorStop(1, "#04121a"); g.fillStyle = sky; g.fillRect(0, 0, W, hz);
    g.fillStyle = "#010406"; g.fillRect(0, hz, W, H - hz);
    // montañas en contorno sobre el horizonte
    g.strokeStyle = "rgba(25,211,255,.35)"; g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(0, hz); let y = hz;
    for (let x = 0; x <= W; x += 30 * u) { y = hz - Math.abs(Math.sin(x * 0.006) * 70 * u + Math.sin(x * 0.017) * 30 * u) - k.rand() * 10 * u; g.lineTo(x, y); } g.lineTo(W, hz); g.stroke();
    g.save(); g.globalCompositeOperation = "lighter";
    const line = g.createLinearGradient(0, hz - 40 * u, 0, hz + 40 * u); line.addColorStop(0, "rgba(25,211,255,0)"); line.addColorStop(0.5, "rgba(95,230,255,.7)"); line.addColorStop(1, "rgba(25,211,255,0)"); g.fillStyle = line; g.fillRect(0, hz - 40 * u, W, 80 * u);
    // rejilla del suelo
    g.strokeStyle = "rgba(25,211,255,.5)"; g.lineWidth = 1.2 * u;
    for (let i = -30; i <= 30; i++) { g.beginPath(); g.moveTo(cx + i * 4 * u, hz); g.lineTo(cx + i * W * 0.12, H); g.stroke(); }
    for (let j = 1; j < 26; j++) { const yy = hz + (H - hz) * Math.pow(j / 25, 2.4); g.globalAlpha = 0.2 + j / 32; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); }
    g.globalAlpha = 1;
    // estelas de luz que giran en ángulo recto (cian y naranja)
    const trail = (pts, col) => { for (const [w, a] of [[10, 0.08], [5, 0.18], [2, 0.9]]) { g.strokeStyle = col.replace("A", a); g.lineWidth = w * u; g.lineJoin = "miter"; g.beginPath(); pts.forEach(([x, yy], i) => i ? g.lineTo(x * W, yy * H) : g.moveTo(x * W, yy * H)); g.stroke(); } };
    trail([[0, 0.82], [0.3, 0.82], [0.3, 0.66], [0.58, 0.66], [0.58, 0.74], [0.8, 0.74]], "rgba(95,230,255,A)");
    trail([[1, 0.9], [0.72, 0.9], [0.72, 0.6], [0.46, 0.6], [0.46, 0.56]], "rgba(255,150,40,A)");
    g.restore();
  },  "era-aluminio"(g, k) {
    const { W, H, u } = k; const sky = g.createLinearGradient(0, 0, 0, H * 0.75); sky.addColorStop(0, "#14263f"); sky.addColorStop(0.45, "#3e5a78"); sky.addColorStop(0.8, "#d98a5c"); sky.addColorStop(1, "#f2c48d"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const ridge = (base, amp, col, seed) => { g.fillStyle = col; g.beginPath(); g.moveTo(-10, H); let y = base;
      for (let x = -10; x <= W + 20; x += 18 * u) { y += (Math.sin(x * 0.004 + seed) + Math.sin(x * 0.011 + seed * 2)) * amp * 0.06 + (k.rand() - 0.5) * amp * 0.08; y = Math.max(base - amp, Math.min(base + amp * 0.4, y)); g.lineTo(x, y); } g.lineTo(W + 20, H); g.fill(); };
    ridge(H * 0.62, 150 * u, "#5d6f86", 1); ridge(H * 0.7, 120 * u, "#3f5068", 4); ridge(H * 0.8, 90 * u, "#29374b", 7); ridge(H * 0.9, 60 * u, "#1a2433", 9);
    g.fillStyle = "rgba(255,226,180,.08)"; g.fillRect(0, H * 0.55, W, H * 0.2);
  },
  noche(g, k) {
    const { W, H, u, rand } = k, hz = H * 0.66;
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, "#05070c"); sky.addColorStop(0.7, "#0b1220"); sky.addColorStop(1, "#16243a");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // vía láctea: banda tenue de puntos en diagonal
    for (let i = 0; i < 1600; i++) { const t = rand(), x = t * W, y = H * (0.08 + t * 0.32) + (rand() - 0.5) * H * 0.22 * (0.4 + rand());
      g.fillStyle = `rgba(214,226,245,${(0.06 + rand() * 0.28).toFixed(2)})`; g.fillRect(x, y, u * (rand() < 0.1 ? 1.6 : 0.9), u * (rand() < 0.1 ? 1.6 : 0.9)); }
    k.stars(700, "#e6edf8", 0.66);
    // montañas en silueta, de la lejana a la cercana
    const far = k.ridge(hz - 10 * u, 120 * u, 2.6, 14 * u, "#111a29", 0.3);
    k.ridge(hz + 4 * u, 70 * u, 4.2, 18 * u, "#0b111c", 0.3);
    // ladera oscura a la derecha con bosque
    g.fillStyle = "#070a10"; g.beginPath(); g.moveTo(W * 0.52, hz); g.quadraticCurveTo(W * 0.78, H * 0.3, W + 20, H * 0.18); g.lineTo(W + 20, hz); g.closePath(); g.fill();
    for (let x = W * 0.55; x < W; x += 7 * u) { const h = (10 + rand() * 18) * u; g.beginPath(); g.moveTo(x - 4 * u, hz); g.lineTo(x, hz - h); g.lineTo(x + 4 * u, hz); g.fill(); }
    // laguna: reflejo del cielo y luces de la orilla
    const lake = g.createLinearGradient(0, hz, 0, H); lake.addColorStop(0, "#0e1726"); lake.addColorStop(1, "#04060a");
    g.fillStyle = lake; g.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 260; i++) { const x = rand() * W, y = hz + rand() * (H - hz); g.fillStyle = `rgba(200,215,240,${(0.04 + rand() * 0.12).toFixed(2)})`; g.fillRect(x, y, (8 + rand() * 40) * u, 0.8 * u); }
    for (let x = W * 0.6; x < W * 0.92; x += (14 + rand() * 30) * u) { g.fillStyle = "rgba(240,214,150,.85)"; g.fillRect(x, hz - 2 * u, 3 * u, 2 * u);
      g.fillStyle = "rgba(240,214,150,.18)"; g.fillRect(x, hz + 2 * u, 3 * u, (20 + rand() * 50) * u); }
    void far;
  },
  tinta(g, k) {
    const { W, H, u } = k;
    g.fillStyle = "#1c1b19"; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(241,235,224,.05)";
    for (let y = 0; y < H; y += 22 * u) for (let x = (y / (22 * u)) % 2 ? 11 * u : 0; x < W; x += 22 * u) { g.beginPath(); g.arc(x, y, 1.6 * u, 0, Math.PI * 2); g.fill(); }
    k.sun(W * 0.18, H * 0.28, 160 * u, "#2a2825", 0);
    k.sun(W * 0.18, H * 0.28, 100 * u, "#c4532f", 0);
  },
};

/* ---------------- cielos (fondos de animación) ---------------- */
const sky = (g, W, H, stops, to = 1) => { const s = g.createLinearGradient(0, 0, 0, H * to); stops.forEach(([o, c]) => s.addColorStop(o, c)); g.fillStyle = s; g.fillRect(0, 0, W, H); };
/** cúmulo: bolas de algodón con cara iluminada arriba, sombra abajo y, si se pide, borde encendido por debajo */
function cumulus(g, k, x, y, w, h, { lit, shade, rim, n, below }) {
  const { rand, u } = k, puffs = [];
  const count = n || Math.min(70, Math.round(16 + w / (26 * u)));
  for (let i = 0; i < count; i++) {
    const t = rand() * 2 - 1, dome = 1 - t * t, r = h * (0.16 + rand() * 0.2) * (0.55 + dome * 0.7);
    puffs.push([x + t * w * 0.42, y - r * 0.7 - dome * h * 0.6 * (0.4 + rand() * 0.6), r]);
  }
  // base: bolitas pequeñas casi alineadas, para que el fondo sea plano pero no recto
  for (let i = 0, m = Math.max(4, Math.ceil(w * 0.9 / (h * 0.2))); i < m; i++) { const t = (i / (m - 1)) * 2 - 1, r = h * (0.1 + rand() * 0.07) * (1 - Math.abs(t) * 0.35); puffs.push([x + t * w * 0.44, y - r - rand() * h * 0.02, r, 1]); }
  puffs.sort((a, b) => a[1] - b[1]); // de arriba abajo: cada bolita de abajo tapa la sombra de la de arriba y se notan los bultos
  const path = () => { g.beginPath(); for (const [px, py, r] of puffs) { g.moveTo(px + r, py); g.arc(px, py, r, 0, Math.PI * 2); } g.roundRect(x - w * 0.45, y - h * 0.16, w * 0.9, h * 0.16, h * 0.08); g.moveTo(x + w * 0.38, y - h * 0.3); g.ellipse(x, y - h * 0.3, w * 0.38, h * 0.28, 0, 0, Math.PI * 2); };
  g.fillStyle = shade; path(); g.fill();
  g.save(); path(); g.clip();
  if (below) { // atardecer: luz cálida de abajo, borde de arriba en sombra
    g.fillStyle = lit; g.fillRect(x - w, y - h * 1.4, w * 2, h * 1.5);
    const tg = g.createLinearGradient(0, y - h * 1.05, 0, y - h * 0.35); tg.addColorStop(0, shade + "d9"); tg.addColorStop(1, shade + "00"); g.fillStyle = tg; g.fillRect(x - w, y - h * 1.05, w * 2, h * 0.7); g.fillStyle = shade + "d9"; g.fillRect(x - w, y - h * 1.6, w * 2, h * 0.55);
  } else for (const [px, py, r, base] of puffs) {
    g.fillStyle = shade; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    if (base) continue; // la base queda en sombra: fondo plano y oscuro, como en los cúmulos de verdad
    g.fillStyle = lit; g.beginPath(); g.arc(px - r * 0.08, py - r * 0.2, r * 0.86, 0, Math.PI * 2); g.fill();
  }
  if (!below) { const lg = g.createLinearGradient(0, y - h * 0.34, 0, y); lg.addColorStop(0, shade + "00"); lg.addColorStop(0.6, shade + "66"); lg.addColorStop(1, shade + "cc");
  g.fillStyle = lg; g.fillRect(x - w, y - h * 0.34, w * 2, h * 0.34); }
  if (rim) { const rg = g.createLinearGradient(0, y - h * 0.3, 0, y); rg.addColorStop(0, rim + "00"); rg.addColorStop(1, rim + "b3"); g.fillStyle = rg; g.fillRect(x - w, y - h * 0.3, w * 2, h * 0.3); }
  g.restore();
}
/** cirros: trazos largos y finos */
function cirrus(g, k, n, top, bottom, color) {
  const { W, H, u, rand } = k; g.save(); g.fillStyle = color;
  for (let i = 0; i < n; i++) { const x = rand() * W, y = H * (top + rand() * (bottom - top)), l = (120 + rand() * 260) * u, th = (2 + rand() * 5) * u;
    g.globalAlpha = 0.25 + rand() * 0.35; g.beginPath(); g.ellipse(x, y, l, th, -0.06 + rand() * 0.04, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function skyline(g, k, base, minH, maxH, wMin, wMax, color, win, p) {
  const { W, u, rand } = k; let x = -10 * u;
  while (x < W) {
    const w = (wMin + rand() * (wMax - wMin)) * u, h = (minH + rand() * (maxH - minH)) * u;
    g.fillStyle = color; g.fillRect(x, base - h, w, h + 2);
    if (rand() < 0.25) g.fillRect(x + w * 0.3, base - h - 8 * u, w * 0.4, 8 * u); // cuarto de máquinas
    if (win) for (let wy = base - h + 6 * u; wy < base - 6 * u; wy += 9 * u) for (let wx = x + 4 * u; wx < x + w - 6 * u; wx += 8 * u)
      if (rand() < p) { g.fillStyle = win[Math.floor(rand() * win.length)]; g.fillRect(wx, wy, 4 * u, 5 * u); }
    x += w + rand() * 6 * u;
  }
}
Object.assign(SCENES, {
  "cielo-verano"(g, k) {
    const { W, H, u, rand } = k;
    sky(g, W, H, [[0, "#1554c4"], [0.45, "#3d8be6"], [0.78, "#9fcdf4"], [1, "#d8ecfb"]], 0.78);
    cirrus(g, k, 10, 0.04, 0.22, "#ffffff");
    cumulus(g, k, W * 0.66, H * 0.66, W * 0.42, H * 0.46, { lit: "#ffffff", shade: "#b4c4e6" });
    cumulus(g, k, W * 0.2, H * 0.58, W * 0.22, H * 0.16, { lit: "#ffffff", shade: "#c2d0ec" });
    cumulus(g, k, W * 0.97, H * 0.5, W * 0.2, H * 0.14, { lit: "#ffffff", shade: "#c2d0ec" });
    g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(W * 0.08, H * 0.2); g.lineTo(W * 0.36, H * 0.08); g.stroke(); // estela de avión
    k.ridge(H * 0.76, 22 * u, 3, 6 * u, "#2f7a45", 0.4); // árboles lejanos
    const field = k.ridge(H * 0.82, 16 * u, 1.6, 2 * u, "#58ad3e", 0.5);
    g.fillStyle = "#7cc653"; for (let i = 0; i < 500; i++) { const x = rand() * W, y = field(x) + rand() * (H - field(x)); g.fillRect(x, y, 1.4 * u, (6 + rand() * 10) * u); }
    // postes de luz y cables
    const pole = (x, h) => { g.fillStyle = "#24303f"; g.fillRect(x - 3 * u, H - h, 6 * u, h); g.fillRect(x - 36 * u, H - h + 18 * u, 72 * u, 5 * u); g.fillRect(x - 26 * u, H - h + 40 * u, 52 * u, 4 * u); return [x, H - h + 18 * u]; };
    const a = pole(W * 0.2, H * 0.62), b = pole(W * 0.83, H * 0.5);
    g.strokeStyle = "#24303f"; g.lineWidth = 1.6 * u;
    for (const d of [-32, -12, 12, 32]) { g.beginPath(); g.moveTo(-10, a[1] + 60 * u); g.quadraticCurveTo(a[0] * 0.5, a[1] + 90 * u, a[0] + d * u, a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + 70 * u, b[0] + d * u, b[1]); g.quadraticCurveTo((b[0] + W) / 2, b[1] + 50 * u, W + 10, b[1] + 30 * u); g.stroke(); }
  },
  "cielo-atardecer"(g, k) {
    const { W, H, u, rand } = k, hz = H * 0.8;
    sky(g, W, H, [[0, "#272a6e"], [0.3, "#6a4b9c"], [0.55, "#d9708e"], [0.78, "#ffad6a"], [1, "#ffd994"]], 0.82);
    const sx = W * 0.7, sy = hz - 30 * u, halo = g.createRadialGradient(sx, sy, 0, sx, sy, 260 * u);
    halo.addColorStop(0, "rgba(255,236,190,.55)"); halo.addColorStop(1, "rgba(255,236,190,0)"); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff3d2"; g.beginPath(); g.arc(sx, sy, 46 * u, 0, Math.PI * 2); g.fill();
    cirrus(g, k, 14, 0.06, 0.3, "#f2a7b8");
    cumulus(g, k, W * 0.26, H * 0.46, W * 0.44, H * 0.28, { lit: "#ffb98f", shade: "#76528f", rim: "#ffd59c", below: true });
    cumulus(g, k, W * 0.8, H * 0.3, W * 0.34, H * 0.18, { lit: "#f3a99c", shade: "#664c8c", rim: "#ffcf9c", below: true });
    cumulus(g, k, W * 0.52, H * 0.66, W * 0.7, H * 0.15, { lit: "#ffc58f", shade: "#87598f", rim: "#ffe0a8", n: 34, below: true });
    k.ridge(hz, 60 * u, 2.2, 8 * u, "#4a3466", 0.3);
    skyline(g, k, H * 0.9, 30, 140, 26, 60, "#2e2148", ["#ffcf7a", "#ffe3a8"], 0.12);
    g.fillStyle = "#1c1430"; g.fillRect(0, H * 0.9, W, H * 0.1);
    // baranda del puente en primer plano
    g.fillRect(0, H * 0.93, W, 5 * u); for (let x = 0; x < W; x += 34 * u) g.fillRect(x, H * 0.93, 4 * u, H * 0.07);
    void rand;
  },
  "cielo-ciudad"(g, k) {
    const { W, H, u, rand } = k;
    sky(g, W, H, [[0, "#070b26"], [0.5, "#1d1c55"], [0.8, "#4a2f74"], [1, "#7a4a86"]], 0.85);
    k.stars(260, "#dfe6ff", 0.5);
    // luna creciente (recortada en un lienzo aparte)
    const mc = document.createElement("canvas"); mc.width = mc.height = Math.ceil(140 * u); const mg = mc.getContext("2d"), m = mc.width / 2;
    mg.fillStyle = "#fff4d6"; mg.beginPath(); mg.arc(m, m, m * 0.72, 0, Math.PI * 2); mg.fill();
    mg.globalCompositeOperation = "destination-out"; mg.beginPath(); mg.arc(m + m * 0.36, m - m * 0.18, m * 0.66, 0, Math.PI * 2); mg.fill();
    g.drawImage(mc, W * 0.16, H * 0.12);
    cirrus(g, k, 8, 0.2, 0.42, "#8a78c4");
    skyline(g, k, H * 0.86, 120, 330, 40, 90, "#2b2660", ["#7f8fd6", "#c7b6ff"], 0.08);
    skyline(g, k, H * 0.92, 80, 250, 50, 110, "#1a1840", ["#ffd27a", "#ffe9b0", "#9fd3ff"], 0.22);
    // torre con luz de aviso
    const tx = W * 0.72; g.fillStyle = "#14122f"; g.beginPath(); g.moveTo(tx - 22 * u, H * 0.92); g.lineTo(tx, H * 0.3); g.lineTo(tx + 22 * u, H * 0.92); g.fill();
    g.fillRect(tx - 1.5 * u, H * 0.22, 3 * u, H * 0.08); g.fillStyle = "#ff5a4e"; g.beginPath(); g.arc(tx, H * 0.22, 3.5 * u, 0, Math.PI * 2); g.fill();
    skyline(g, k, H + 2, 40, 120, 70, 160, "#0c0b22", ["#ffcf80", "#ffe7b8"], 0.3);
    // azotea en primer plano con tanque de agua
    g.fillStyle = "#07061a"; g.fillRect(0, H * 0.94, W, H * 0.06);
    const wx = W * 0.08; g.fillRect(wx, H * 0.86, 70 * u, 40 * u); for (const d of [6, 30, 54]) g.fillRect(wx + d * u, H * 0.86 + 40 * u, 5 * u, H * 0.08);
    void rand;
  },
  "cielo-estrellas"(g, k) {
    const { W, H, u, rand } = k;
    sky(g, W, H, [[0, "#040818"], [0.55, "#0e1d48"], [1, "#22427c"]], 0.9);
    // vía láctea: velos de color y polvo de estrellas en diagonal
    for (let i = 0; i < 26; i++) { const t = rand(), x = t * W, y = H * (0.62 - t * 0.5) + (rand() - 0.5) * H * 0.12, r = (60 + rand() * 120) * u;
      const v = g.createRadialGradient(x, y, 0, x, y, r), c = ["120,90,200", "70,150,200", "200,120,180"][i % 3];
      v.addColorStop(0, `rgba(${c},.16)`); v.addColorStop(1, `rgba(${c},0)`); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 2600; i++) { const t = rand(), x = t * W, y = H * (0.62 - t * 0.5) + (rand() - 0.5) * H * 0.22 * (0.3 + rand());
      g.fillStyle = `rgba(230,236,255,${(0.1 + rand() * 0.5).toFixed(2)})`; g.fillRect(x, y, u, u); }
    k.stars(900, "#ffffff", 0.85);
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.2 * u; // destellos en cruz
    for (let i = 0; i < 14; i++) { const x = rand() * W, y = rand() * H * 0.7, l = (5 + rand() * 7) * u; g.beginPath(); g.moveTo(x - l, y); g.lineTo(x + l, y); g.moveTo(x, y - l); g.lineTo(x, y + l); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = W * (0.2 + rand() * 0.6), y = H * (0.08 + rand() * 0.3), l = (90 + rand() * 120) * u; // estrellas fugaces
      const s = g.createLinearGradient(x, y, x - l, y - l * 0.4); s.addColorStop(0, "rgba(255,255,255,.9)"); s.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = s; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l, y - l * 0.4); g.stroke(); }
    const hill = k.ridge(H * 0.86, 50 * u, 1.3, 3 * u, "#070b17", 0);
    // árbol solo y casita con la ventana encendida
    const tx = W * 0.26, ty = hill(tx); g.fillStyle = "#070b17"; g.fillRect(tx - 4 * u, ty - 90 * u, 8 * u, 92 * u);
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(tx + (rand() - 0.5) * 90 * u, ty - 100 * u - rand() * 60 * u, (24 + rand() * 18) * u, 0, Math.PI * 2); g.fill(); }
    const hx = W * 0.68, hy = hill(hx); g.fillRect(hx, hy - 34 * u, 58 * u, 36 * u); g.beginPath(); g.moveTo(hx - 8 * u, hy - 34 * u); g.lineTo(hx + 29 * u, hy - 60 * u); g.lineTo(hx + 66 * u, hy - 34 * u); g.fill();
    g.fillStyle = "#ffcf7a"; g.fillRect(hx + 12 * u, hy - 24 * u, 12 * u, 10 * u);
    g.fillStyle = "#070b17"; for (let x = 0; x < W; x += 3 * u) { const h = (6 + rand() * 16) * u; g.fillRect(x, hill(x) - h, 1.2 * u, h); } // pasto alto
  },
  "cielo-nubes"(g, k) {
    const { W, H, u } = k;
    sky(g, W, H, [[0, "#7fa9e6"], [0.4, "#b9c9ee"], [0.68, "#f6d2c6"], [1, "#ffe6c4"]], 0.75);
    const sx = W * 0.32, sy = H * 0.6, halo = g.createRadialGradient(sx, sy, 0, sx, sy, 320 * u);
    halo.addColorStop(0, "rgba(255,244,220,.7)"); halo.addColorStop(1, "rgba(255,244,220,0)"); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(sx, sy, 38 * u, 0, Math.PI * 2); g.fill();
    cirrus(g, k, 12, 0.05, 0.35, "#ffffff");
    // cumbre que asoma
    g.fillStyle = "#8a90b4"; g.beginPath(); g.moveTo(W * 0.62, H * 0.72); g.lineTo(W * 0.78, H * 0.36); g.lineTo(W * 0.83, H * 0.42); g.lineTo(W * 0.96, H * 0.72); g.fill();
    g.fillStyle = "#f4f1fa"; g.beginPath(); g.moveTo(W * 0.74, H * 0.45); g.lineTo(W * 0.78, H * 0.36); g.lineTo(W * 0.83, H * 0.42); g.lineTo(W * 0.8, H * 0.47); g.lineTo(W * 0.77, H * 0.44); g.fill();
    // mar de nubes en filas, de la lejana a la cercana
    for (let r = 0; r < 4; r++) { const y = H * (0.7 + r * 0.1), h = H * (0.08 + r * 0.05);
      for (let x = -0.1; x < 1.1; x += 0.22 - r * 0.02) cumulus(g, k, W * (x + (r % 2) * 0.1), y, W * (0.3 + r * 0.06), h, { lit: "#fff7ee", shade: ["#cdbfdc", "#c3b4d6", "#b8a8cf", "#ab9cc6"][r], n: 22 }); }
    void u;
  },
});
/* ---------------- render + caché ---------------- */
const cache = new Map();
export function renderWall(id, w, h) {
  const scene = SCENES[id] || SCENES.paramo;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  const rand = rng([...id].reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7));
  const k = makeKit(g, w, h, rand);
  scene(g, k);
  if (!id.startsWith("era-") && !id.startsWith("cielo-")) k.grain(id === "tinta" || id === "noche" ? 0.05 : 0.1); else if (id.startsWith("cielo-")) k.grain(0.035); // las épocas sin grano de papel
  return c;
}
/** URL (blob) del fondo a la resolución de la pantalla, cacheada */
export async function wallUrl(id, w = Math.min(2560, Math.round(screen.width * (window.devicePixelRatio || 1))), h = Math.round(w * screen.height / screen.width)) {
  const ph = photoOf(id); if (ph) return photoSrc(ph, w <= 600);
  const key = `${id}@${w}x${h}`;
  if (cache.has(key)) return cache.get(key);
  const p = new Promise(res => { const c = renderWall(id, w, h); c.toBlob(b => res(URL.createObjectURL(b)), "image/jpeg", 0.9); });
  cache.set(key, p); return p;
}
export const isWall = (id) => WALLS.some(w => w.id === id) || ERA_WALLS.some(w => w.id === id) || ANIME_WALLS.some(w => w.id === id) || !!photoOf(id);
