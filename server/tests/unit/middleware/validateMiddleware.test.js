'use strict';

const { expect } = require('chai');
const { validationResult } = require('express-validator');
const { noteListValidation, updateNoteValidation } = require('../../../src/middleware/validateMiddleware');

async function validate(chains, req) {
  await Promise.all(chains.map((chain) => chain.run(req)));
  return validationResult(req);
}

describe('note query and revision validation', () => {
  for (const key of ['pinned', 'favorite', 'sort']) {
    it(`rejects repeated ${key} values`, async () => {
      const req = { query: { [key]: key === 'sort' ? ['newest', 'oldest'] : ['true', 'false'] }, body: {} };
      const result = await validate(noteListValidation, req);
      expect(result.isEmpty()).to.equal(false);
    });
  }

  it('rejects repeated expected_revision values', async () => {
    const req = { query: {}, body: { expected_revision: ['1', '2'] } };
    const result = await validate(updateNoteValidation, req);
    expect(result.isEmpty()).to.equal(false);
  });

  for (const revision of [3, '3']) {
    it(`accepts scalar revision ${String(revision)}`, async () => {
      const req = { query: {}, body: { expected_revision: revision } };
      const result = await validate(updateNoteValidation, req);
      expect(result.isEmpty()).to.equal(true);
      expect(req.body.expected_revision).to.equal(3);
    });
  }
});
