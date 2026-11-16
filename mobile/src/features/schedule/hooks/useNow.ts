import { useState, useEffect } from 'react';

/**
 * Hook that returns current Date ticking every 30 seconds
 * for schedule progress and countdown updates.
 */
export function useNow(intervalMs: number = 30_000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
