'use strict';

const { expect } = require('chai');
const { validationResult } = require('express-validator');
const { noteListValidation, updateNoteValidation } = require('../../../src/middleware/validateMiddleware');

/**
 * @param {import('express-validator').ValidationChain[]} chains
 * @param {import('express').Request & { query: Record<string, unknown>, body: Record<string, unknown> }} req
 */
async function validate(chains, req) {
  try {
    await Promise.all(chains.map((chain) => chain.run(req)));
    return validationResult(req);
  } catch (error) {
    throw error;
  }
}

describe('note query and revision validation', () => {
  for (const key of ['pinned', 'favorite', 'sort']) {
    it(`rejects repeated ${key} values`, async () => {
      try {
        const req = { query: { [key]: key === 'sort' ? ['newest', 'oldest'] : ['true', 'false'] }, body: {} };
        const result = await validate(noteListValidation, req);
        expect(result.isEmpty()).to.equal(false);
      } catch (error) {
        throw error;
      }
    });
  }

  it('rejects repeated expected_revision values', async () => {
    try {
      const req = { query: {}, body: { expected_revision: ['1', '2'] } };
      const result = await validate(updateNoteValidation, req);
      expect(result.isEmpty()).to.equal(false);
    } catch (error) {
      throw error;
    }
  });

  for (const key of ['expected_is_pinned', 'expected_is_favorite']) {
    it(`rejects repeated ${key} values`, async () => {
      try {
        const req = { query: {}, body: { [key]: ['0', '1'] } };
        const result = await validate(updateNoteValidation, req);
        expect(result.isEmpty()).to.equal(false);
      } catch (error) {
        throw error;
      }
    });
  }

  for (const revision of [3, '3']) {
    it(`accepts scalar revision ${String(revision)}`, async () => {
      try {
        const req = { query: {}, body: { expected_revision: revision } };
        const result = await validate(updateNoteValidation, req);
        expect(result.isEmpty()).to.equal(true);
        expect(req.body.expected_revision).to.equal(3);
      } catch (error) {
        throw error;
      }
    });
  }

  for (const flag of [0, 1, '0', '1']) {
    it(`accepts scalar expected flag ${String(flag)}`, async () => {
      try {
        const req = { query: {}, body: { expected_is_pinned: flag } };
        const result = await validate(updateNoteValidation, req);
        expect(result.isEmpty()).to.equal(true);
        expect(req.body.expected_is_pinned).to.equal(Number(flag));
      } catch (error) {
        throw error;
      }
    });
  }
});
