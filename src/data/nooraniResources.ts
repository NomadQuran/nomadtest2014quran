// ============================================================
// FREE NOORANI QA'IDAH RESOURCES
// Only high-resolution (300–400 DPI) scans are listed here.
// Every PDF below was verified for print-grade image quality;
// low-resolution 72–150 DPI web scans were removed.
// ============================================================

export interface NooraniResource {
  id: string;
  title: string;
  titleAr?: string;
  publisher: string;
  language: string;
  /** "pdf" = printable book scan, "audio" = recitation tracks, "web" = online reader */
  kind: "pdf" | "audio" | "web";
  /** Short quality note, e.g. "300 DPI colour". */
  quality?: string;
  description: string;
  url: string;
  /** Direct download when the archive item exposes a stable PDF path. */
  downloadUrl?: string;
}

export const NOORANI_RESOURCES: NooraniResource[] = [
  {
    id: "qaaidah-nooraaniyyah-fathiyyah",
    title: "Al-Qa'idah An-Nooraaniyyah Al-Fathiyyah",
    titleAr: "القَاعِدَةُ النُّورَانِيَّةُ الفَتْحِيَّةُ",
    publisher: "Shaykh Noor Muhammad Haqqani (Adobe press master)",
    language: "Arabic",
    kind: "pdf",
    quality: "Full colour, 2385 × 3436 px pages (~300 DPI)",
    description:
      "The sharpest edition available: a press-quality colour master of the original Qa'idah, 45 pages. Stays crisp at full zoom on phone, tablet or print.",
    url: "https://archive.org/details/Qaaidah-Nooraaniyyah",
    downloadUrl:
      "https://archive.org/download/Qaaidah-Nooraaniyyah/Al-Qaa%27idah%20An-Nooraaniyyah%20Al-Fathiyyah.pdf",
  },
  {
    id: "haqqani-markaz-furqan",
    title: "Qa'idah Noorania — Markaz al-Furqan Edition",
    titleAr: "قَاعِدَةٌ نُورَانِيَّةٌ",
    publisher: "Markaz al-Furqan, Ta'leem ul-Quran",
    language: "Arabic",
    kind: "pdf",
    quality: "300 DPI colour (JPEG 2000), 39 pages",
    description:
      "Large-print teaching edition used in maktabs, scanned at 300 DPI in full colour. Clear letter grids for classroom or one-to-one study.",
    url: "https://archive.org/details/qaida-noorania-sheikh-noor-muhammad-haqqani-markaz-al-furqan-taleem-ul-quran",
    downloadUrl:
      "https://archive.org/download/qaida-noorania-sheikh-noor-muhammad-haqqani-markaz-al-furqan-taleem-ul-quran/Qaida%20Noorania%20-%20Sheikh%20Noor%20Muhammad%20Haqqani%20-%20Markaz%20Al-Furqan%20Taleem-ul-Quran.pdf",
  },
  {
    id: "qaidah-nooraniyah",
    title: "Qaidah Nooraniyah — Complete Book",
    titleAr: "القَاعِدَةُ النُّورَانِيَّةُ",
    publisher: "Internet Archive",
    language: "Arabic",
    kind: "pdf",
    quality: "400 DPI line scan, 36 pages",
    description:
      "All 17 lessons in the original Arabic layout, scanned at 400 DPI so the letter shapes and harakat stay razor sharp. Small file, ideal offline companion.",
    url: "https://archive.org/details/qaidah-nooraniyah",
    downloadUrl:
      "https://archive.org/download/qaidah-nooraniyah/QaidahNooraniyah_1561994595.pdf",
  },
  {
    id: "qaidah-nooraniyah-searchable",
    title: "Qaidah Nooraniyah — Searchable Text Layer",
    titleAr: "القَاعِدَةُ النُّورَانِيَّةُ",
    publisher: "Internet Archive (OCR edition)",
    language: "Arabic",
    kind: "pdf",
    quality: "400 DPI + selectable Arabic text",
    description:
      "Same high-resolution scan with an OCR text layer, so you can search or copy the Arabic while keeping the crisp page images.",
    url: "https://archive.org/details/qaidah-nooraniyah",
    downloadUrl:
      "https://archive.org/download/qaidah-nooraniyah/QaidahNooraniyah_1561994595_text.pdf",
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
