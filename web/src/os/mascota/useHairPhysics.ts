/* ============================================================
   Sotos — mascota: movimiento del cabello (Animación 2)
   Resortes amortiguados para las dos coletas y el flequillo, movidos con
   requestAnimationFrame y aplicados directo al DOM (sin re-render de React).
   Se detiene con la pestaña oculta y con movimiento reducido.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { AJUSTES, crearResorte, enReposo, limitar, pasoResorte } from "./logica";
import { usePestanaVisible, useMovimientoReducido } from "./visibilidad";

export type RefsCabello = {
  coletaIzq: RefObject<HTMLElement | null>;
  coletaDer: RefObject<HTMLElement | null>;
  flequillo: RefObject<HTMLElement | null>;
  cabeza: RefObject<HTMLElement | null>;
};

export type OpcionesCabello = {
  activo?: boolean;
  /* inclinación de la cabeza en grados (−6 a 6); positivo = hacia la derecha de la imagen */
  headTilt?: number;
  /* 0 = quieto salvo empujones, 1 = vaivén normal */
  ambiente?: number;
  /* inclinación que se suma en cada cuadro sin re-render (la usa el saludo) */
  inclinacionExtra?: { current: number };
  /* para pruebas: congela los ángulos dados y no anima */
  congelar?: { coletaIzq?: number; coletaDer?: number; flequillo?: number } | null;
};

export type Cabello = {
  empujar: (lado: "izq" | "der" | "ambas", grados?: number) => void;
  angulos: () => { coletaIzq: number; coletaDer: number; flequillo: number; inclinacion: number; cuadros: number; corriendo: boolean };
};

