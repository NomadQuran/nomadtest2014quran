/**
 * Hand-verified fixes for typos/truncations in the Al-Quran Cloud
 * `en.transliteration` dataset. Keyed by "surah:ayah"; each entry is a list of
 * [find, replace] pairs applied to the raw text. Tajweed-aware spellings
 * (Iqlab, Idgham) are intentionally preserved.
 */
export const TRANSLITERATION_CORRECTIONS: Record<string, [string, string][]> = {
  '2:255': [['wa mww khalfahum', 'wa maa khalfahum']],
  '4:62': [['museebatum summa', 'museebatum bimaa qaddamat aydeehim summa']],
  '4:77': [['w aaatuz', 'wa aaatuz']],
  '5:20': [['Qa iz qaala', 'Wa iz qaala']],
  '7:107': [['Qa alqaa', 'Fa alqaa']],
  '9:30': [['Q qaalatil', 'Wa qaalatil']],
  '9:52': [["bi'azaa bim min", "bi'azaabim min"]],
  '10:87': [['bu yootanw', 'buyootanw'], ['bu yootakum', 'buyootakum']],
  '13:29': [["w a'amilus", "wa 'amilus"]],
  '17:89': [['Qa laqad', 'Wa laqad']],
  '18:54': [['mn kulli', 'min kulli']],
  '23:62': [['w ahum', 'wa hum']],
  '26:155': [['w alakum', 'wa lakum']],
  '26:227': [["w a'amilus", "wa 'amilus"]],
  '28:50': [['w aman', 'wa man']],
  '29:9': [["w a'amilus", "wa 'amilus"]],
  '33:17': [['Qul m an', 'Qul man']],
  '33:33': [['bu yoo tikunna', 'buyootikunna'], ['w aaateenaz', 'wa aaateenaz']],
  '33:34': [['bu yootikunna', 'buyootikunna']],
  '33:53': [['bu yootan', 'buyootan']],
  '37:20': [['Qa qaaloo', 'Wa qaaloo']],
  '37:150': [['wa hm shaahidoon', 'wa hum shaahidoon']],
  '40:24': [['qa Qaaroona', 'wa Qaaroona']],
  '43:71': [['bishaa fim min', 'bisihaafim min']],
  '59:2': [['bu yootahum', 'buyootahum']],
  '61:13': [['qaree;', 'qareeb;']],
  '62:7': [['bix zaalimeen', 'biz zaalimeen']],
  '68:10': [['hallaa fim maheen', 'hallaafim maheen']],
  '74:34': [['Wassub hi', 'Wassubhi']],
  '74:38': [['nafsim bim kasabat', 'nafsim bima kasabat']],
  '84:8': [['hi saabai', 'hisaabai']],
};

export function correctTransliteration(surah: number, ayah: number, text: string): string {
  const fixes = TRANSLITERATION_CORRECTIONS[`${surah}:${ayah}`];
  if (!fixes || !text) return text;
  return fixes.reduce((t, [from, to]) => t.split(from).join(to), text);
}

export function correctTransliterationList<T extends { numberInSurah: number; text: string }>(
  surah: number,
  list: T[] | undefined,
): T[] {
  if (!Array.isArray(list)) return list as unknown as T[];
  return list.map((a) => ({ ...a, text: correctTransliteration(surah, a.numberInSurah, a.text) }));
}
