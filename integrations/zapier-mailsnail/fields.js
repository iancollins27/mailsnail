'use strict';

// The address fields of a recipient (`to`) or sender (`from`), and the body MailSnail takes.
const addressFields = (key, label) => [
  { key: `${key}_name`, label: `${label} Name`, required: true },
  { key: `${key}_company`, label: `${label} Company`, required: false },
  { key: `${key}_address_line1`, label: `${label} Address Line 1`, required: true },
  { key: `${key}_address_line2`, label: `${label} Address Line 2`, required: false },
  { key: `${key}_address_city`, label: `${label} City`, required: true },
  { key: `${key}_address_state`, label: `${label} State`, required: true, helpText: 'Two-letter code, such as NY.' },
  { key: `${key}_address_zip`, label: `${label} ZIP Code`, required: true },
];

const PARTS = ['name', 'company', 'address_line1', 'address_line2', 'address_city', 'address_state', 'address_zip'];

const address = (input, key) => {
  const out = {};
  for (const part of PARTS) {
    const value = input[`${key}_${part}`];
    if (value !== undefined && value !== null && String(value).trim() !== '') out[part] = String(value).trim();
  }
  return out;
};

module.exports = { addressFields, address };
