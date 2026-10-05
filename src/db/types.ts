/** The subset of expo-sqlite's SQLiteDatabase the data layer relies on. */
export type BindValue = string | number | null;

export interface QueryRunner {
  getAllAsync<T>(source: string, params: BindValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: BindValue[]): Promise<T | null>;
}

export type Surah = {
  id: number;
  name_ar: string;
  name_simple: string;
  name_complex: string;
  name_en: string;
  revelation_place: 'makkah' | 'madinah';
  revelation_order: number;
  bismillah_pre: number;
  ayah_count: number;
  page_start: number;
  page_end: number;
};

export type Ayah = {
  id: number;
  surah: number;
  ayah: number;
  page: number;
  page_end: number;
  juz: number;
  hizb: number;
  rub: number;
  sajdah: number | null;
  text_uthmani: string;
  text_hafs: string;
  text_imlaei: string;
};

export type Word = {
  id: number;
  ayah_id: number;
  position: number;
  page: number;
  line: number;
  is_end: number;
  glyph: string;
  text_hafs: string;
  text_search: string;
};

export type PageLine = {
  page: number;
  line: number;
  type: 'ayah' | 'surah_name' | 'basmala';
  centered: number;
  first_word: number | null;
  last_word: number | null;
  surah: number | null;
};

export type Juz = { juz: number; first_ayah: number; last_ayah: number; page_start: number };

export type PageInfo = {
  page: number;
  first_ayah: number;
  last_ayah: number;
  juz: number;
  hizb: number;
  max_line_em: number;
  /** Surah of the first ayah on the page (the running header). */
  surah: number;
};
