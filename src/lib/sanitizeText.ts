/**
 * Dependency-free plain-text sanitizer for user chat/message input.
 *
 * Chat inputs only ever needed `DOMPurify.sanitize(x, { ALLOWED_TAGS: [] })`
 * — i.e. "strip all markup". Pulling all of DOMPurify into a page chunk for
 * that is wasteful, so we do it with the DOM parser the browser already has.
 * DOMPurify stays reserved for the cases that must keep markup
 * (see `src/lib/sanitize.ts` and the Surah info parser).
 */
export const sanitizePlainText = (input: string): string => {
  if (!input || typeof input !== 'string') return '';
  // Parsing as HTML then reading textContent drops tags, entities and any
  // embedded script/style content without executing anything.
  const doc = new DOMParser().parseFromString(input, 'text/html');
  doc.querySelectorAll('script, style, noscript, template').forEach((el) => el.remove());
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};
