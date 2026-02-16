import DOMPurify from 'dompurify';

/**
 * Sanitizes Tajweed HTML from external Quran APIs to prevent XSS attacks.
 * Only allows safe span elements with class and style attributes.
 */
export const sanitizeTajweedHTML = (html: string): string => {
  if (!html || typeof html !== 'string') {
    return '';
  }
  
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['span', 'tajweed'],
    ALLOWED_ATTR: ['class', 'style'],
    // Remove any data attributes
    FORBID_ATTR: ['onclick', 'onerror', 'onload', 'onmouseover'],
    // Don't allow custom elements
    CUSTOM_ELEMENT_HANDLING: {
      tagNameCheck: () => false,
      attributeNameCheck: () => false,
      allowCustomizedBuiltInElements: false,
    },
  });
};
