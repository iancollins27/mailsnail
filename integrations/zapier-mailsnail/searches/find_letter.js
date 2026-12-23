'use strict';

const { BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const token = encodeURIComponent(bundle.inputData.receipt_token);
  const response = await z.request({ url: `${BASE}/v1/letters/${token}` });
  return response.data ? [response.data] : [];
};

module.exports = {
  key: 'find_letter',
  noun: 'Letter',
  display: {
    label: 'Find Letter',
    description: 'Finds a mailed letter by its receipt token: its status and, for Certified Mail, the USPS tracking number and return receipt.',
  },
  operation: {
    perform,
    inputFields: [{ key: 'receipt_token', label: 'Receipt Token', required: true, helpText: 'The Receipt Token from Send Letter.' }],
    sample: { id: 'ltr_sample', status: 'mailed', receipt_token: 'rcpt_sample' },
  },
};
