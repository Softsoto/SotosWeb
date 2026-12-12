/* Sotos — mascota: pestaña visible y "movimiento reducido" del sistema, como hooks. © 2026 Sebastian Sotomontes */
import { useEffect, useState } from "react";

export function usePestanaVisible(): boolean {
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  useEffect(() => {
    const cambio = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", cambio);
    return () => document.removeEventListener("visibilitychange", cambio);
  }, []);
  return visible;
}

export function useMovimientoReducido(): boolean {
  const consulta = "(prefers-reduced-motion: reduce)";
  const [reducido, setReducido] = useState(() => typeof matchMedia !== "undefined" && matchMedia(consulta).matches);
  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const m = matchMedia(consulta);
    const cambio = () => setReducido(m.matches);
    m.addEventListener("change", cambio);
    return () => m.removeEventListener("change", cambio);
  }, []);
  return reducido;
}
