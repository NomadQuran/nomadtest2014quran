// ============================================================
// FREE NOORANI QA'IDAH RESOURCES
// Public-domain / freely distributed scans and audio hosted on
// the Internet Archive. Links point at the item page so the
// reader can preview online or download the PDF.
// ============================================================

export interface NooraniResource {
  id: string;
  title: string;
  titleAr?: string;
  publisher: string;
  language: string;
  /** "pdf" = printable book scan, "audio" = recitation tracks, "web" = online reader */
  kind: "pdf" | "audio" | "web";
  description: string;
  url: string;
  /** Direct download when the archive item exposes a stable PDF path. */
  downloadUrl?: string;
}

export const NOORANI_RESOURCES: NooraniResource[] = [
  {
    id: "qaidah-nooraniyah",
    title: "Qaidah Nooraniyah — Complete Book",
    titleAr: "القَاعِدَةُ النُّورَانِيَّةُ",
    publisher: "Internet Archive",
    language: "Arabic",
    kind: "pdf",
    description:
      "The full Qa'idah Nooraniyah of Shaykh Noor Muhammad Haqqani — all 17 lessons in the original Arabic layout. Best companion for the lessons in this course.",
    url: "https://archive.org/details/qaidah-nooraniyah",
    downloadUrl: "https://archive.org/download/qaidah-nooraniyah",
  },
  {
    id: "haqqani-markaz-furqan",
    title: "Qaida Noorania — Shaykh Noor Muhammad Haqqani",
    titleAr: "قَاعِدَةٌ نُورَانِيَّةٌ",
    publisher: "Markaz al-Furqan, Ta'leem ul-Quran",
    language: "Arabic",
    kind: "pdf",
    description:
      "Large-print teaching edition used in maktabs, with clear letter grids for classroom or one-to-one study.",
    url: "https://archive.org/details/qaida-noorania-sheikh-noor-muhammad-haqqani-markaz-al-furqan-taleem-ul-quran",
  },
  {
    id: "ahnaf-media",
    title: "Noorani Qaida — Ahnaf Media Edition",
    titleAr: "نُورَانِي قَاعِدَة",
    publisher: "Markaz Ahlus Sunnah, Hifz Department",
    language: "Arabic / Urdu",
    kind: "pdf",
    description:
      "Hifz-department edition with extra joining and Shaddah drills. Useful alongside lessons 6 to 15.",
    url: "https://archive.org/details/noorani-qaida",
  },
  {
    id: "idara-sadaat",
    title: "Noorani Qaida — Idara Sadaat",
    titleAr: "نُورَانِي قَاعِدَة",
    publisher: "Idara Sadaat",
    language: "Urdu",
    kind: "pdf",
    description:
      "Urdu-annotated print with rule explanations in the margins — helpful if Urdu is your first language.",
    url: "https://archive.org/details/noorani-qaida-download",
  },
  {
    id: "noorani-qaida-2021",
    title: "Noorani Qaida — 2021 Scan",
    publisher: "Internet Archive",
    language: "Arabic",
    kind: "pdf",
    description:
      "High-resolution colour scan, good for reading on a phone or tablet without zooming.",
    url: "https://archive.org/details/noorani-qaida_202104",
  },
  {
    id: "noorani-qaida-2017",
    title: "Noorani Qaida — Classic Scan",
    publisher: "Internet Archive",
    language: "Arabic",
    kind: "pdf",
    description:
      "Older black-and-white print of the same 17-lesson sequence. Small file, quick to download offline.",
    url: "https://archive.org/details/NooraniQaida_201701",
  },
  {
    id: "darearqam-qaida",
    title: "Qa'idah E-Resources",
    publisher: "Dar-e-Arqam",
    language: "English",
    kind: "web",
    description:
      "Free online Qa'idah worksheets and lesson-by-lesson reading pages you can work through in the browser.",
    url: "https://www.darearqam.co/qaida.php",
  },
];

export const RESOURCE_KIND_LABEL: Record<NooraniResource["kind"], string> = {
  pdf: "PDF",
  audio: "Audio",
  web: "Online",
};
