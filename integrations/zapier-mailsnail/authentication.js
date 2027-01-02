'use strict';

// A MailSnail API key. msk_live_… mails from the key's prepaid balance;
// msk_test_… runs every step and prints, mails and charges nothing.
// A key is made with one call, no sign-up: POST https://api.mailsnail.dev/v1/accounts.
const BASE = 'https://api.mailsnail.dev';

const test = async (z) => {
  const response = await z.request({ url: `${BASE}/v1/balance` });
  return response.data;
};

const addApiKey = (request, z, bundle) => {
  if (bundle.authData && bundle.authData.api_key) {
    request.headers = request.headers || {};
    request.headers.Authorization = `Bearer ${bundle.authData.api_key}`;
    request.headers.Accept = 'application/json';
  }
  return request;
};

// MailSnail answers a refusal with a JSON body that says what to do next
// (detail, help or next_step). Show that to the person instead of a bare status.
const explainErrors = (response, z) => {
  if (response.status >= 400) {
    let body = {};
    try {
      body = typeof response.data === 'object' && response.data ? response.data : JSON.parse(response.content || '{}');
    } catch (e) {
      body = {};
    }
    const message =
      body.detail || body.error_description || body.message || body.error || `MailSnail answered ${response.status}`;
    const next = body.help || body.next_step;
    const text = next ? `${message} ${typeof next === 'string' ? next : JSON.stringify(next)}` : message;
    throw new z.errors.Error(text, String(body.type || body.error || response.status), response.status);
  }
  return response;
};

module.exports = {
  BASE,
  addApiKey,
  explainErrors,
  config: {
    type: 'custom',
    fields: [
      {
        key: 'api_key',
        label: 'API Key',
        required: true,
        type: 'password',
        helpText:
          'A MailSnail API key. Make one at no cost with `POST https://api.mailsnail.dev/v1/accounts` (no sign-up); it is shown once. Keys starting `msk_test_` make real proofs and mail nothing. [How to get a key](https://mailsnail.dev/developers?utm_source=zapier#api-key)',
      },
    ],
    test,
  },
};
