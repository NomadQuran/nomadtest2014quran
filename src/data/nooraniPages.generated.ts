import { qaidaPageAssetUrl } from "@/lib/r2Assets";

export interface NooraniPage {
  number: number;
  label: string;
  imageUrl: string;
}

export const NOORANI_PAGES: NooraniPage[] = Array.from({ length: 39 }, (_, index) => {
  const number = index + 1;
  return {
    number,
    label: `Page ${number}`,
    imageUrl: qaidaPageAssetUrl(number),
  };
});

export const NOORANI_FRONT_MATTER = [1, 2, 3, 4, 5, 6];

export const NOORANI_LESSON_PAGES: Record<number, number[]> = {
  1: [7],
  2: [8],
  3: [9],
  4: [10],
  5: [11],
  6: [12],
  7: [13],
  8: [14],
  9: [15],
  10: [16],
  11: [17],
  12: [18],
  13: [19, 20],
  14: [21, 22],
  15: [23, 24, 25, 26],
  16: [27, 28, 29, 30, 31, 32],
  17: [33, 34, 35, 36, 37, 38, 39],
};

export const getNooraniPage = (number: number) => NOORANI_PAGES[number - 1];
