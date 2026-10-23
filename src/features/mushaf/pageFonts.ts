import * as Font from 'expo-font';
import { useEffect, useState } from 'react';

import { QCF_V2_FONTS } from './fonts.generated';

/**
 * Each Mushaf page has its own KFGQPC QCF V2 font: the "text" of a page is a
 * run of private glyphs that only that page's font can draw. Fonts are bundled
 * with the app and registered lazily (current page first, then neighbours).
 */
export const pageFontFamily = (page: number) => `QCF2_P${page}`;

const inFlight = new Map<number, Promise<void>>();

export function loadPageFont(page: number): Promise<void> {
  const family = pageFontFamily(page);
  if (page < 1 || page > QCF_V2_FONTS.length || Font.isLoaded(family)) return Promise.resolve();
  let p = inFlight.get(page);
  if (!p) {
    p = Font.loadAsync({ [family]: QCF_V2_FONTS[page - 1] }).finally(() => inFlight.delete(page));
    inFlight.set(page, p);
  }
  return p;
}

export type PageFontState = { ready: boolean; failed: boolean; retry: () => void };

/** Whether the page's font is registered and its glyphs can be drawn. */
export function usePageFont(page: number): PageFontState {
  const family = pageFontFamily(page);
  const [loadedFamily, setLoadedFamily] = useState<string | null>(null);
  const [failedFamily, setFailedFamily] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadPageFont(page)
      .then(() => alive && setLoadedFamily(family))
      .catch((err) => {
        console.warn(`Failed to load ${family}`, err);
        if (alive) setFailedFamily(family);
      });
    return () => {
      alive = false;
    };
  }, [page, family, attempt]);
  const ready = loadedFamily === family || Font.isLoaded(family);
  return {
    ready,
    failed: !ready && failedFamily === family,
    retry: () => {
      setFailedFamily(null);
      setAttempt((n) => n + 1);
    },
  };
}
