'use strict';

const { BASE } = require('../authentication');
const { addressFields, address } = require('../fields');

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const body = {
    to: address(input, 'to'),
    from: address(input, 'from'),
  };
  if (input.body_text) body.body_text = input.body_text;
  if (input.file_url) body.file_url = input.file_url;
  if (input.extra_service && input.extra_service !== 'none') body.extra_service = input.extra_service;
  if (input.color !== undefined && input.color !== null && input.color !== '') body.color = Boolean(input.color);
  if (input.double_sided !== undefined && input.double_sided !== null && input.double_sided !== '')
    body.double_sided = Boolean(input.double_sided);
  if (!body.body_text && !body.file_url) {
    throw new z.errors.Error('Give the letter as Letter Text or as a PDF URL.', 'missing_content', 400);
  }
  const response = await z.request({ url: `${BASE}/v1/preview`, method: 'POST', body });
  return response.data;
};

module.exports = {
  key: 'preview_letter',
  noun: 'Letter Proof',
  display: {
    label: 'Preview Letter',
    description:
      'Makes a PDF proof of a letter with its exact price. Free: nothing is mailed or charged. Mail it with Send Letter.',
  },
  operation: {
    perform,
    inputFields: [
      ...addressFields('to', 'Recipient'),
      ...addressFields('from', 'Sender'),
      {
        key: 'body_text',
        label: 'Letter Text',
        type: 'text',
        required: false,
        helpText: 'The letter, from the greeting to the signature. The date and both addresses are printed for you. Give this or a PDF URL.',
      },
      {
        key: 'file_url',
        label: 'PDF URL',
        required: false,
        helpText: 'A public URL of a finished US Letter PDF to print as it is. Give this or Letter Text.',
      },
      {
        key: 'extra_service',
        label: 'Mail Class',
        required: true,
        default: 'none',
        choices: {
          none: 'First-Class Mail',
          certified: 'Certified Mail',
          certified_return_receipt_electronic: 'Certified Mail with electronic return receipt',
          certified_return_receipt: 'Certified Mail with green card return receipt',
        },
      },
      { key: 'color', label: 'Print in Color', type: 'boolean', required: false, default: 'false' },
      { key: 'double_sided', label: 'Print on Both Sides', type: 'boolean', required: false },
    ],
    sample: {
      draft_id: 'drf_sample',
      proof_url: 'https://api.mailsnail.dev/proofs/sample.pdf',
      amount_cents: 121,
      pay_per_letter_cents: 151,
      currency: 'usd',
      kind: 'letter',
      to_deliverability: 'deliverable',
      expires_at: '2026-12-27T00:00:00Z',
      next_step: 'Show the proof and price, then call send with this draft_id.',
    },
    outputFields: [
      { key: 'draft_id', label: 'Draft ID' },
      { key: 'proof_url', label: 'Proof PDF URL' },
      { key: 'amount_cents', label: 'Price From Balance (cents)', type: 'integer' },
      { key: 'pay_per_letter_cents', label: 'Price by Card (cents)', type: 'integer' },
      { key: 'kind', label: 'Mail Class' },
      { key: 'to_deliverability', label: 'Recipient Deliverability' },
      { key: 'expires_at', label: 'Proof Expires At', type: 'datetime' },
    ],
  },
};
