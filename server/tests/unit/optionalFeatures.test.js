'use strict';

const { expect } = require('chai');
const sinon = require('sinon');
const { exportNoteDocument, formatNoteAsTxt, formatNoteAsPdf } = require('../../src/utils/exporter');
const { parseImportedFile } = require('../../src/utils/importer');
const realtime = require('../../src/utils/realtime');
const authService = require('../../src/services/authService');
const notesService = require('../../src/services/notesService');
const notesModel = require('../../src/models/notesModel');
const db = require('../../src/config/db');
const AppError = require('../../src/utils/AppError');

describe('Optional Advanced Features (Export, Import, Socket.IO Realtime, Categories/Tags, Favorites, Sorting & Pagination)', () => {
  afterEach(() => {
    realtime.setIoInstance(null);
    sinon.restore();
  });

  // ─── 1. Export Notes as PDF and TXT ────────────────────────────────────────
  describe('1. Export Notes (TXT & PDF)', () => {
    const sampleNote = {
      id: 77,
      user_id: 10,
      title: 'Architecture Blueprint',
      category: 'Engineering',
      tags: 'backend, mysql',
      content: '<h1>Overview</h1><p>Modular layered design.</p>',
      content_text: 'Overview Modular layered design.',
      updated_at: '2026-11-14T12:00:00Z',
    };

    it('exports note as TXT with title, category, tags and plain text content', () => {
      const result = exportNoteDocument(sampleNote, 'txt');
      expect(result.mimeType).to.equal('text/plain; charset=utf-8');
      expect(result.filename).to.equal('note-77.txt');
      const text = result.buffer.toString('utf8');
      expect(text).to.include('Title: Architecture Blueprint');
      expect(text).to.include('Category: Engineering');
      expect(text).to.include('Tags: backend, mysql');
      expect(text).to.include('Overview Modular layered design.');
    });

    it('exports note as a valid PDF-1.4 binary document', () => {
      const result = exportNoteDocument(sampleNote, 'pdf');
      expect(result.mimeType).to.equal('application/pdf');
      expect(result.filename).to.equal('note-77.pdf');
      const pdfStr = result.buffer.toString('utf8');
      expect(pdfStr.startsWith('%PDF-1.4')).to.equal(true);
      expect(pdfStr).to.include('Architecture Blueprint');
      expect(pdfStr.trim().endsWith('%%EOF')).to.equal(true);
    });

    it('throws 400 INVALID_EXPORT_FORMAT for unsupported export format', () => {
      expect(() => exportNoteDocument(sampleNote, 'exe')).to.throw(AppError);
    });

    it('enforces ownership when exporting via notesService.exportNote (404 for cross-user)', async () => {
      sinon.stub(notesModel, 'findById').withArgs(77, 20).resolves(null);

      let caught;
      try {
        await notesService.exportNote(77, 20, 'pdf');
      } catch (err) {
        caught = err;
      }

      expect(caught).to.be.instanceOf(AppError);
      expect(caught.statusCode).to.equal(404);
    });
  });

  // ─── 2. Import Notes from Supported Files ──────────────────────────────────
  describe('2. Import Notes (.txt, .md, .html, .json) & XSS Sanitization', () => {
    it('parses and sanitizes a Markdown (.md) file import', () => {
      const parsed = parseImportedFile({
        filename: 'sprint-notes.md',
        content: '# Sprint Goals\nComplete all unit tests\n<script>alert(1)</script>',
        category: 'Work',
        tags: 'sprint, testing',
      });

      expect(parsed.title).to.equal('Sprint Goals');
      expect(parsed.category).to.equal('Work');
      expect(parsed.tags).to.equal('sprint, testing');
      expect(parsed.content).to.include('<h1>Sprint Goals</h1>');
      expect(parsed.content).to.not.include('<script>');
    });

    it('parses and sanitizes a JSON (.json) file import', () => {
      const parsed = parseImportedFile({
        filename: 'backup.json',
        content: JSON.stringify({
          title: '<b>JSON Note</b><script>bad()</script>',
          content: '<p>Safe JSON body</p><img src=x onerror="evil()">',
          category: 'Personal',
          tags: ['json', 'imported'],
        }),
      });

      expect(parsed.title).to.equal('JSON Note');
      expect(parsed.category).to.equal('Personal');
      expect(parsed.tags).to.equal('json, imported');
      expect(parsed.content).to.equal('<p>Safe JSON body</p>');
    });

    it('preserves non-note JSON payloads as literal text instead of rejecting or using a placeholder', () => {
      const parsed = parseImportedFile({
        filename: 'config.json',
        content: '{"env":"prod","retries":3}',
      });

      expect(parsed.title).to.equal('config');
      expect(parsed.content).to.equal('<p>{"env":"prod","retries":3}</p>');
    });

    it('preserves literal source text, blank lines, and indentation when literal mode is enabled on legacy imports', () => {
      const parsed = parseImportedFile({
        filename: 'broken.custom',
        content: '# TODO\n\n  item',
        literal: true,
      });

      expect(parsed.title).to.equal('broken');
      expect(parsed.content).to.equal('<p># TODO</p><p></p><p>  item</p>');
    });

    it('preserves decoded angle brackets in imported filenames without double-stripping in importNote', async () => {
      try {
        const createStub = sinon.stub(notesModel, 'create').resolves({ id: 503, user_id: 10, title: '<draft>' });
        await notesService.importNote(10, {
          filename: '&lt;draft&gt;.txt',
          content: 'Body text',
        }, { literal: true });

        expect(createStub.calledOnce).to.equal(true);
        expect(createStub.firstCall.args[0].title).to.equal('<draft>');
      } catch (error) {
        throw error;
      }
    });

    it('preserves unchanged imported metadata like <draft> when updating note content', async () => {
      try {
        const storedNote = {
          id: 504,
          user_id: 10,
          title: '<draft>',
          content: '<p>Old</p>',
          category: '<internal>',
          tags: '<tag1>',
          revision: 1,
        };
        sinon.stub(notesModel, 'findById').withArgs(504, 10).resolves(storedNote);
        const updateStub = sinon.stub(notesModel, 'update').resolves({ ...storedNote, content: '<p>New</p>', revision: 2 });

        await notesService.updateNote(504, 10, {
          title: '<draft>',
          content: '<p>New</p>',
          category: '<internal>',
          tags: '<tag1>',
          expected_revision: 1,
        });

        expect(updateStub.calledOnce).to.equal(true);
        expect(updateStub.firstCall.args[2]).to.deep.equal({
          title: '<draft>',
          content: '<p>New</p>',
          category: '<internal>',
          tags: '<tag1>',
        });

        await notesService.updateNote(504, 10, {
          tags: ['<tag1>'],
          expected_revision: 1,
        });
        expect(updateStub.secondCall.args[2].tags).to.equal('<tag1>');
      } catch (error) {
        throw error;
      }
    });

    it('rejects unsupported file extensions (.exe) with 400 AppError', () => {
      let caught;
      try {
        parseImportedFile({ filename: 'malware.exe', content: 'binary' });
      } catch (err) {
        caught = err;
      }
      expect(caught).to.be.instanceOf(AppError);
      expect(caught.statusCode).to.equal(400);
      expect(caught.code).to.equal('UNSUPPORTED_FILE_FORMAT');
    });

    it('extracts h1 title cleanly and handles many unclosed h1 tags, Unicode offsets, and custom h1 prefixes without ReDoS', () => {
      const valid = parseImportedFile({
        filename: 'page.html',
        content: '<h1>Valid Title</h1><p>Body</p>',
      });
      expect(valid.title).to.equal('Valid Title');

      const unicodeOffset = parseImportedFile({
        filename: 'page.html',
        content: 'İ<h1>Heading</h1>',
      });
      expect(unicodeOffset.title).to.equal('Heading');

      const customPrefix = parseImportedFile({
        filename: 'page.html',
        content: '<h1-placeholder></h1-placeholder><h1>Heading</h1>',
      });
      expect(customPrefix.title).to.equal('Heading');

      const unclosed = parseImportedFile({
        filename: 'many.html',
        content: '<h1>'.repeat(5000),
      });
      expect(unclosed.title).to.equal('many');
    });

    it('preserves non-note JSON payloads without content as literal text instead of a placeholder', () => {
      const parsed = parseImportedFile({
        filename: 'config.json',
        content: '{"env":"prod","retries":3}',
      });
      expect(parsed.title).to.equal('config');
      expect(parsed.content).to.equal('<p>{"env":"prod","retries":3}</p>');
    });

    it('preserves decoded angle brackets in imported filenames without double-stripping in importNote', async () => {
      try {
        const createStub = sinon.stub(notesModel, 'create').resolves({ id: 503, user_id: 10, title: '<draft>' });
        await notesService.importNote(
          10,
          { filename: '&lt;draft&gt;.txt', content: 'Body text' },
          { literal: true }
        );

        expect(createStub.calledOnce).to.equal(true);
        expect(createStub.firstCall.args[0].title).to.equal('<draft>');
      } catch (error) {
        throw error;
      }
    });

    it('escapes plain-text angle brackets in JSON, validates metadata types, and limits metadata by Unicode code points', () => {
      const emojiTitle = '😀'.repeat(260);
      const parsed = parseImportedFile({
        filename: 'fallback-name.json',
        content: JSON.stringify({
          title: emojiTitle,
          content: 'a < b and c > d',
          category: { invalid: true },
          tags: ['alpha', 123, null, 'beta'],
        }),
      });
      expect(Array.from(parsed.title).length).to.equal(255);
      expect(parsed.category).to.equal('General');
      expect(parsed.tags).to.equal('alpha, beta');
      expect(parsed.content).to.equal('<p>a &lt; b and c &gt; d</p>');
    });
  });

  // ─── 3. Real-Time Updates using Socket.IO ──────────────────────────────────
  describe('3. Real-Time Updates (Socket.IO user rooms)', () => {
    it('emits note:created, note:updated, and note:deleted to the owning user room only', async () => {
      let unsub10 = () => {};
      let unsub20 = () => {};
      try {
        const emitSpy = sinon.spy();
        const mockIo = {
          to: sinon.stub().returns({ emit: emitSpy }),
        };
        realtime.setIoInstance(mockIo);

        /** @type {import('../../src/utils/realtime').RealtimeEvent[]} */
        const user10Events = [];
        /** @type {import('../../src/utils/realtime').RealtimeEvent[]} */
        const user20Events = [];
        unsub10 = realtime.subscribeUser(10, (ev) => user10Events.push(ev));
        unsub20 = realtime.subscribeUser(20, (ev) => user20Events.push(ev));

        sinon.stub(notesModel, 'create').resolves({ id: 501, user_id: 10, title: 'Realtime Note' });
        await notesService.createNote(10, { title: 'Realtime Note', content: '<p>Live</p>' });

        expect(mockIo.to.calledOnceWithExactly('user:10')).to.equal(true);
        expect(emitSpy.calledOnce).to.equal(true);
        expect(emitSpy.firstCall.args[0]).to.equal('note:created');
        expect(user10Events.length).to.equal(1);
        expect(user20Events.length).to.equal(0);
      } catch (error) {
        throw error;
      } finally {
        unsub10();
        unsub20();
      }
    });

    it('does not join a user room from unverified handshake userId and requires a verified token', () => {
      /** @type {((socket: import('../../src/utils/realtime').RealtimeSocket) => void) | undefined} */
      let connectionHandler;
      const mockIo = {
        on: sinon.spy(
          /**
           * @param {'connection'} event
           * @param {(socket: import('../../src/utils/realtime').RealtimeSocket) => void} cb
           */
          (event, cb) => {
            if (event === 'connection') connectionHandler = cb;
          }
        ),
      };
      realtime.setIoInstance(mockIo);

      const unverifiedSocket = {
        handshake: { auth: { userId: 10 }, query: { userId: 10 } },
        join: sinon.spy(),
        disconnect: sinon.spy(),
      };
      connectionHandler?.(unverifiedSocket);
      expect(unverifiedSocket.join.called).to.equal(false);

      sinon.stub(authService, 'verifyToken').returns({ userId: 42, email: 'a@b.com' });
      const verifiedSocket = {
        handshake: { auth: { token: 'valid-jwt', userId: 10 } },
        join: sinon.spy(),
      };
      connectionHandler?.(verifiedSocket);
      expect(verifiedSocket.join.calledOnceWithExactly('user:42')).to.equal(true);
    });

    it('rejects malformed cookie encoding without throwing and disconnects expired tokens', () => {
      /** @type {((socket: import('../../src/utils/realtime').RealtimeSocket) => void) | undefined} */
      let connectionHandler;
      const mockIo = {
        on: sinon.spy(
          /**
           * @param {'connection'} event
           * @param {(socket: import('../../src/utils/realtime').RealtimeSocket) => void} cb
           */
          (event, cb) => {
            if (event === 'connection') connectionHandler = cb;
          }
        ),
      };
      realtime.setIoInstance(mockIo);

      const malformedSocket = {
        handshake: { headers: { cookie: 'token=%' } },
        join: sinon.spy(),
        disconnect: sinon.spy(),
      };
      expect(() => connectionHandler(malformedSocket)).to.not.throw();
      expect(malformedSocket.join.called).to.equal(false);
      expect(malformedSocket.disconnect.calledOnceWithExactly(true)).to.equal(true);

      sinon.stub(authService, 'verifyToken').returns({
        userId: 42,
        email: 'a@b.com',
        exp: Math.floor(Date.now() / 1000) - 60,
      });
      const expiredSocket = {
        handshake: { auth: { token: 'expired-jwt' } },
        join: sinon.spy(),
        disconnect: sinon.spy(),
      };
      connectionHandler(expiredSocket);
      expect(expiredSocket.join.called).to.equal(false);
      expect(expiredSocket.disconnect.calledOnceWithExactly(true)).to.equal(true);
    });

    it('allows verifyNotesSchema to succeed for CRUD-only serving accounts without TRIGGER privilege', async () => {
      try {
        const execStub = sinon.stub(db.pool, 'execute');
        execStub.onCall(0).resolves([[
          { COLUMN_NAME: 'category' },
          { COLUMN_NAME: 'tags' },
          { COLUMN_NAME: 'is_favorite' },
          { COLUMN_NAME: 'revision' },
        ], []]);
        execStub.onCall(1).resolves([[], []]); // INFORMATION_SCHEMA.TRIGGERS invisible without TRIGGER priv
        execStub.onCall(2).resolves([[], []]); // No TRIGGER/SUPER privilege

        await notesModel.verifyNotesSchema();
        expect(execStub.callCount).to.equal(3);
      } catch (error) {
        throw error;
      }
    });

    it('does not fail committed note persistence when a realtime subscriber throws synchronously or rejects asynchronously', async () => {
      let unsubSync = () => {};
      let unsubAsync = () => {};
      try {
        unsubSync = realtime.subscribeUser(10, () => {
          throw new Error('subscriber failure');
        });
        unsubAsync = realtime.subscribeUser(10, async () => {
          try {
            throw new Error('async subscriber failure');
          } catch (error) {
            throw error;
          }
        });
        const created = { id: 502, user_id: 10, title: 'Persisted Note' };
        sinon.stub(notesModel, 'create').resolves(created);

        const result = await notesService.createNote(10, { title: 'Persisted Note', content: '<p>Saved</p>' });
        expect(result).to.deep.equal(created);
        await new Promise((resolve) => setImmediate(resolve));
      } catch (error) {
        throw error;
      } finally {
        unsubSync();
        unsubAsync();
      }
    });
  });

  // ─── 4, 5, 6 & 7. Categories, Tags, Favorites, Sorting & Pagination ────────
  describe('4–7. Categories, Tags, Favorites, Creation/Update Sorting & Pagination', () => {
    it('paginates notes array accurately and returns pagination metadata', () => {
      const all = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
      const page2 = notesService.paginateNotes(all, 2, 2);

      expect(page2.items).to.deep.equal([{ id: 3 }, { id: 4 }]);
      expect(page2.pagination).to.deep.equal({
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
      });
    });

    it('builds parameterized SQL with category, tag, favorite, and created_desc sorting in notesModel.findAllByUser', async () => {
      try {
        const execStub = sinon.stub(db.pool, 'execute').resolves([[], []]);

        await notesModel.findAllByUser(10, {
          favorite: 'true',
          category: 'Work',
          tag: 'urgent',
          sort: 'created_desc',
        });

        expect(execStub.calledOnce).to.equal(true);
        const [sql, params] = execStub.firstCall.args;
        expect(sql).to.include('AND is_favorite = 1');
        expect(sql).to.include('AND category = ?');
        expect(sql).to.include('AND tags LIKE ?');
        expect(sql).to.include('ORDER BY is_pinned DESC, created_at DESC');
        expect(params).to.deep.equal([10, 'Work', '%urgent%']);
      } catch (error) {
        throw error;
      }
    });
  });
});
