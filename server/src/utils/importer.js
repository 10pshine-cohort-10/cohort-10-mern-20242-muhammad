'use strict';

const AppError = require('./AppError');
const { sanitizePlainText, sanitizeRichContent } = require('./sanitize');

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.html', '.json'];
const ALLOWED_HTML_TAG_REGEX =
  /<\/?(?:h[1-3]|p|br|strong|em|u|s|ul|ol|li|blockquote|code|pre|a)(?:[\t\n\f\r /]|>)/i;

/**
 * Truncate a string to at most maxCodePoints Unicode code points without splitting surrogate pairs.
 * @param {string} value
 * @param {number} maxCodePoints
 * @returns {string}
 */
function limitCodePoints(value, maxCodePoints) {
  return Array.from(value).slice(0, maxCodePoints).join('');
}

/** @param {string} value */
function escapeHtmlText(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char] ?? char);
}

/**
 * Length-preserving ASCII lowercase conversion so offsets match the original string.
 * @param {string} value
 * @returns {string}
 */
function toAsciiLower(value) {
  return value.replace(/[A-Z]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 32));
}
/**
 * Extract file extension in lowercase (e.g. '.txt').
 * @param {string} filename
 * @returns {string}
 */
function getExtension(filename) {
  if (!filename || typeof filename !== 'string') return '';
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

/**
 * Derive fallback note title from filename without extension.
 * @param {string} filename
 * @returns {string}
 */
function titleFromFilename(filename) {
  if (!filename) return 'Imported Note';
  const base = filename.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return base || 'Imported Note';
}

/**
 * Convert markdown lines into safe HTML headings/paragraphs with HTML escaping.
 * @param {string} text
 * @returns {string}
 */
function plainTextToHtml(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return '<p>Imported note</p>';
  return lines
    .map((line) => {
      if (line.startsWith('# ')) return `<h1>${escapeHtmlText(line.slice(2))}</h1>`;
      if (line.startsWith('## ')) return `<h2>${escapeHtmlText(line.slice(3))}</h2>`;
      if (line.startsWith('### ')) return `<h3>${escapeHtmlText(line.slice(4))}</h3>`;
      return `<p>${escapeHtmlText(line)}</p>`;
    })
    .join('');
}

/**
 * Convert literal text into escaped paragraphs without trimming, filtering blank lines, or heading conversion.
 * @param {string} text
 * @returns {string}
 */
function literalTextToHtml(text) {
  const lines = String(text || '').split(/\r?\n/);
  if (lines.length === 0) return '<p>Imported note</p>';
  return lines.map((line) => `<p>${escapeHtmlText(line)}</p>`).join('');
}

/** @param {string} content @param {string} fallbackTitle @param {string} fallbackCategory @param {string} fallbackTags */
function parseJsonFile(content, fallbackTitle, fallbackCategory, fallbackTags) {
  let parsed;
  try {
    parsed = typeof content === 'object' ? content : JSON.parse(String(content));
  } catch {
    throw new AppError('Invalid JSON file content', 400, 'INVALID_JSON_IMPORT');
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AppError('Invalid JSON note payload', 400, 'INVALID_JSON_IMPORT');
  }

  if (typeof parsed.content !== 'string' || !parsed.content.trim()) {
    return {
      rawTitle: fallbackTitle,
      rawHtml: literalTextToHtml(typeof content === 'string' ? content : JSON.stringify(parsed, null, 2)),
      rawCategory: fallbackCategory,
      rawTags: fallbackTags,
    };
  }
  const contentStr = String(parsed.content);
  const htmlContent = ALLOWED_HTML_TAG_REGEX.test(contentStr)
    ? contentStr
    : plainTextToHtml(parsed.content);

  const rawTitle =
    typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : fallbackTitle;
  const rawCategory =
    typeof parsed.category === 'string' && parsed.category.trim()
      ? parsed.category
      : fallbackCategory;

  let parsedTags = fallbackTags;
  if (Array.isArray(parsed.tags)) {
    parsedTags = parsed.tags
      .filter((/** @type {unknown} */ tag) => typeof tag === 'string' && tag.trim().length > 0)
      .join(', ');
  } else if (typeof parsed.tags === 'string') {
    parsedTags = parsed.tags;
  }

  return {
    rawTitle,
    rawHtml: htmlContent,
    rawCategory,
    rawTags: parsedTags,
  };
}

/** @param {string} content */
function parseHtmlFile(content) {
  const str = String(content);
  const asciiLower = toAsciiLower(str);
  let rawTitle = null;
  let searchFrom = 0;

  while (searchFrom < asciiLower.length) {
    const openIdx = asciiLower.indexOf('<h1', searchFrom);
    if (openIdx === -1) break;
    const afterTag = asciiLower[openIdx + 3];
    if (afterTag !== '>' && afterTag !== ' ' && afterTag !== '\t' && afterTag !== '\n' && afterTag !== '\r' && afterTag !== '\f') {
      searchFrom = openIdx + 3;
      continue;
    }
    const openEnd = asciiLower.indexOf('>', openIdx + 3);
    if (openEnd === -1) break;
    const closeRel = asciiLower.slice(openEnd + 1).search(/<\/h1[\t\n\f\r ]*>/);
    if (closeRel !== -1) {
      rawTitle = str.slice(openEnd + 1, openEnd + 1 + closeRel);
    }
    break;
  }

  return {
    rawTitle,
    rawHtml: str,
  };
}

/** @param {string} content */
function parseTextOrMdFile(content) {
  const str = String(content);
  const firstLine = str.split(/\r?\n/).find((l) => l.trim().length > 0);
  let rawTitle = null;
  if (firstLine?.startsWith('#')) {
    rawTitle = firstLine.replace(/^#+\s*/, '');
  }
  return {
    rawTitle,
    rawHtml: plainTextToHtml(str),
  };
}

/**
 * Parse and sanitize an uploaded/imported file payload.
 * @param {{ filename?: string, content: string, category?: string, tags?: string, literal?: boolean }} payload
 * @returns {{ title: string, content: string, category: string, tags: string }}
 */
function parseImportedFile({ filename = '', content, category, tags, literal = false }) {
  const hasFilename = typeof filename === 'string' && filename.trim().length > 0;
  const ext = hasFilename ? getExtension(filename) : '';
  if (!literal && hasFilename && !ALLOWED_EXTENSIONS.includes(ext)) {
    throw new AppError(
      `Unsupported file format "${ext || 'unknown'}". Supported formats: .txt, .md, .html, .json`,
      400,
      'UNSUPPORTED_FILE_FORMAT'
    );
  }

  if (content === undefined || content === null || String(content).trim() === '') {
    throw new AppError('Imported file content cannot be empty', 400, 'VALIDATION_ERROR');
  }

  let rawTitle = titleFromFilename(filename);
  let rawHtml = '';
  let rawCategory = category || 'General';
  let rawTags = tags || '';

  if (literal || !hasFilename || ext === '.txt') {
    rawHtml = literalTextToHtml(String(content));
  } else if (ext === '.json') {
    const jsonParsed = parseJsonFile(content, rawTitle, rawCategory, rawTags);
    rawTitle = jsonParsed.rawTitle;
    rawHtml = jsonParsed.rawHtml;
    rawCategory = jsonParsed.rawCategory;
    rawTags = jsonParsed.rawTags;
  } else if (ext === '.html') {
    const htmlParsed = parseHtmlFile(content);
    if (htmlParsed.rawTitle) {
      rawTitle = htmlParsed.rawTitle;
    }
    rawHtml = htmlParsed.rawHtml;
  } else {
    const textParsed = parseTextOrMdFile(content);
    if (textParsed.rawTitle) {
      rawTitle = textParsed.rawTitle;
    }
    rawHtml = textParsed.rawHtml;
  }

  const cleanTitle = sanitizePlainText(rawTitle) || 'Imported Note';
  const cleanContent = sanitizeRichContent(rawHtml) || '<p>Imported note</p>';
  const cleanCategory = sanitizePlainText(rawCategory) || 'General';
  const cleanTags = sanitizePlainText(rawTags);

  return {
    title: limitCodePoints(cleanTitle, 255),
    content: cleanContent,
    category: limitCodePoints(cleanCategory, 100),
    tags: limitCodePoints(cleanTags, 255),
  };
}

module.exports = {
  ALLOWED_EXTENSIONS,
  parseImportedFile,
};
