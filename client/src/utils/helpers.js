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
 * Format a date as a short relative timestamp (e.g. "2h ago") with date fallback.
 * @param {Date | string | number | null | undefined} dateInput
 * @returns {string}
 */
export const formatRelativeTime = (dateInput) => {
  if (!dateInput) return '';
  const timestamp = new Date(dateInput).getTime();
  if (Number.isNaN(timestamp)) return '';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 0 || diffSec >= 60 * 60 * 24 * 7) {
    return formatDate(dateInput);
  }
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
};

/**
 * Return a time-of-day greeting for the dashboard header.
 * @param {Date} [now]
 * @returns {string}
 */
export const getGreeting = (now = new Date()) => {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

/**
 * Compute word count, character count, and estimated reading time from HTML content.
 * @param {string | null | undefined} html
 * @returns {{ words: number, chars: number, readingMinutes: number }}
 */
export const getTextStats = (html) => {
  if (!html) return { words: 0, chars: 0, readingMinutes: 0 };
  const safeMarkup = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'div', 'br', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'blockquote', 'pre', 'tr', 'td', 'th', 'hr',
    ],
    ALLOWED_ATTR: [],
  });
  const separatedMarkup = safeMarkup.replace(
    /<\/?(?:p|div|br|li|h[1-6]|blockquote|pre|tr|td|th|hr)\b[^>]*>/gi,
    ' '
  );
  const fragment = DOMPurify.sanitize(separatedMarkup, {
    ALLOWED_TAGS: [],
    RETURN_DOM_FRAGMENT: true,
  });
  const plain = (fragment.textContent || '').replace(/\s+/g, ' ').trim();
  if (!plain) return { words: 0, chars: 0, readingMinutes: 0 };
  const words = plain.split(' ').length;
  const chars = plain.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes };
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
