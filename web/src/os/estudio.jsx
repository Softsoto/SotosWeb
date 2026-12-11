/* ============================================================
   Sotos — Studio: crea tu propio tema
   Colores de la barra, el dock y los paneles; fondo; forma del dock y de los íconos;
   esquinas de las ventanas; letra y sonidos. Se ve en vivo, se guarda en tu cuenta y
   se puede exportar e importar como .json.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React from "react";
import { Ic, toast } from "./ui.jsx";
import { Row, Segmented, WallThumb } from "./apps4.jsx";
import { WALLS, ERA_WALLS, ANIME_WALLS, PHOTO_WALLS } from "./wallpapers.js";
import { SOUND_SCHEMES, playEra, setStudioSound } from "./sonidos.js";
import { STUDIO_DEFAULT, STUDIO_DOCKS, STUDIO_ICONS, cleanStudio, contrast } from "./personalidades.js";
const { useRef } = React;

const FONTS = [["Onest", "Onest"], ["Hanken Grotesk", "Hanken"], ["Space Grotesk", "Space"], ["Lato", "Lato"], ["JetBrains Mono", "Mono"]];
const PRESETS = [
  { name: "Noche", base: "moderno", accent: "#4c8dff", bar: "#0f1830", panel: "#17233d", text: "#e4ebf8", wallpaper: "cielo-estrellas", dock: "float", icons: "squircle", sound: "moderno", font: "Onest", radius: 10 },
  { name: "Bosque", base: "moderno", accent: "#4fae6b", bar: "#13231a", panel: "#1b3124", text: "#e3f1e6", wallpaper: "cafetal", dock: "float", icons: "round", sound: "grafito", font: "Hanken Grotesk", radius: 14 },
  { name: "Arcilla", base: "sotos", accent: "#c4532f", bar: "#f6efe3", panel: "#ece2d0", text: "#2a231c", wallpaper: "paramo", dock: "bar", icons: "squircle", sound: "prado", font: "Space Grotesk", radius: 6 },
  { name: "Tiza", base: "moderno", accent: "#3c6fd8", bar: "#eef1f6", panel: "#e1e6ee", text: "#18202e", wallpaper: "cielo-verano", dock: "rail", icons: "square", sound: "mosaico", font: "Lato", radius: 4 },
];

function Swatch({ label, value, onChange }) {
  return <label className="st-swatch"><input type="color" value={value} onChange={e => onChange(e.target.value)} aria-label={label} />
    <span><b>{label}</b><code>{value}</code></span></label>;
}

export function StudioEditor({ settings, update }) {
  const s = cleanStudio(settings.studio), file = useRef(null);
  const saved = Array.isArray(settings.studioThemes) ? settings.studioThemes.map(cleanStudio) : [];
  const set = (patch) => {
    const next = cleanStudio({ ...s, ...patch });
    update("studio", next);
    if (patch.wallpaper) update("wallpaper", patch.wallpaper);
  };
  const apply = (t) => { const c = cleanStudio(t); update("studio", c); update("wallpaper", c.wallpaper); toast(`Tema «${c.name}» aplicado`, { icon: "palette" }); };
  const save = () => {
    const rest = saved.filter(t => t.name !== s.name);
    if (rest.length >= 8) { toast("Puedes guardar hasta 8 temas: borra uno primero", { error: true }); return; }
    update("studioThemes", [...rest, s]); toast(`Tema «${s.name}» guardado`, { icon: "save" });
  };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ sotosStudio: 1, ...s }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `tema-${s.name.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, "-")}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const importJson = async (f) => {
    if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j || j.sotosStudio !== 1) throw new Error(); apply(j); }
    catch { toast("Ese archivo no es un tema de Studio", { error: true }); }
  };
  const textOk = contrast(s.text, s.bar) >= 4.5 && contrast(s.text, s.panel) >= 4.5;
  const walls = [...ANIME_WALLS, ...WALLS, ...ERA_WALLS, ...PHOTO_WALLS];
  return <div className="st-editor">
    <div className="st-preview" style={{ "--p-bar": s.bar, "--p-panel": s.panel, "--p-text": s.text, "--p-accent": s.accent, "--p-radius": s.radius + "px" }} aria-hidden="true">
      <i className="st-p-bar" /><i className={"st-p-win" + (s.base === "sotos" && settings.theme !== "dark" ? " paper" : "")} /><i className={"st-p-dock " + s.dock}><em /><em /><em /><em /></i>
    </div>
    <Row label="Nombre" desc="Así aparece en tus temas guardados">
      <input className="st-input" value={s.name} maxLength={40} onChange={e => set({ name: e.target.value })} aria-label="Nombre del tema" />
    </Row>
    <Row label="Base" desc="Las ventanas y las apps parten de este estilo">
      <Segmented value={s.base} onChange={v => set({ base: v })} options={[{ v: "moderno", label: "Moderno" }, { v: "sotos", label: "Papel (Sotos)" }]} />
    </Row>
    <div className="st-colors">
      <Swatch label="Acento" value={s.accent} onChange={v => set({ accent: v })} />
      <Swatch label="Barra y dock" value={s.bar} onChange={v => set({ bar: v })} />
      <Swatch label="Paneles" value={s.panel} onChange={v => set({ panel: v })} />
      <Swatch label="Texto" value={s.text} onChange={v => set({ text: v })} />
    </div>
    {!textOk && <div className="st-warn"><Ic name="contrast" size={17} /> El texto casi no se distingue de la barra o los paneles. Prueba un color más claro u oscuro.</div>}
    <Row label="Dock"><Segmented value={s.dock} onChange={v => set({ dock: v })} options={STUDIO_DOCKS.map(([v, label, icon]) => ({ v, label, icon }))} /></Row>
    <Row label="Íconos"><Segmented value={s.icons} onChange={v => set({ icons: v })} options={STUDIO_ICONS.map(([v, label]) => ({ v, label }))} /></Row>
    <Row label="Esquinas de las ventanas" desc={`${s.radius} px`}>
      <input type="range" min="0" max="20" value={s.radius} onChange={e => set({ radius: +e.target.value })} aria-label="Esquinas de las ventanas" />
    </Row>
    <Row label="Letra"><Segmented value={s.font} onChange={v => set({ font: v })} options={FONTS.map(([v, label]) => ({ v, label }))} /></Row>
    <Row label="Sonidos" desc="Al entrar, abrir ventanas y en los avisos">
      <select className="st-input" value={s.sound} onChange={e => { set({ sound: e.target.value }); setStudioSound(e.target.value); playEra(e.target.value, "entrar"); }} aria-label="Sonidos">
        <option value="none">Sin sonidos</option>
        {SOUND_SCHEMES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>
    </Row>
    <div className="wall-group" style={{ marginTop: 16 }}>Fondo</div>
    <div className="wall-grid">{walls.map(w => <WallThumb key={w.id} w={w} on={s.wallpaper === w.id} onPick={() => set({ wallpaper: w.id })} />)}</div>
    {String(settings.wallpaper).startsWith("file:") && s.wallpaper !== settings.wallpaper && <button className="tb-btn" style={{ marginTop: 10 }} onClick={() => set({ wallpaper: settings.wallpaper })}><Ic name="image" /> Usar mi imagen de fondo actual</button>}

    <h3 className="st-h">Para empezar</h3>
    <div className="st-themes">{PRESETS.map(p => <button key={p.name} className="st-theme" onClick={() => apply(p)} style={{ "--t-bar": p.bar, "--t-accent": p.accent, "--t-panel": p.panel }}><i /><span>{p.name}</span></button>)}</div>
    <h3 className="st-h">Mis temas</h3>
    {saved.length ? <div className="st-themes">{saved.map(t => <div key={t.name} className="st-theme mine" style={{ "--t-bar": t.bar, "--t-accent": t.accent, "--t-panel": t.panel }}>
      <button className="st-theme-main" onClick={() => apply(t)}><i /><span>{t.name}</span></button>
      <button className="st-del" title={`Borrar «${t.name}»`} aria-label={`Borrar «${t.name}»`} onClick={() => update("studioThemes", saved.filter(x => x.name !== t.name))}><Ic name="close" size={15} /></button>
    </div>)}</div> : <div className="faint" style={{ fontSize: 13 }}>Todavía no guardaste ningún tema.</div>}
    <div className="st-actions">
      <button className="tb-btn primary" onClick={save}><Ic name="save" /> Guardar «{s.name}»</button>
      <button className="tb-btn" onClick={exportJson}><Ic name="download" /> Exportar</button>
      <button className="tb-btn" onClick={() => file.current?.click()}><Ic name="upload" /> Importar</button>
      <button className="tb-btn" onClick={() => apply(STUDIO_DEFAULT)}><Ic name="restart_alt" /> Restablecer</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { importJson(e.target.files[0]); e.target.value = ""; }} />
    </div>
  </div>;
}
