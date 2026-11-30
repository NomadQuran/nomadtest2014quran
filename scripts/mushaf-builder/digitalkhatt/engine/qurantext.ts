export enum MushafLayoutType { NewMadinah = 1, OldMadinah, IndoPak15Lines }
export interface QuranTextService { quranText: string[][]; getLineInfo(page: number, line: number): { lineType: number; lineWidthRatio: number } }
