// ============================================================
// FREE NOORANI QA'IDAH RESOURCE
// The Markaz al-Furqan edition, hosted by the app itself so the
// book opens and downloads instantly without leaving for an
// external site. 300 DPI colour scan, 39 pages.
// ============================================================

import qaidahPdf from "@/assets/qaida-noorania-markaz-al-furqan.pdf.asset.json";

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
  /** Direct download when a stable PDF path is available. */
  downloadUrl?: string;
}

export const NOORANI_RESOURCES: NooraniResource[] = [
  {
    id: "haqqani-markaz-furqan",
    title: "Qa'idah Noorania — Markaz al-Furqan Edition",
    titleAr: "قَاعِدَةٌ نُورَانِيَّةٌ",
    publisher: "Markaz al-Furqan, Ta'leem ul-Quran",
    language: "Arabic",
    kind: "pdf",
    quality: "300 DPI colour, 39 pages",
    description:
      "The complete Qa'idah of Shaykh Noor Muhammad Haqqani in the large-print maktab edition, scanned at 300 DPI in full colour. Hosted in the app, so it opens and downloads instantly.",
    url: qaidahPdf.url,
    downloadUrl: qaidahPdf.url,
  },
];

export const RESOURCE_KIND_LABEL: Record<NooraniResource["kind"], string> = {
  pdf: "PDF",
  audio: "Audio",
  web: "Online",
};
