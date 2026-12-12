/* ============================================================
   Sotos — mascota: parpadeo natural (Animación 1)
   Fotogramas open → half → closed → half → open, cada 2,6 a 5,8 s,
   a veces doble. Se pausa con la pestaña oculta y con movimiento reducido.
   © 2026 Sebastian Sotomontes
   ============================================================ */
import { useCallback, useEffect, useRef, useState } from "react";
import { OJOS, type Fotograma } from "./capas";
import { esperaParpadeo, pasosParpadeo, tocaDoble, type OpcionesParpadeo } from "./logica";
import { usePestanaVisible, useMovimientoReducido } from "./visibilidad";

export type EstadoCarga = "cargando" | "listo" | "error";

export type OpcionesBlink = OpcionesParpadeo & {
  activo?: boolean;
  /* "sleepy" deja los ojos entornados (fotograma half) mientras dure */
  modo?: "normal" | "sleepy";
};

export type Blink = {
  fotograma: Fotograma;
  carga: EstadoCarga;
  pausado: boolean;
  parpadear: (doble?: boolean) => void;
  cuenta: { simples: number; dobles: number };
};

/* Precarga y decodifica los tres fotogramas antes de usarlos, para que el primer parpadeo no parpadee en blanco. */
function precargar(urls: string[]): Promise<void> {
  return Promise.all(urls.map(u => new Promise<void>((ok, mal) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().catch(() => undefined) : Promise.resolve()).then(() => ok());
    img.onerror = () => mal(new Error("No cargó " + u));
    img.src = u;
  }))).then(() => undefined);
}

export function useNaturalBlink(o: OpcionesBlink = {}): Blink {
  const { activo = true, modo = "normal", minMs, maxMs, probDoble } = o;
  const visible = usePestanaVisible();
  const reducido = useMovimientoReducido();
  const [fotograma, setFotograma] = useState<Fotograma>("open");
  const [carga, setCarga] = useState<EstadoCarga>("cargando");
  const [cuenta, setCuenta] = useState({ simples: 0, dobles: 0 });
  const temporizadores = useRef<number[]>([]);
  const opciones = useRef<OpcionesParpadeo>({});
  opciones.current = { minMs, maxMs, probDoble };

  const pausado = !visible || reducido || !activo || carga !== "listo" || modo === "sleepy";

  const limpiar = useCallback(() => { temporizadores.current.forEach(t => clearTimeout(t)); temporizadores.current = []; }, []);
  const tras = (ms: number, f: () => void) => { temporizadores.current.push(window.setTimeout(f, ms)); };

  useEffect(() => {
    let vivo = true;
    precargar(Object.values(OJOS)).then(() => vivo && setCarga("listo"), () => vivo && setCarga("error"));
    return () => { vivo = false; };
  }, []);

  /* Ejecuta los pasos de un parpadeo y llama a `fin` al terminar. */
  const correr = useCallback((doble: boolean, fin?: () => void) => {
    const pasos = pasosParpadeo(doble);
    let t = 0;
    pasos.forEach(p => { tras(t, () => setFotograma(p.fotograma)); t += p.ms; });
    tras(t, () => { setCuenta(c => doble ? { ...c, dobles: c.dobles + 1 } : { ...c, simples: c.simples + 1 }); fin?.(); });
  }, []);

  /* Ciclo automático: espera aleatoria, parpadeo, y otra vez. Se reinicia al pausar o reanudar. */
  useEffect(() => {
    limpiar();
    if (modo === "sleepy" && carga === "listo" && !reducido) { setFotograma("half"); return; }
    setFotograma("open");
    if (pausado) return;
    const ciclo = () => tras(esperaParpadeo(Math.random, opciones.current), () => correr(tocaDoble(Math.random, opciones.current), ciclo));
    ciclo();
    return limpiar;
  }, [pausado, modo, carga, reducido, correr, limpiar]);

  /* Parpadeo a pedido (pruebas o interacción); no hace nada si está pausado. */
  const parpadear = useCallback((doble = false) => {
    if (pausado) return;
    limpiar();
    correr(doble, () => {
      const ciclo = () => tras(esperaParpadeo(Math.random, opciones.current), () => correr(tocaDoble(Math.random, opciones.current), ciclo));
      ciclo();
    });
  }, [pausado, correr, limpiar]);

  return { fotograma, carga, pausado, parpadear, cuenta };
}
