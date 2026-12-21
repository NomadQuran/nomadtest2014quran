import { AUDIO_PAGE_RANGES } from '@/data/mushafAudioBoundaries';
import { OLD_MADINA_PAGE_RANGES } from '@/data/mushafOldMadinaBoundaries';
import { getMushafType, type MushafType } from './mushafCatalog';

/** Verse range of every page in the edition being read; 1405 breaks 36 pages differently from 1421. */
export function mushafPageRanges(type: MushafType = getMushafType()) {
  return type === 'madani_1405' ? OLD_MADINA_PAGE_RANGES : AUDIO_PAGE_RANGES;
}
