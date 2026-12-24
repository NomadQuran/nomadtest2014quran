/**
 * The mushaf page inside a memorisation session: the ayahs being learned stay
 * in full ink, the rest of the page is faded, and covered ayahs disappear
 * until the learner taps to peek. The page itself is the same pre-shaped
 * vector page the reader shows, so no lettering is re-drawn here.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DigitalKhattMushafPage from "@/components/surah/DigitalKhattMushafPage";
import { getMushafType, getShowTajweed, isDigitalKhattEdition, type DigitalKhattEdition } from "@/lib/mushafCatalog";
import { pageForVerse } from "@/lib/mushafNavigation";
import type { DayRange } from "@/lib/memorisationSession";

interface Props {
  surah: number;
  /** The ayahs this step is about. */
  focus: DayRange;
  /** Ayahs covered right now, or null when everything is shown. */
  hidden: DayRange | null;
  onTap: () => void;
}

const noop = () => {};

const SessionMushaf: React.FC<Props> = ({ surah, focus, hidden, onTap }) => {
  const edition = useMemo<DigitalKhattEdition>(() => {
    const type = getMushafType();
    return isDigitalKhattEdition(type) ? type : "madani_1421";
  }, []);
  const tajweed = useMemo(() => getShowTajweed(), []);
  const host = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(0);

  const pages = useMemo(() => {
    const first = pageForVerse(surah, focus.from, edition);
    const last = pageForVerse(surah, focus.to, edition) ?? first;
    if (!first || !last) return [];
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }, [surah, focus.from, focus.to, edition]);

  const isWordHidden = useCallback(
    (s: number, a: number) => !!hidden && s === surah && a >= hidden.from && a <= hidden.to,
    [hidden?.from, hidden?.to, surah], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const isWordDimmed = useCallback(
    (s: number, a: number) => s !== surah || a < focus.from || a > focus.to,
    [surah, focus.from, focus.to],
  );
  const onLoaded = useCallback(() => setLoaded((n) => n + 1), []);

  // Bring the first ayah of this step into view once its page is drawn.
  useEffect(() => {
    const word = host.current?.querySelector(`g[data-surah="${surah}"][data-aya="${focus.from}"]`);
    if (!word) return;
    // Only the window scrolls: scrollIntoView would also shift the cropped page frame.
    const box = word.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, window.scrollY + box.top - window.innerHeight * 0.3), behavior: "smooth" });
  }, [loaded, surah, focus.from]);

  if (!pages.length) return null;
  return (
    <div ref={host} className="learn-session-pages">
      {pages.map((page) => (
        <button
          key={page}
          type="button"
          className="learn-session-page"
          onClick={hidden ? onTap : noop}
          aria-label={hidden ? `Mushaf page ${page}. Tap to peek` : `Mushaf page ${page}`}
        >
          <span className="learn-session-page-inner">
            <DigitalKhattMushafPage
              page={page}
              edition={edition}
              tajweed={tajweed}
              preview
              onLoaded={onLoaded}
              isWordHidden={isWordHidden}
              isWordDimmed={isWordDimmed}
            />
          </span>
          <span className="learn-session-page-number">Page {page}</span>
        </button>
      ))}
    </div>
  );
};

export default SessionMushaf;
