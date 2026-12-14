import { useEffect, useState } from "react";

/**
 * Lightweight mobile viewport hook.
 *
 * Returns `true` when the viewport is narrower than the supplied breakpoint
 * (768px by default) and keeps the value in sync through `matchMedia` change
 * events. On the server / in jsdom — where `window.matchMedia` may be absent —
 * it safely falls back to `false`, so the desktop layout renders unchanged.
 */
export function useIsMobile(breakpointPx = 768): boolean {
  const query = `(max-width: ${breakpointPx - 1}px)`;

  const readMatch = (): boolean => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia(query).matches;
  };

  const [isMobile, setIsMobile] = useState<boolean>(readMatch);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      setIsMobile(false);
      return;
    }

    const mql = window.matchMedia(query);
    const handleChange = (event: MediaQueryListEvent): void => {
      setIsMobile(event.matches);
    };

    // Keep in sync with orientation changes / browser chrome resizing.
    setIsMobile(mql.matches);

    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handleChange);
      return () => mql.removeEventListener("change", handleChange);
    }

    // Safari < 14 fallback.
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, [query]);

  return isMobile;
}

export default useIsMobile;
