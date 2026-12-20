'use strict';

const AppError = require('./AppError');
const { sanitizePlainText, sanitizeRichContent } = require('./sanitize');

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.html', '.json'];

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
 * Convert plain text / markdown lines into safe HTML paragraphs.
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

  // Preserve non-note JSON payloads (arrays or objects without note content) as literal text.
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.content !== 'string' || !parsed.content.trim()) {
    return {
      rawTitle: fallbackTitle,
      rawHtml: literalTextToHtml(typeof content === 'string' ? content : JSON.stringify(parsed, null, 2)),
      rawCategory: fallbackCategory,
      rawTags: fallbackTags,
    };
  }

  const contentStr = String(parsed.content);
  const htmlContent = contentStr.includes('<') ? contentStr : plainTextToHtml(parsed.content);

  let parsedTags = fallbackTags;
  if (Array.isArray(parsed.tags)) {
    parsedTags = parsed.tags.join(', ');
  } else if (parsed.tags) {
    parsedTags = parsed.tags;
  }

  return {
    rawTitle: parsed.title || fallbackTitle,
    rawHtml: htmlContent,
    rawCategory: parsed.category || fallbackCategory,
    rawTags: parsedTags,
  };
}

/** @param {string} content */
function parseHtmlFile(content) {
  const str = String(content);
  // Length-preserving ASCII-only lowercasing keeps character offsets aligned with `str`.
  const asciiLower = str.replace(/[A-Z]/g, (ch) => ch.toLowerCase());
  let rawTitle = null;
  let searchFrom = 0;

  while (searchFrom < asciiLower.length) {
    const openIdx = asciiLower.indexOf('<h1', searchFrom);
    if (openIdx < 0) break;
    const nextChar = asciiLower[openIdx + 3];
    if (
      nextChar === '>' ||
      nextChar === ' ' ||
      nextChar === '\t' ||
      nextChar === '\n' ||
      nextChar === '\r' ||
      nextChar === '\f'
    ) {
      const openEnd = str.indexOf('>', openIdx + 3);
      if (openEnd < 0) break;
      const relCloseIdx = asciiLower.slice(openEnd + 1).search(/<\/h1[\t\n\f\r ]*>/);
      if (relCloseIdx >= 0) {
        rawTitle = str.slice(openEnd + 1, openEnd + 1 + relCloseIdx);
      }
      break;
    }
    searchFrom = openIdx + 3;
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
  const ext = getExtension(filename);
  if (!literal && !ALLOWED_EXTENSIONS.includes(ext)) {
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

  if (literal) {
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
    title: cleanTitle.slice(0, 255),
    content: cleanContent,
    category: cleanCategory.slice(0, 100),
    tags: cleanTags.slice(0, 255),
  };
}

module.exports = {
  ALLOWED_EXTENSIONS,
  parseImportedFile,
};
