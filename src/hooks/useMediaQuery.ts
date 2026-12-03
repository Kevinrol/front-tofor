import { useEffect, useState } from 'react';

/**
 * Evalúa una media query CSS y se actualiza automáticamente cuando cambia
 * el tamaño de la ventana (o la orientación del dispositivo).
 *
 * Ejemplo: const esCelular = useMediaQuery('(max-width: 768px)');
 */
export function useMediaQuery(query: string): boolean {
  const [coincide, setCoincide] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia(query);
    const actualizar = (event: MediaQueryListEvent) => setCoincide(event.matches);

    setCoincide(mediaQuery.matches);
    mediaQuery.addEventListener('change', actualizar);

    return () => mediaQuery.removeEventListener('change', actualizar);
  }, [query]);

  return coincide;
}

export default useMediaQuery;
