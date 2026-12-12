/* ============================================================
   Sotos — retrato animado de la mascota
   Capas, de atrás hacia adelante: coletas → base → ojos (recorte del fotograma
   de parpadeo) → flequillo. Todo dentro de un grupo "cabeza" que se inclina.
   Si falta alguna capa, muestra el retrato completo estático del kit.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { CAPAS, OJOS, RESPALDO, MASCARA_OJOS, PIVOTES, type Fotograma } from "./capas";
import { useNaturalBlink } from "./useNaturalBlink";
import { useHairPhysics, type OpcionesCabello } from "./useHairPhysics";
import { useGreeting } from "./useGreeting";
import "./mascota.css";

export type Interaccion = "idle" | "attentive" | "sleepy";

export type PropsMascota = {
  /* lado del cuadro (CSS); la mascota es cuadrada */
  tamano?: number | string;
  parpadeo?: boolean;
  cabello?: boolean;
  headTilt?: number;
  interaccion?: Interaccion;
  /* saludo de bienvenida: una vez por arranque del escritorio */
  saludo?: boolean;
  /* para la página de pruebas */
  congelarCabello?: OpcionesCabello["congelar"];
  forzarOjos?: Fotograma | null;
  className?: string;
  onError?: (capa: string) => void;
};

export type ControlMascota = {
  parpadear: (doble?: boolean) => void;
  empujar: (lado: "izq" | "der" | "ambas", grados?: number) => void;
  saludar: () => void;
  estado: () => Record<string, unknown>;
};

type Capa = keyof typeof CAPAS;

const SotoMascotPortrait = forwardRef<ControlMascota, PropsMascota>(function SotoMascotPortrait(props, ref) {
  const { tamano = 160, parpadeo = true, cabello = true, headTilt = 0, interaccion = "idle", saludo: conSaludo = true,
    congelarCabello = null, forzarOjos = null, className = "", onError } = props;

  const [fallidas, setFallidas] = useState<Capa[]>([]);
  const [respaldoFalla, setRespaldoFalla] = useState(false);
  /* capas ya cargadas: el saludo espera a que se vea la mascota completa */
  const [cargadas, setCargadas] = useState<Capa[]>([]);
  const refs = { coletaIzq: useRef<HTMLImageElement>(null), coletaDer: useRef<HTMLImageElement>(null),
    flequillo: useRef<HTMLImageElement>(null), cabeza: useRef<HTMLDivElement>(null) };
  const refsEstables = useMemo(() => refs, []);

  /* el saludo se apaga en las pruebas congeladas y si falta alguna capa */
  const empujarSaludo = useRef<(l: "ambas", g: number) => void>(() => {});
  /* durante el saludo los ojos alegres tapan al parpadeo al mostrar el fotograma (no hace falta pararlo) */
  const blink = useNaturalBlink({ activo: parpadeo && !forzarOjos, modo: interaccion === "sleepy" ? "sleepy" : "normal" });
  const listas = cargadas.length === Object.keys(CAPAS).length && blink.carga === "listo";
  const saludo = useGreeting(conSaludo && listas && !congelarCabello && !forzarOjos && fallidas.length === 0, () => empujarSaludo.current("ambas", 8));
  const pelo = useHairPhysics(refsEstables, {
    activo: cabello, headTilt, congelar: congelarCabello, inclinacionExtra: saludo.inclinacion,
    ambiente: interaccion === "attentive" ? 1.3 : interaccion === "sleepy" ? 0.5 : 1,
  });

  /* al prestar atención, un pequeño respingo del pelo */
  empujarSaludo.current = pelo.empujar;
  const empujarRef = useRef(pelo.empujar);
  empujarRef.current = pelo.empujar;
  useEffect(() => { if (interaccion === "attentive") empujarRef.current("ambas", 14); }, [interaccion]);

  useImperativeHandle(ref, () => ({
    parpadear: blink.parpadear,
    empujar: pelo.empujar,
    saludar: saludo.saludar,
    estado: () => ({ fotograma: forzarOjos ?? (saludo.felices ? "closed" : blink.fotograma), carga: blink.carga, pausado: blink.pausado, cuenta: blink.cuenta, fallidas,
      saludo: { enCurso: saludo.enCurso, veces: saludo.veces, inclinacion: saludo.inclinacion.current }, ...pelo.angulos() }),
  }), [blink, pelo, fallidas, saludo, forzarOjos]);

  const fallo = (capa: Capa) => () => { setFallidas(f => f.includes(capa) ? f : [...f, capa]); onError?.(capa); };
  const lado = typeof tamano === "number" ? `${tamano}px` : tamano;
  const fotograma: Fotograma = forzarOjos ?? (saludo.felices ? "closed" : blink.fotograma);

  if (fallidas.length) {
    return (
      <div className={"soto-mascota es-respaldo " + className} style={{ width: lado, height: lado }} role="img" aria-label="Mascota de Sotos">
        {respaldoFalla ? <span className="sm-sin">Mascota no disponible</span>
          : <img className="sm-capa" src={RESPALDO} alt="" draggable={false} onError={() => { setRespaldoFalla(true); onError?.("respaldo"); }} />}
      </div>
    );
  }

  const capa = (k: Capa, r?: React.Ref<HTMLImageElement>, origen?: string) => (
    <img ref={r} className={"sm-capa sm-" + k} src={CAPAS[k]} alt="" draggable={false} decoding="async"
      style={origen ? { transformOrigin: origen } : undefined} onError={fallo(k)}
      onLoad={() => setCargadas(c => c.includes(k) ? c : [...c, k])} />
  );

  return (
    <div className={"soto-mascota " + className} style={{ width: lado, height: lado }} role="img" aria-label="Mascota de Sotos"
      data-interaccion={interaccion} data-ojos={fotograma} data-saludo={saludo.enCurso ? "1" : undefined}>
      <div className="sm-escenario">
      <div className="sm-cabeza" ref={refs.cabeza} style={{ transformOrigin: PIVOTES.cabeza }}>
        {capa("coletaIzq", refs.coletaIzq, PIVOTES.coletaIzq)}
        {capa("coletaDer", refs.coletaDer, PIVOTES.coletaDer)}
        {capa("base")}
        {blink.carga !== "error" && (
          <div className="sm-ojos" style={{ WebkitMaskImage: MASCARA_OJOS, maskImage: MASCARA_OJOS }}>
            {(Object.keys(OJOS) as Fotograma[]).map(f => (
              <img key={f} className="sm-capa sm-ojo" src={OJOS[f]} alt="" draggable={false}
                data-visible={f === "open" || f === fotograma ? "1" : "0"} />
            ))}
          </div>
        )}
        {capa("flequillo", refs.flequillo, PIVOTES.flequillo)}
      </div>
      </div>
    </div>
  );
});

export default SotoMascotPortrait;
