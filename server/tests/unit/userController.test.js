'use strict';

const { expect } = require('chai');
const sinon = require('sinon');
const userController = require('../../src/controllers/userController');
const userModel = require('../../src/models/userModel');
const authService = require('../../src/services/authService');
const db = require('../../src/config/db');
const AppError = require('../../src/utils/AppError');

/**
 * @typedef {Object} MockResponse
 * @property {import('sinon').SinonStub} status
 * @property {import('sinon').SinonStub} json
 */

/**
 * Create a mock Express response double.
 * @returns {MockResponse}
 */
function makeRes() {
  /** @type {any} */
  const res = {};
  res.status = sinon.stub().returns(res);
  res.json = sinon.stub().returns(res);
  return res;
}

describe('userController (Unit Tests)', () => {
  afterEach(() => {
    sinon.restore();
  });

  // ─── getProfile ─────────────────────────────────────────────────────────────
  describe('getProfile', () => {
    it('should return user profile when user exists', async () => {
      try {
        const req = { user: { userId: 1, email: 'user@example.com' } };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findById').resolves({
          id: 1,
          username: 'testuser',
          email: 'user@example.com',
        });

        await userController.getProfile(req, res, next);

        expect(res.json.calledOnce).to.equal(true);
        const payload = res.json.firstCall.args[0];
        expect(payload.success).to.equal(true);
        expect(payload.data.user.username).to.equal('testuser');
        expect(next.called).to.equal(false);
      } catch (error) {
        throw error;
      }
    });

    it('should call next with 404 when user does not exist', async () => {
      try {
        const req = { user: { userId: 999, email: 'missing@example.com' } };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findById').resolves(null);

        await userController.getProfile(req, res, next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err).to.be.an.instanceOf(AppError);
        expect(err.statusCode).to.equal(404);
        expect(err.code).to.equal('USER_NOT_FOUND');
      } catch (error) {
        throw error;
      }
    });

    it('should forward database errors to next()', async () => {
      try {
        const req = { user: { userId: 1 } };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findById').rejects(new Error('DB failure'));

        await userController.getProfile(req, res, next);

        expect(next.calledOnce).to.equal(true);
        expect(next.firstCall.args[0].message).to.equal('DB failure');
      } catch (error) {
        throw error;
      }
    });
  });

  // ─── updateProfile ──────────────────────────────────────────────────────────
  describe('updateProfile', () => {
    it('should return 404 when user is not found', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: { username: 'newname' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves(null);

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        expect(next.firstCall.args[0].statusCode).to.equal(404);
      } catch (error) {
        throw error;
      }
    });

    it('should throw 400 PASSWORD_REQUIRED if changing email without current password', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'old@example.com' },
          body: { email: 'new@example.com' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          email: 'old@example.com',
          password_hash: 'hashed',
        });

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err.statusCode).to.equal(400);
        expect(err.code).to.equal('PASSWORD_REQUIRED');
      } catch (error) {
        throw error;
      }
    });

    it('should throw 400 INVALID_PASSWORD if current password verification fails', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'old@example.com' },
          body: { email: 'new@example.com', currentPassword: 'wrongpassword' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          email: 'old@example.com',
          password_hash: 'hashed',
        });
        sinon.stub(authService, 'verifyPassword').resolves(false);

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err.statusCode).to.equal(400);
        expect(err.code).to.equal('INVALID_PASSWORD');
      } catch (error) {
        throw error;
      }
    });

    it('should leave the profile unchanged when the requested new password is the current password', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: {
            username: 'newname',
            currentPassword: 'samePassword1',
            newPassword: 'samePassword1',
          },
        };
        const res = makeRes();
        const next = sinon.spy();
        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          username: 'oldname',
          email: 'user@example.com',
          password_hash: 'hashed',
        });
        sinon.stub(authService, 'verifyPassword').resolves(true);
        const updateProfileStub = sinon.stub(userModel, 'updateProfile').resolves();
        const transactionStub = sinon.stub(db, 'transaction');

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.firstCall.args[0].code).to.equal('SAME_PASSWORD');
        expect(updateProfileStub.called).to.equal(false);
        expect(transactionStub.called).to.equal(false);
      } catch (error) {
        throw error;
      }
    });

    it('should throw 409 if new email is already in use by another user', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'old@example.com' },
          body: { email: 'taken@example.com', currentPassword: 'correctpassword' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          email: 'old@example.com',
          password_hash: 'hashed',
        });
        sinon.stub(userModel, 'findByEmail').withArgs('taken@example.com').resolves({
          id: 2,
          email: 'taken@example.com',
        });
        sinon.stub(authService, 'verifyPassword').resolves(true);

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err.statusCode).to.equal(409);
        expect(err.code).to.equal('DUPLICATE_ENTRY');
      } catch (error) {
        throw error;
      }
    });

    it('should throw 409 if new username is already taken by another user', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: { username: 'takenname' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          username: 'oldname',
          email: 'user@example.com',
        });
        sinon.stub(userModel, 'findByUsername').resolves({
          id: 2,
          username: 'takenname',
        });

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err.statusCode).to.equal(409);
        expect(err.code).to.equal('DUPLICATE_ENTRY');
      } catch (error) {
        throw error;
      }
    });

    it('should update profile and change password successfully', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: {
            username: 'updatedname',
            currentPassword: 'oldPassword1',
            newPassword: 'newPassword2',
          },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          username: 'oldname',
          email: 'user@example.com',
          password_hash: 'hashed',
        });
        sinon.stub(userModel, 'findByUsername').resolves(null);
        sinon.stub(authService, 'verifyPassword').resolves(true);
        sinon.stub(authService, 'hashPassword').resolves('newhashed');
        /** @typedef {{ execute: import('sinon').SinonStub }} TestConnectionDouble */
        /** @type {TestConnectionDouble} */
        const fakeConn = { execute: sinon.stub().resolves() };
        sinon.stub(db, 'transaction').callsFake(
          /**
           * @param {(connection: import('mysql2/promise').PoolConnection) => Promise<unknown>} callback
           * @returns {Promise<unknown>}
           */
          async (callback) =>
            callback(/** @type {import('mysql2/promise').PoolConnection} */ (
              /** @type {unknown} */ (fakeConn)
            ))
        );
        const updatePasswordStub = sinon.stub(userModel, 'updatePassword').resolves();
        const updateProfileStub = sinon.stub(userModel, 'updateProfile').resolves();
        sinon.stub(userModel, 'findById').resolves({
          id: 1,
          username: 'updatedname',
          email: 'user@example.com',
        });

        await userController.updateProfile(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(updateProfileStub.calledOnceWithExactly(1, { username: 'updatedname', email: null }, fakeConn)).to.equal(true);
        expect(updatePasswordStub.calledOnceWithExactly(1, 'newhashed', fakeConn)).to.equal(true);
        expect(res.json.calledOnce).to.equal(true);
        expect(next.called).to.equal(false);
      } catch (error) {
        throw error;
      }
    });
  });

  // ─── changePassword ─────────────────────────────────────────────────────────
  describe('changePassword', () => {
    it('should return 404 when user is not found', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'missing@example.com' },
          body: { currentPassword: 'p1', newPassword: 'p2' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves(null);

        await userController.changePassword(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        expect(next.firstCall.args[0].statusCode).to.equal(404);
      } catch (error) {
        throw error;
      }
    });

    it('should throw 400 SAME_PASSWORD when new password matches current password', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: { currentPassword: 'samePassword1', newPassword: 'samePassword1' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          email: 'user@example.com',
          password_hash: 'hash',
        });
        sinon.stub(authService, 'verifyPassword').resolves(true);

        await userController.changePassword(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(next.calledOnce).to.equal(true);
        const err = next.firstCall.args[0];
        expect(err.statusCode).to.equal(400);
        expect(err.code).to.equal('SAME_PASSWORD');
      } catch (error) {
        throw error;
      }
    });

    it('should change password successfully', async () => {
      try {
        const req = {
          user: { userId: 1, email: 'user@example.com' },
          body: { currentPassword: 'oldPassword1', newPassword: 'newPassword2' },
        };
        const res = makeRes();
        const next = sinon.spy();

        sinon.stub(userModel, 'findByIdWithPassword').resolves({
          id: 1,
          email: 'user@example.com',
          password_hash: 'hash',
        });
        sinon.stub(authService, 'verifyPassword').resolves(true);
        sinon.stub(authService, 'hashPassword').resolves('newhash');
        const updatePasswordStub = sinon.stub(userModel, 'updatePassword').resolves();

        await userController.changePassword(/** @type {any} */ (req), /** @type {any} */ (res), next);

        expect(updatePasswordStub.calledOnceWithExactly(1, 'newhash', null)).to.equal(true);
        expect(res.json.calledOnce).to.equal(true);
        expect(next.called).to.equal(false);
      } catch (error) {
        throw error;
      }
    });
  });
});
