/** Free, on-device comparison of a spoken English answer against a reference translation. */
const STOP = new Set('a an the of to and or in on at for is are was were be been it its this that these those as by with from his her their our your my me us them him he she they we you i who which what o'.split(' '));
const SYN: Record<string, string> = { god: 'allah', lord: 'allah', praises: 'praise', thee: 'you', thou: 'you', thy: 'your', unto: 'to', merciful: 'mercy', mercies: 'mercy', compassionate: 'mercy', gracious: 'mercy' };

export function keywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[^a-z\s']/g, ' ')
    .replace(/'/g, '')
    .split(/\s+/)
    .filter(w => w && !STOP.has(w))
    .map(w => SYN[w] ?? (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w))
    .map(w => SYN[w] ?? w);
}

/** Fraction (0–1) of the reference's keywords found in the spoken answer. */
export function matchScore(spoken: string, reference: string): number {
  const ref = Array.from(new Set(keywords(reference)));
  if (!ref.length) return 0;
  const said = new Set(keywords(spoken));
  return ref.filter(w => said.has(w)).length / ref.length;
}

export const PASS_THRESHOLD = 0.7;
export const CLOSE_THRESHOLD = 0.45;
