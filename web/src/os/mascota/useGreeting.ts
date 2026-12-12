/* ============================================================
   Sotos — mascota: saludo de bienvenida
   Se reproduce una sola vez por arranque del escritorio (al cargar la página
   o al agregar el primer widget de la mascota). Un re-render o volver a montar
   el componente no lo repite. Espera a que la pestaña esté visible, se pausa
   si se oculta y no se reproduce con movimiento reducido.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { useCallback, useEffect, useRef, useState } from "react";
import { saludoEn } from "./logica";
import { usePestanaVisible, useMovimientoReducido } from "./visibilidad";

/* Vive mientras la página esté abierta: un arranque del escritorio = un saludo. */
let yaSaludo = false;
export const reiniciarSaludoParaPruebas = () => { yaSaludo = false; };

export type Saludo = {
  /* inclinación extra que lee el bucle del cabello en cada cuadro (sin re-render) */
  inclinacion: { current: number };
  felices: boolean;
  enCurso: boolean;
  saludar: () => void;
  veces: number;
};

export function useGreeting(activo: boolean, alEmpezar?: () => void): Saludo {
  const visible = usePestanaVisible();
  const reducido = useMovimientoReducido();
  const inclinacion = useRef(0);
  const [felices, setFelices] = useState(false);
  const [enCurso, setEnCurso] = useState(false);
  const [veces, setVeces] = useState(0);
  const estado = useRef({ ms: 0, ultimo: 0, raf: 0, felices: false });
  const empezar = useRef(alEmpezar); empezar.current = alEmpezar;

  const terminar = useCallback(() => {
    const s = estado.current;
    cancelAnimationFrame(s.raf); s.raf = 0; inclinacion.current = 0;
    if (s.felices) { s.felices = false; setFelices(false); }
    setEnCurso(false);
  }, []);

  /* Corre la línea de tiempo; el tiempo solo avanza con la pestaña visible (requestAnimationFrame no corre oculta). */
  const correr = useCallback(() => {
    const s = estado.current;
    cancelAnimationFrame(s.raf); s.ms = 0; s.ultimo = 0;
    setEnCurso(true); setVeces(v => v + 1); empezar.current?.();
    const cuadro = (ahora: number) => {
      s.ms += s.ultimo ? Math.min(ahora - s.ultimo, 1000 / 30) : 0; s.ultimo = ahora;
      const e = saludoEn(s.ms);
      inclinacion.current = e.inclinacion;
      if (e.felices !== s.felices) { s.felices = e.felices; setFelices(e.felices); }
      if (e.fin) return terminar();
      s.raf = requestAnimationFrame(cuadro);
    };
    s.raf = requestAnimationFrame(cuadro);
  }, [terminar]);

  /* Saludo automático: una vez por arranque, cuando se pueda ver. */
  useEffect(() => {
    if (!activo || yaSaludo || reducido || !visible) return;
    yaSaludo = true;
    correr();
  }, [activo, reducido, visible, correr]);

  /* Al ocultar la pestaña se retoma donde iba (el tiempo no corre oculta); con movimiento reducido se corta. */
  useEffect(() => { if (!visible) estado.current.ultimo = 0; }, [visible]);
  useEffect(() => { if (reducido || !activo) terminar(); }, [reducido, activo, terminar]);
  useEffect(() => () => { cancelAnimationFrame(estado.current.raf); inclinacion.current = 0; }, []);

  /* Saludo a pedido (página de pruebas). */
  const saludar = useCallback(() => { if (activo && !reducido) correr(); }, [activo, reducido, correr]);

  return { inclinacion, felices, enCurso, saludar, veces };
}
