'use strict';

const { BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const response = await z.request({
    url: `${BASE}/v1/letters`,
    method: 'POST',
    body: { draft_id: bundle.inputData.draft_id },
  });
  return response.data;
};

module.exports = {
  key: 'send_letter',
  noun: 'Letter',
  display: {
    label: 'Send Letter',
    description:
      "Mails a previewed letter by USPS, exactly as its proof, at the quoted price, paid from the key's prepaid balance. A draft is mailed once.",
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'draft_id',
        label: 'Draft ID',
        required: true,
        helpText: 'The Draft ID from Preview Letter, made with the same API key. If the balance is short, the step stops and says how a person adds funds.',
      },
    ],
    sample: {
      id: 'ltr_sample',
      status: 'queued',
      test_mode: false,
      amount_charged_cents: 121,
      currency: 'usd',
      balance_cents: 1379,
      receipt_token: 'rcpt_sample',
      status_url: 'https://api.mailsnail.dev/v1/letters/rcpt_sample',
    },
    outputFields: [
      { key: 'id', label: 'Letter ID' },
      { key: 'status', label: 'Status' },
      { key: 'test_mode', label: 'Test Mode', type: 'boolean' },
      { key: 'amount_charged_cents', label: 'Charged (cents)', type: 'integer' },
      { key: 'balance_cents', label: 'Balance Left (cents)', type: 'integer' },
      { key: 'receipt_token', label: 'Receipt Token' },
      { key: 'status_url', label: 'Status URL' },
    ],
  },
};
