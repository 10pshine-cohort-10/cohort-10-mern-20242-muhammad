'use strict';

const { expect } = require('chai');
const sinon = require('sinon');
const notesController = require('../../src/controllers/notesController');
const notesService = require('../../src/services/notesService');
const AppError = require('../../src/utils/AppError');

/**
 * @typedef {Object} MockResponse
 * @property {import('sinon').SinonStub} status
 * @property {import('sinon').SinonStub} json
 */

/**
 * Create a mock Express response object with Sinon stubs.
 * @returns {import('express').Response & MockResponse}
 */
function makeRes() {
  const status = sinon.stub();
  const json = sinon.stub();
  /** @type {MockResponse} */
  const res = { status, json };
  status.returns(res);
  json.returns(res);
  return /** @type {import('express').Response & MockResponse} */ (/** @type {unknown} */ (res));
}

describe('notesController (Unit Tests)', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('createNote should return 201 with created note', async () => {
    try {
      const req = {
        user: { userId: 10 },
        body: { title: 'My Note', content: '<p>Hello</p>', is_pinned: 1 },
      };
      const res = makeRes();
      const next = sinon.spy();

      const createdNote = { id: 1, user_id: 10, title: 'My Note', content: '<p>Hello</p>', is_pinned: 1 };
      sinon.stub(notesService, 'createNote').resolves(createdNote);

      await notesController.createNote(req, res, next);

      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.json.firstCall.args[0].data.note).to.deep.equal(createdNote);
    } catch (error) {
      throw error;
    }
  });

  it('createNote should accept a matching expected account header', async () => {
    try {
      const req = {
        user: { userId: 10 },
        headers: { 'x-expected-user-id': '10' },
        body: { title: 'My Note', content: '<p>Hello</p>' },
      };
      const res = makeRes();
      const next = sinon.spy();
      const createdNote = { id: 2, user_id: 10, title: 'My Note', content: '<p>Hello</p>' };
      sinon.stub(notesService, 'createNote').resolves(createdNote);

      await notesController.createNote(req, res, next);

      expect(res.status.calledWith(201)).to.equal(true);
      expect(next.called).to.equal(false);
    } catch (error) {
      throw error;
    }
  });

  it('createNote should reject a mismatched expected account header', async () => {
    try {
      const req = {
        user: { userId: 10 },
        headers: { 'x-expected-user-id': '11' },
        body: { title: 'My Note', content: '<p>Hello</p>' },
      };
      const res = makeRes();
      const next = sinon.spy();
      const createStub = sinon.stub(notesService, 'createNote').resolves({ id: 3, user_id: 10 });

      await notesController.createNote(req, res, next);

      expect(next.calledOnce).to.equal(true);
      expect(next.firstCall.args[0]).to.be.an.instanceOf(AppError);
      expect(next.firstCall.args[0].statusCode).to.equal(409);
      expect(next.firstCall.args[0].code).to.equal('ACCOUNT_CHANGED');
      expect(createStub.called).to.equal(false);
    } catch (error) {
      throw error;
    }
  });

  it('getAllNotes should return 200 with user notes list', async () => {
    try {
      /** @type {import('../../src/controllers/notesController').AuthenticatedNoteRequest} */
      const req = /** @type {import('../../src/controllers/notesController').AuthenticatedNoteRequest} */ (
        /** @type {unknown} */ ({
          user: { userId: 10, email: 'user10@example.com' },
          query: { search: 'plan', pinned: 'true', sort: 'newest' },
        })
      );
      const res = makeRes();
      const next = sinon.spy();

      const notesList = [{ id: 1, user_id: 10, title: 'Plan' }];
      const pagination = { page: 1, limit: 50, total: 1, totalPages: 1 };
      sinon.stub(notesService, 'getPaginatedNotesByUser').resolves({ items: notesList, pagination });

      await notesController.getAllNotes(req, res, next);

      expect(res.json.firstCall.args[0].success).to.equal(true);
      expect(res.json.firstCall.args[0].data.notes).to.deep.equal(notesList);
    } catch (error) {
      throw error;
    }
  });

  it('getNoteById should forward 404 AppError to next when note is missing or owned by another user', async () => {
    try {
      const req = {
        user: { userId: 20 },
        params: { id: '100' },
      };
      const res = makeRes();
      const next = sinon.spy();

      const notFoundErr = new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
      sinon.stub(notesService, 'getNoteById').rejects(notFoundErr);

      await notesController.getNoteById(req, res, next);

      expect(next.calledOnceWith(notFoundErr)).to.equal(true);
    } catch (error) {
      throw error;
    }
  });

  it('updateNote should return 200 with updated note', async () => {
    try {
      const req = {
        user: { userId: 10 },
        params: { id: '100' },
        body: { title: 'Updated' },
      };
      const res = makeRes();
      const next = sinon.spy();

      const updated = { id: 100, user_id: 10, title: 'Updated' };
      sinon.stub(notesService, 'updateNote').resolves(updated);

      await notesController.updateNote(req, res, next);

      expect(res.json.firstCall.args[0].success).to.equal(true);
      expect(res.json.firstCall.args[0].data.note).to.deep.equal(updated);
    } catch (error) {
      throw error;
    }
  });

  it('deleteNote should return 200 when note is deleted by owner', async () => {
    try {
      const req = {
        user: { userId: 10 },
        params: { id: '100' },
      };
      const res = makeRes();
      const next = sinon.spy();

      sinon.stub(notesService, 'deleteNote').resolves();

      await notesController.deleteNote(req, res, next);

      expect(res.json.firstCall.args[0].success).to.equal(true);
      expect(res.json.firstCall.args[0].message).to.equal('Note deleted successfully');
    } catch (error) {
      throw error;
    }
  });

  it('importNote should accept a matching expected account header', async () => {
    try {
      const req = {
        user: { userId: 10 },
        headers: { 'x-expected-user-id': '10' },
        body: { filename: 'ideas.txt', content: 'hello' },
      };
      const res = makeRes();
      const next = sinon.spy();
      const note = { id: 3, user_id: 10, title: 'ideas', content: '<p>hello</p>' };
      const importStub = sinon.stub(notesService, 'importNote').resolves(note);

      await notesController.importNote(req, res, next);

      expect(importStub.calledWith(10, req.body)).to.equal(true);
      expect(res.status.calledWith(201)).to.equal(true);
      expect(next.called).to.equal(false);
    } catch (error) {
      throw error;
    }
  });

  it('importNote rejects a mismatched expected account before creating the note', async () => {
    try {
      const req = {
        user: { userId: 10 },
        headers: { 'x-expected-user-id': '11' },
        body: { filename: 'ideas.txt', content: 'hello' },
      };
      const res = makeRes();
      const next = sinon.spy();
      const importStub = sinon.stub(notesService, 'importNote');

      await notesController.importNote(req, res, next);

      expect(importStub.called).to.equal(false);
      expect(next.firstCall.args[0]).to.be.instanceOf(AppError);
      expect(next.firstCall.args[0].statusCode).to.equal(409);
      expect(next.firstCall.args[0].code).to.equal('ACCOUNT_CHANGED');
    } catch (error) {
      throw error;
    }
  });
});
