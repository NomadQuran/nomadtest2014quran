/**
 * Parses the alquran.cloud tajweed bracket notation into HTML spans
 * The API returns text like: [h:1[ٱ] for hamza-wasl, [l[ل] for laam shamsiyah, etc.
 * 
 * Bracket notation reference:
 * [h: = hamza-wasl
 * [l  = laam-shamsiyah  
 * [n  = ghunnah (nasalization)
 * [m  = madd (prolongation)
 * [p  = madd (permissible)
 * [q  = qalqalah
 * [i  = ikhfa
 * [f  = ikhfa-shafawi
 * [d  = idgham-ghunnah
 * [g  = idgham-no-ghunnah
 * [b  = iqlab
 * [s  = silent/slnt
 */

// Map of bracket prefixes to CSS class names
const tajweedRuleMap: Record<string, string> = {
  'h': 'ham_wasl',        // Hamzat ul Wasl
  'l': 'laam_shamsiyah',  // Laam Shamsiyyah
  'n': 'ghunnah',         // Ghunnah (nasalization)
  'm': 'madda_obligatory', // Madd obligatory
  'p': 'madda_permissible', // Madd permissible/normal
  'q': 'qalaqala',        // Qalqalah
  'i': 'ikhafa',          // Ikhfa
  'f': 'ikhafa_shafawi',  // Ikhfa Shafawi
  'd': 'idgham_ghunnah',  // Idgham with Ghunnah
  'g': 'idgham_wo_ghunnah', // Idgham without Ghunnah
  'b': 'iqlab',           // Iqlab
  's': 'slnt',            // Silent
};

/**
 * Converts alquran.cloud tajweed bracket notation to HTML with span tags
 * Example input: بِسْمِ [h:1[ٱ]للَّهِ [h:2[ٱ][l[ل]رَّحْمَ[n[ـٰ]نِ
 * Example output: بِسْمِ <span class="ham_wasl">ٱ</span>للَّهِ ...
 */
export function parseTajweedToHtml(text: string): string {
  if (!text) return '';
  
  let result = text;
  
  // Pattern to match the bracket notation
  // Matches patterns like [h:1[ٱ] or [l[ل] or [n[ـٰ]
  // The colon and number after h is optional (for hamza-wasl with reference)
  const bracketPattern = /\[([a-z])(?::\d+)?\[([^\]]*)\]/g;
  
  result = result.replace(bracketPattern, (match, ruleCode, content) => {
    const className = tajweedRuleMap[ruleCode];
    if (className) {
      return `<span class="${className}">${content}</span>`;
    }
    // If unknown rule, just return the content without wrapper
    return content;
  });
  
  return result;
}

/**
 * Check if a text contains tajweed bracket notation
 */
export function hasTajweedNotation(text: string): boolean {
  return /\[[a-z](?::\d+)?\[/.test(text);
}
