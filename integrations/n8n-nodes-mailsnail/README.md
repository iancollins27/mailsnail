# n8n-nodes-mailsnail

An [n8n](https://n8n.io) community node for [MailSnail](https://mailsnail.dev/?utm_source=n8n): mail real USPS letters and certified mail from a workflow. Check the address, get a free PDF proof with the exact price, mail it, track it.

MailSnail is a hosted service. Nothing runs on your machine but this node: every operation is one HTTPS request to `https://api.mailsnail.dev`.

## Operations

| Operation | What it does | Charges |
|---|---|---|
| Verify Address | Checks a US address against USPS records: `deliverable`, `undeliverable` or `unknown`, with the normalized address | nothing |
| Preview | Makes a PDF proof of the letter and returns `draft_id`, `proof_url` (the exact pages that would be mailed, link lasts 30 minutes) and `amount_cents`, the exact price | nothing |
| Send | Mails the proof named by `draft_id` at exactly the quoted price, from the key's prepaid balance. Returns `receipt_token` and `status_url`. A draft is mailed once: repeating the call returns the first answer | the proof's `amount_cents` |
| Get | A mailed letter's status by `receipt_token`, with USPS tracking for certified mail | nothing |
| Cancel | Takes a letter back before printing starts (usually possible for about a day) and returns its price to the balance | refunds |
| Get Balance | What is left on the key's balance and, when it is short, how a person adds funds | nothing |

Mail classes on Preview: First-Class, Certified Mail, Certified Mail with an electronic return receipt, Certified Mail with a green card return receipt. Options: color, double-sided. The letter is typed text that MailSnail lays out, or a public URL of a finished PDF. US addresses only.

## Credentials

The node uses a MailSnail API key, sent as `Authorization: Bearer`.

- Make a key with no sign-up: `curl -X POST https://api.mailsnail.dev/v1/accounts` returns `api_key` (shown once). A **test key** from `POST /v1/accounts/test` (starts with `msk_test_`) runs every operation and mails nothing, so a workflow can be built end to end before any money moves.
- A live key mails from a prepaid balance. Get Balance returns a Stripe page link when the balance is short; a person adds funds by card there. The node never sees card details.
- Prices: the proof's `amount_cents` is the exact price of that letter. Current list: https://mailsnail.dev/pricing?utm_source=n8n

## A typical workflow

1. **Verify Address** on the recipient. Stop if `deliverability` is `undeliverable`.
2. **Preview** with the recipient, the sender and the letter text (or a PDF URL). Keep `draft_id`; show `proof_url` and `amount_cents` to whoever approves.
3. **Send** with `draft_id`. Keep `receipt_token`.
4. **Get** with `receipt_token` later, or poll it until `status` says the letter was delivered.

Send answers `402` when the balance is short: nothing is mailed, and the body says what is missing. Add funds, then run Send again with the same `draft_id`.

## Installation

Community nodes: in n8n, **Settings → Community Nodes → Install**, package name `n8n-nodes-mailsnail`. Or `npm install n8n-nodes-mailsnail` in your n8n custom nodes folder. See [n8n's guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## More

- API reference: https://mailsnail.dev/developers?utm_source=n8n and https://mailsnail.dev/openapi.json
- Compatibility: n8n 1.x, Node.js 20.15 or later. No runtime dependencies.
- Source: this folder of https://github.com/iancollins27/mailsnail. Issues and pull requests welcome.
- License: MIT.
