'use strict';

const { BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const token = encodeURIComponent(bundle.inputData.receipt_token);
  const response = await z.request({ url: `${BASE}/v1/letters/${token}/cancel`, method: 'POST' });
  return response.data;
};

module.exports = {
  key: 'cancel_letter',
  noun: 'Letter',
  display: {
    label: 'Cancel Letter',
    description: 'Takes a letter back before printing starts (usually possible for about a day) and returns its price to the balance.',
  },
  operation: {
    perform,
    inputFields: [{ key: 'receipt_token', label: 'Receipt Token', required: true, helpText: 'The Receipt Token from Send Letter.' }],
    sample: { id: 'ltr_sample', status: 'cancelled', balance_cents: 1500 },
  },
};
