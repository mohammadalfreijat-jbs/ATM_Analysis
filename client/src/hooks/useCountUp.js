import { useEffect, useRef, useState } from 'react';

/**
 * Animates a numeric value from 0 → target over `duration` ms.
 * Returns the current display value (number).
 * Re-runs only when `target` changes.
 */
export function useCountUp(target, duration = 800) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef(null);
  const startTimeRef = useRef(null);
  const numericTarget = parseFloat(String(target).replace(/[^0-9.-]/g, '')) || 0;

  useEffect(() => {
    if (numericTarget === 0) { setDisplay(0); return; }

    startTimeRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    function step(timestamp) {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(numericTarget * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDisplay(numericTarget);
      }
    }

    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericTarget]);

  return display;
}
