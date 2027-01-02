'use strict';

// Each step's request, checked with a fake z (no network, no key).
const test = require('node:test');
const assert = require('node:assert');
const app = require('../index');
const auth = require('../authentication');

class FakeError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
const fakeZ = (data = {}) => {
  const calls = [];
  return { calls, errors: { Error: FakeError }, request: async (opts) => (calls.push(opts), { data }) };
};
const address = (key) => ({
  [`${key}_name`]: 'Jane Doe',
  [`${key}_address_line1`]: '1 Main St',
  [`${key}_address_line2`]: '',
  [`${key}_address_city`]: 'Brooklyn',
  [`${key}_address_state`]: 'NY',
  [`${key}_address_zip`]: '11201',
});

test('preview posts both addresses, the text and the mail class, and leaves blanks out', async () => {
  const z = fakeZ({ draft_id: 'd1' });
  const out = await app.creates.preview_letter.operation.perform(z, {
    inputData: { ...address('to'), ...address('from'), body_text: 'Hello', extra_service: 'certified' },
  });
  assert.equal(out.draft_id, 'd1');
  const [call] = z.calls;
  assert.equal(call.url, 'https://api.mailsnail.dev/v1/preview');
  assert.equal(call.method, 'POST');
  assert.deepEqual(call.body.to, { name: 'Jane Doe', address_line1: '1 Main St', address_city: 'Brooklyn', address_state: 'NY', address_zip: '11201' });
  assert.equal(call.body.extra_service, 'certified');
  assert.equal(call.body.body_text, 'Hello');
});

test('preview sends no extra_service for First-Class and refuses a letter with no content', async () => {
  const z = fakeZ({});
  await app.creates.preview_letter.operation.perform(z, { inputData: { ...address('to'), ...address('from'), file_url: 'https://x.test/a.pdf', extra_service: 'none' } });
  assert.equal('extra_service' in z.calls[0].body, false);
  await assert.rejects(
    app.creates.preview_letter.operation.perform(fakeZ(), { inputData: { ...address('to'), ...address('from') } }),
    /Letter Text or as a PDF URL/,
  );
});

test('send posts only the draft_id', async () => {
  const z = fakeZ({ status: 'queued' });
  await app.creates.send_letter.operation.perform(z, { inputData: { draft_id: 'd1' } });
  assert.deepEqual(z.calls[0], { url: 'https://api.mailsnail.dev/v1/letters', method: 'POST', body: { draft_id: 'd1' } });
});

test('find and cancel escape the receipt token', async () => {
  const z = fakeZ({ status: 'mailed' });
  const found = await app.searches.find_letter.operation.perform(z, { inputData: { receipt_token: 'a/b' } });
  assert.equal(found.length, 1);
  assert.equal(z.calls[0].url, 'https://api.mailsnail.dev/v1/letters/a%2Fb');
  await app.creates.cancel_letter.operation.perform(z, { inputData: { receipt_token: 'a/b' } });
  assert.equal(z.calls[1].url, 'https://api.mailsnail.dev/v1/letters/a%2Fb/cancel');
});

test('verify returns one result with an id', async () => {
  const z = fakeZ({ deliverability: 'deliverable' });
  const out = await app.searches.verify_address.operation.perform(z, { inputData: { address_line1: '1 Main St', address_city: 'Brooklyn', address_state: 'NY', address_zip: '11201' } });
  assert.equal(out[0].deliverability, 'deliverable');
  assert.ok(out[0].id);
});

test('the key goes in the Authorization header', () => {
  const req = auth.addApiKey({ url: 'x' }, null, { authData: { api_key: 'msk_test_abc' } });
  assert.equal(req.headers.Authorization, 'Bearer msk_test_abc');
});

test("a refusal shows MailSnail's own words and next step", () => {
  assert.throws(
    () => auth.explainErrors({ status: 402, data: { type: 'insufficient_balance', detail: 'Balance is short.', help: 'Add funds with POST /v1/billing/setup.' } }, { errors: { Error: FakeError } }),
    (e) => e.message === 'Balance is short. Add funds with POST /v1/billing/setup.' && e.status === 402,
  );
  const ok = { status: 200, data: {} };
  assert.equal(auth.explainErrors(ok, { errors: { Error: FakeError } }), ok);
});
