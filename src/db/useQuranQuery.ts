import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { useQuranDb } from './QuranDb';

/**
 * The Quran DB never changes at runtime, so results are cached for the life of
 * the app by key. Revisiting a page or surah renders instantly from the cache.
 */
const cache = new Map<string, unknown>();
const MAX_ENTRIES = 400;

export function useQuranQuery<T>(key: string | null, query: (db: SQLiteDatabase) => Promise<T>): T | undefined {
  const db = useQuranDb();
  const [state, setState] = useState<{ key: string | null; value: T | undefined }>(() => ({
    key,
    value: key ? (cache.get(key) as T | undefined) : undefined,
  }));

  useEffect(() => {
    if (!key) return;
    if (cache.has(key)) {
      setState({ key, value: cache.get(key) as T });
      return;
    }
    let cancelled = false;
    query(db).then((value) => {
      if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(key, value);
      if (!cancelled) setState({ key, value });
    });
    return () => {
      cancelled = true;
    };
    // `query` is expected to be keyed by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);

  return state.key === key ? state.value : key ? (cache.get(key) as T | undefined) : undefined;
}

/** Warms the cache without rendering (e.g. neighbouring Mushaf pages). */
export function prefetchQuranQuery<T>(db: SQLiteDatabase, key: string, query: (db: SQLiteDatabase) => Promise<T>) {
  if (cache.has(key)) return;
  query(db).then((value) => cache.set(key, value));
}
