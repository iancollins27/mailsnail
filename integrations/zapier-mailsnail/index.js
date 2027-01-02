'use strict';

const authentication = require('./authentication');
const previewLetter = require('./creates/preview_letter');
const sendLetter = require('./creates/send_letter');
const cancelLetter = require('./creates/cancel_letter');
const findLetter = require('./searches/find_letter');
const verifyAddress = require('./searches/verify_address');

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,
  authentication: authentication.config,
  beforeRequest: [authentication.addApiKey],
  afterResponse: [authentication.explainErrors],
  triggers: {},
  creates: {
    [previewLetter.key]: previewLetter,
    [sendLetter.key]: sendLetter,
    [cancelLetter.key]: cancelLetter,
  },
  searches: {
    [findLetter.key]: findLetter,
    [verifyAddress.key]: verifyAddress,
  },
};
