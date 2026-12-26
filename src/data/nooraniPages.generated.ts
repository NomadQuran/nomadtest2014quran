import page01 from "@/assets/qaida/qaida-01.webp.asset.json";
import page02 from "@/assets/qaida/qaida-02.webp.asset.json";
import page03 from "@/assets/qaida/qaida-03.webp.asset.json";
import page04 from "@/assets/qaida/qaida-04.webp.asset.json";
import page05 from "@/assets/qaida/qaida-05.webp.asset.json";
import page06 from "@/assets/qaida/qaida-06.webp.asset.json";
import page07 from "@/assets/qaida/qaida-07.webp.asset.json";
import page08 from "@/assets/qaida/qaida-08.webp.asset.json";
import page09 from "@/assets/qaida/qaida-09.webp.asset.json";
import page10 from "@/assets/qaida/qaida-10.webp.asset.json";
import page11 from "@/assets/qaida/qaida-11.webp.asset.json";
import page12 from "@/assets/qaida/qaida-12.webp.asset.json";
import page13 from "@/assets/qaida/qaida-13.webp.asset.json";
import page14 from "@/assets/qaida/qaida-14.webp.asset.json";
import page15 from "@/assets/qaida/qaida-15.webp.asset.json";
import page16 from "@/assets/qaida/qaida-16.webp.asset.json";
import page17 from "@/assets/qaida/qaida-17.webp.asset.json";
import page18 from "@/assets/qaida/qaida-18.webp.asset.json";
import page19 from "@/assets/qaida/qaida-19.webp.asset.json";
import page20 from "@/assets/qaida/qaida-20.webp.asset.json";
import page21 from "@/assets/qaida/qaida-21.webp.asset.json";
import page22 from "@/assets/qaida/qaida-22.webp.asset.json";
import page23 from "@/assets/qaida/qaida-23.webp.asset.json";
import page24 from "@/assets/qaida/qaida-24.webp.asset.json";
import page25 from "@/assets/qaida/qaida-25.webp.asset.json";
import page26 from "@/assets/qaida/qaida-26.webp.asset.json";
import page27 from "@/assets/qaida/qaida-27.webp.asset.json";
import page28 from "@/assets/qaida/qaida-28.webp.asset.json";
import page29 from "@/assets/qaida/qaida-29.webp.asset.json";
import page30 from "@/assets/qaida/qaida-30.webp.asset.json";
import page31 from "@/assets/qaida/qaida-31.webp.asset.json";
import page32 from "@/assets/qaida/qaida-32.webp.asset.json";
import page33 from "@/assets/qaida/qaida-33.webp.asset.json";
import page34 from "@/assets/qaida/qaida-34.webp.asset.json";
import page35 from "@/assets/qaida/qaida-35.webp.asset.json";
import page36 from "@/assets/qaida/qaida-36.webp.asset.json";
import page37 from "@/assets/qaida/qaida-37.webp.asset.json";
import page38 from "@/assets/qaida/qaida-38.webp.asset.json";
import page39 from "@/assets/qaida/qaida-39.webp.asset.json";

export interface NooraniPage { number: number; label: string; imageUrl: string; }

export const NOORANI_PAGES: NooraniPage[] = [
  { number: 1, label: "Page 1", imageUrl: page01.url },
  { number: 2, label: "Page 2", imageUrl: page02.url },
  { number: 3, label: "Page 3", imageUrl: page03.url },
  { number: 4, label: "Page 4", imageUrl: page04.url },
  { number: 5, label: "Page 5", imageUrl: page05.url },
  { number: 6, label: "Page 6", imageUrl: page06.url },
  { number: 7, label: "Page 7", imageUrl: page07.url },
  { number: 8, label: "Page 8", imageUrl: page08.url },
  { number: 9, label: "Page 9", imageUrl: page09.url },
  { number: 10, label: "Page 10", imageUrl: page10.url },
  { number: 11, label: "Page 11", imageUrl: page11.url },
  { number: 12, label: "Page 12", imageUrl: page12.url },
  { number: 13, label: "Page 13", imageUrl: page13.url },
  { number: 14, label: "Page 14", imageUrl: page14.url },
  { number: 15, label: "Page 15", imageUrl: page15.url },
  { number: 16, label: "Page 16", imageUrl: page16.url },
  { number: 17, label: "Page 17", imageUrl: page17.url },
  { number: 18, label: "Page 18", imageUrl: page18.url },
  { number: 19, label: "Page 19", imageUrl: page19.url },
  { number: 20, label: "Page 20", imageUrl: page20.url },
  { number: 21, label: "Page 21", imageUrl: page21.url },
  { number: 22, label: "Page 22", imageUrl: page22.url },
  { number: 23, label: "Page 23", imageUrl: page23.url },
  { number: 24, label: "Page 24", imageUrl: page24.url },
  { number: 25, label: "Page 25", imageUrl: page25.url },
  { number: 26, label: "Page 26", imageUrl: page26.url },
  { number: 27, label: "Page 27", imageUrl: page27.url },
  { number: 28, label: "Page 28", imageUrl: page28.url },
  { number: 29, label: "Page 29", imageUrl: page29.url },
  { number: 30, label: "Page 30", imageUrl: page30.url },
  { number: 31, label: "Page 31", imageUrl: page31.url },
  { number: 32, label: "Page 32", imageUrl: page32.url },
  { number: 33, label: "Page 33", imageUrl: page33.url },
  { number: 34, label: "Page 34", imageUrl: page34.url },
  { number: 35, label: "Page 35", imageUrl: page35.url },
  { number: 36, label: "Page 36", imageUrl: page36.url },
  { number: 37, label: "Page 37", imageUrl: page37.url },
  { number: 38, label: "Page 38", imageUrl: page38.url },
  { number: 39, label: "Page 39", imageUrl: page39.url },
];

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
