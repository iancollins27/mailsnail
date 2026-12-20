'use strict';

const { BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const i = bundle.inputData;
  const body = {};
  for (const k of ['address_line1', 'address_line2', 'address_city', 'address_state', 'address_zip']) {
    if (i[k]) body[k] = String(i[k]).trim();
  }
  const response = await z.request({ url: `${BASE}/v1/verify`, method: 'POST', body });
  return [Object.assign({ id: [body.address_line1, body.address_zip].join('|') }, response.data)];
};

module.exports = {
  key: 'verify_address',
  noun: 'Address',
  display: {
    label: 'Verify Address',
    description: 'Checks a US mailing address against USPS records and returns it normalized. Free: never charges, never mails.',
  },
  operation: {
    perform,
    inputFields: [
      { key: 'address_line1', label: 'Address Line 1', required: true },
      { key: 'address_line2', label: 'Address Line 2', required: false },
      { key: 'address_city', label: 'City', required: true },
      { key: 'address_state', label: 'State', required: true, helpText: 'Two-letter code, such as NY.' },
      { key: 'address_zip', label: 'ZIP Code', required: true },
    ],
    sample: {
      id: '1 Main St|11201',
      deliverability: 'deliverable',
      normalized: { address_line1: '1 MAIN ST', address_city: 'BROOKLYN', address_state: 'NY', address_zip: '11201-1234' },
    },
  },
};