export function useHairPhysics(refs: RefsCabello, o: OpcionesCabello = {}): Cabello {
  const { activo = true, headTilt = 0, ambiente = 1, congelar = null, inclinacionExtra } = o;
  const extra = useRef(inclinacionExtra); extra.current = inclinacionExtra;
  const visible = usePestanaVisible();
  const reducido = useMovimientoReducido();

  const r = useRef({
    izq: crearResorte(AJUSTES.coletaIzq.rigidez, AJUSTES.coletaIzq.amortiguacion, AJUSTES.coletaIzq.limite),
    der: crearResorte(AJUSTES.coletaDer.rigidez, AJUSTES.coletaDer.amortiguacion, AJUSTES.coletaDer.limite),
    fle: crearResorte(AJUSTES.flequillo.rigidez, AJUSTES.flequillo.amortiguacion, AJUSTES.flequillo.limite),
    inclinacion: 0, inclinacionPrev: 0, tiempo: 0, cuadros: 0, raf: 0, ultimo: 0,
  });
  const arrancar = useRef<(() => void) | null>(null);
  const objetivoInclinacion = useRef(0);
  objetivoInclinacion.current = limitar(headTilt, AJUSTES.inclinacionMax);
  const ambienteRef = useRef(ambiente);
  ambienteRef.current = ambiente;

  const pintar = useCallback(() => {
    const s = r.current;
    const poner = (ref: RefObject<HTMLElement | null>, v: string) => { if (ref.current) ref.current.style.transform = v; };
    poner(refs.coletaIzq, `rotate(${s.izq.angulo.toFixed(3)}deg)`);
    poner(refs.coletaDer, `rotate(${s.der.angulo.toFixed(3)}deg)`);
    poner(refs.flequillo, `rotate(${s.fle.angulo.toFixed(3)}deg)`);
    poner(refs.cabeza, `rotate(${s.inclinacion.toFixed(3)}deg)`);
  }, [refs]);

  const corre = activo && visible && !reducido && !congelar;

  useEffect(() => {
    const s = r.current;
    arrancar.current = null;
    if (congelar) {
      s.izq.angulo = congelar.coletaIzq ?? 0; s.der.angulo = congelar.coletaDer ?? 0; s.fle.angulo = congelar.flequillo ?? 0;
      s.inclinacion = objetivoInclinacion.current; pintar(); return;
    }
    if (!corre) {
      /* sin animación: todo en reposo, con la inclinación pedida aplicada de una vez */
      s.izq.angulo = s.der.angulo = s.fle.angulo = 0; s.izq.velocidad = s.der.velocidad = s.fle.velocidad = 0;
      s.inclinacion = s.inclinacionPrev = activo ? objetivoInclinacion.current : 0; pintar(); return;
    }
    s.ultimo = 0;
    const cuadro = (ahora: number) => {
      const dt = s.ultimo ? Math.min((ahora - s.ultimo) / 1000, 1 / 30) : 1 / 60;
      s.ultimo = ahora; s.tiempo += dt; s.cuadros++;
      /* la cabeza llega a la inclinación pedida con suavidad (no de golpe) */
      const objetivoCabeza = limitar(objetivoInclinacion.current + (extra.current?.current ?? 0), AJUSTES.inclinacionMax);
      s.inclinacion += (objetivoCabeza - s.inclinacion) * Math.min(1, dt * 6);
      const delta = s.inclinacion - s.inclinacionPrev; s.inclinacionPrev = s.inclinacion;
      /* inercia: al girar la cabeza, el pelo se queda atrás un instante */
      s.izq.velocidad -= delta * AJUSTES.inerciaColetaIzq;
      s.der.velocidad -= delta * AJUSTES.inerciaColetaDer;
      s.fle.velocidad -= delta * AJUSTES.inerciaFlequillo;
      const a = ambienteRef.current, A = AJUSTES.ambiente, t = s.tiempo, tau = Math.PI * 2;
      /* gravedad: con la cabeza inclinada, el pelo tiende a colgar hacia el suelo */
      const objIzq = -s.inclinacion * AJUSTES.gravedadColetas + a * A.coletaIzq[0] * Math.sin(tau * A.coletaIzq[1] * t);
      const objDer = -s.inclinacion * AJUSTES.gravedadColetas + a * A.coletaDer[0] * Math.sin(tau * A.coletaDer[1] * t + 1.7);
      const objFle = -s.inclinacion * AJUSTES.gravedadFlequillo + a * A.flequillo[0] * Math.sin(tau * A.flequillo[1] * t + 0.6);
      pasoResorte(s.izq, objIzq, dt); pasoResorte(s.der, objDer, dt); pasoResorte(s.fle, objFle, dt);
      pintar();
      /* sin vaivén de ambiente y todo quieto: se detiene el bucle hasta el próximo empujón */
      const quieto = a === 0 && enReposo(s.izq, objIzq) && enReposo(s.der, objDer) && enReposo(s.fle, objFle)
        && Math.abs(objetivoCabeza - s.inclinacion) < 0.01;
      s.raf = quieto ? 0 : requestAnimationFrame(cuadro);
    };
    arrancar.current = () => { if (!s.raf) { s.ultimo = 0; s.raf = requestAnimationFrame(cuadro); } };
    arrancar.current();
    return () => { cancelAnimationFrame(s.raf); s.raf = 0; arrancar.current = null; };
  }, [corre, congelar, activo, pintar, headTilt, ambiente]);

  const empujar = useCallback((lado: "izq" | "der" | "ambas", grados = 30) => {
    const s = r.current;
    if (!corre) return;
    if (lado !== "der") s.izq.velocidad += grados;
    if (lado !== "izq") s.der.velocidad -= grados;
    s.fle.velocidad += grados * 0.04;
    arrancar.current?.(); /* por si el bucle se había dormido en reposo */
  }, [corre]);

  const angulos = useCallback(() => {
    const s = r.current;
    return { coletaIzq: s.izq.angulo, coletaDer: s.der.angulo, flequillo: s.fle.angulo, inclinacion: s.inclinacion, cuadros: s.cuadros, corriendo: s.raf !== 0 };
  }, []);

  return { empujar, angulos };
}
