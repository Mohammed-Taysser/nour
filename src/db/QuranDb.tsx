import { Directory, File } from 'expo-file-system';
import { defaultDatabaseDirectory, SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';

import { QURAN_DB_VERSION } from './version.generated';

/**
 * The bundled database is copied out of the app binary on first launch.
 * Its file name carries a content hash, so a data update ships a new file
 * and the previous copy is removed.
 */
const DB_NAME = `quran-${QURAN_DB_VERSION}.db`;

async function removeOldCopies() {
  try {
    const dir = new Directory(defaultDatabaseDirectory);
    for (const entry of dir.list()) {
      if (entry instanceof File && /^quran-[0-9a-f]+\.db/.test(entry.name) && !entry.name.startsWith(DB_NAME)) {
        entry.delete();
      }
    }
  } catch {
    // Cleanup is best-effort; a stale copy only costs disk space.
  }
}

export function QuranDbProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider
      databaseName={DB_NAME}
      assetSource={{ assetId: require('../../assets/db/quran.db') }}
      onInit={removeOldCopies}
      useSuspense>
      {children}
    </SQLiteProvider>
  );
}

export const useQuranDb = useSQLiteContext;
