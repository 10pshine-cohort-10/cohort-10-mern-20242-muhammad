import React from 'react';
import { render, screen } from '@testing-library/react';
import NoteEditor from '../../src/components/notes/NoteEditor';
import DOMPurify from 'dompurify';

/**
 * @typedef {Object} MockEditorOptions
 * @property {string} [content]
 */

/**
 * @typedef {Object} MockEditorApi
 * @property {() => string} getHTML
 * @property {() => unknown} chain
 * @property {(name: string) => boolean} isActive
 * @property {{ setContent: jest.Mock<void, [string, boolean?]> }} commands
 * @property {boolean} isFocused
 */

/** @type {MockEditorOptions | null} */
let lastEditorOptions = null;
/** @type {jest.Mock<void, [string, boolean?]>} */
const mockSetContent = jest.fn();

// Mock TipTap dependencies
jest.mock('@tiptap/react', () => ({
  /**
   * @param {MockEditorOptions} options
   * @returns {MockEditorApi}
   */
  useEditor: (options) => {
    lastEditorOptions = options;
    return {
      getHTML: () => options?.content || '<p>Editor content</p>',
      chain: () => ({
        focus: () => ({
          toggleBold: () => ({ run: jest.fn() }),
          toggleItalic: () => ({ run: jest.fn() }),
          toggleStrike: () => ({ run: jest.fn() }),
          toggleHeading: () => ({ run: jest.fn() }),
          toggleBulletList: () => ({ run: jest.fn() }),
          toggleOrderedList: () => ({ run: jest.fn() }),
          toggleCodeBlock: () => ({ run: jest.fn() })
        })
      }),
      isActive: () => false,
      commands: {
        setContent: mockSetContent
      },
      isFocused: false
    };
  },
  EditorContent: () => <div data-testid="editor-content">Mock Editor Area</div>
}));

jest.mock('@tiptap/starter-kit', () => ({}));
jest.mock('@tiptap/extension-placeholder', () => ({
  configure: () => ({})
}));

describe('NoteEditor Component', () => {
  beforeEach(() => {
    lastEditorOptions = null;
    mockSetContent.mockClear();
  });

  it('renders toolbar buttons and editor area', () => {
    render(<NoteEditor content="<p>Test</p>" onChange={jest.fn()} />);

    expect(screen.getByTitle(/Bold/i)).toBeInTheDocument();
    expect(screen.getByTitle(/Italic/i)).toBeInTheDocument();
    expect(screen.getByTitle(/Heading 1/i)).toBeInTheDocument();
    expect(screen.getByTestId('editor-content')).toBeInTheDocument();
  });

  describe('Security & XSS Sanitization', () => {
    it('sanitizes malicious script tags and event handlers before passing content to useEditor and setContent', () => {
      const maliciousPayload = '<p>Safe Text</p><script>alert("xss")</script><img src="x" onerror="alert(1)" />';
      const spySanitize = jest.spyOn(DOMPurify, 'sanitize');

      const { rerender } = render(<NoteEditor content={maliciousPayload} onChange={jest.fn()} />);

      expect(spySanitize).toHaveBeenCalledWith(maliciousPayload);
      expect(lastEditorOptions?.content).not.toContain('<script>');
      expect(lastEditorOptions?.content).not.toContain('onerror');
      expect(lastEditorOptions?.content).toContain('<p>Safe Text</p>');

      const updatedPayload = '<p>Updated</p><script>bad()</script><img src="y" onerror="bad()" />';
      rerender(<NoteEditor content={updatedPayload} onChange={jest.fn()} />);

      expect(mockSetContent).toHaveBeenCalled();
      const updatedArg = mockSetContent.mock.calls[mockSetContent.mock.calls.length - 1][0];
      expect(updatedArg).not.toContain('<script>');
      expect(updatedArg).not.toContain('onerror');
      expect(updatedArg).toContain('<p>Updated</p>');

      spySanitize.mockRestore();
    });
  });
});
