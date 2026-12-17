import DOMPurify from 'dompurify';

/** @param {unknown} error @param {string} fallback @returns {string} */
export const getErrorMessage = (error, fallback) => {
  if (error && typeof error === 'object') {
    if ('response' in error && error.response && typeof error.response === 'object' && 'data' in error.response) {
      const data = error.response.data;
      if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') return data.message;
    }
    if ('message' in error && typeof error.message === 'string') return error.message;
  }
  return fallback;
};

/**
 * Format a date value for UI display.
 * @param {Date | string | number | null | undefined} dateInput
 * @returns {string}
 */
export const formatDate = (dateInput) => {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Sanitize HTML to decoded plain text and truncate to maxLength.
 * @param {string | null | undefined} text
 * @param {number} [maxLength=150]
 * @returns {string}
 */
export const truncateText = (text, maxLength = 150) => {
  if (!text) return '';
  const safeMarkup = DOMPurify.sanitize(text, {
    ALLOWED_TAGS: ['p', 'br'],
    ALLOWED_ATTR: [],
  });
  const separatedMarkup = safeMarkup
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n')
    .replace(/<p(?:\s[^>]*)?>/gi, '');
  const fragment = DOMPurify.sanitize(separatedMarkup, {
    ALLOWED_TAGS: [],
    RETURN_DOM_FRAGMENT: true,
  });
  const plainText = (fragment.textContent || '').trim();
  return plainText.length > maxLength ? `${plainText.substring(0, maxLength)}...` : plainText;
};

/**
 * Validate and normalize an external link URL (http, https, or mailto).
 * @param {unknown} url
 * @returns {string | null}
 */
export const sanitizeLinkUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  return null;
};
