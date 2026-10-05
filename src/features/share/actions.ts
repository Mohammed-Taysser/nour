import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Share } from 'react-native';

import { getAyahsInRange } from '@/db/quran';
import type { QueryRunner, Surah } from '@/db/types';
import i18n from '@/i18n';
import { useSettings } from '@/stores/settings';
import { toast } from '@/ui/Toast';

import { formatAyahs, type ShareAyah, type ShareOptions } from './formatAyahs';

export type ShareSelection = {
  firstId: number;
  lastId: number;
  includeReference: boolean;
  includeTranslation: boolean;
  includeTafsir: boolean;
};

export async function loadShareAyahs(db: QueryRunner, firstId: number, lastId: number): Promise<ShareAyah[]> {
  const [ayahs, translations, tafsirs] = await Promise.all([
    getAyahsInRange(db, firstId, lastId),
    db.getAllAsync<{ ayah_id: number; text: string }>(
      `SELECT ayah_id, text FROM translation_en WHERE ayah_id BETWEEN ? AND ?`,
      [firstId, lastId],
    ),
    db.getAllAsync<{ ayah_id: number; text: string }>(
      `SELECT ayah_id, text FROM tafsir_muyassar WHERE ayah_id BETWEEN ? AND ?`,
      [firstId, lastId],
    ),
  ]);
  const tr = new Map(translations.map((r) => [r.ayah_id, r.text]));
  const tf = new Map(tafsirs.map((r) => [r.ayah_id, r.text]));
  return ayahs.map((a) => ({ ayah: a.ayah, text: a.text_uthmani, translation: tr.get(a.id), tafsir: tf.get(a.id) }));
}

export function shareOptions(surah: Surah, sel: Omit<ShareSelection, 'firstId' | 'lastId'>): ShareOptions {
  return {
    surahNameAr: surah.name_ar,
    surahNameSimple: surah.name_simple,
    surahNumber: surah.id,
    language: useSettings.getState().language,
    labels: { tafsir: i18n.t('share.tafsirLabel'), translation: i18n.t('share.translationLabel') },
    ...sel,
  };
}

export async function buildShareText(db: QueryRunner, surah: Surah, sel: ShareSelection) {
  const ayahs = await loadShareAyahs(db, sel.firstId, sel.lastId);
  return formatAyahs(ayahs, shareOptions(surah, sel));
}

export async function copyText(text: string, message = i18n.t('ayah.copiedToast')) {
  await Clipboard.setStringAsync(text);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  toast(message);
}

export async function shareText(text: string) {
  await Share.share({ message: text });
}

/** One ayah with its reference — the default for quick copy/share. */
export const SINGLE_DEFAULTS = { includeReference: true, includeTranslation: false, includeTafsir: false };
