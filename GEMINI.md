# MailSnail: USPS letters and Certified Mail

This extension connects the MailSnail MCP server at https://api.mailsnail.dev/guest/mcp. It needs no account and no sign-in. It prints and mails real letters by USPS First-Class Mail or Certified Mail to US addresses.

## How to send a letter

1. Ask for the recipient's name and US mailing address, the sender's name and US return address, and what the letter should say. Write the letter and show it.
2. `verify_address` checks a US address with USPS (free).
3. `preview_letter` makes the real PDF proof and returns `proof_url`, the exact price (`price_cents`) and a `draft_id` (free; nothing is mailed or charged).
4. Show the person the proof link and the price. Wait for their approval.
5. `send_letter` with the `draft_id` returns `pay_url`. It charges nothing and mails nothing itself. Give the person `pay_url`: they pay for that one letter by card on a Stripe page, and the letter is mailed when they pay. You never handle a card.
6. `get_letter` with the same `draft_id` says `awaiting_payment` or mailed, with USPS tracking for Certified Mail. Do not say a letter was mailed before `get_letter` says so.

Services (`extra_service` on `preview_letter`): First-Class (leave it out), `certified`, `certified_return_receipt_electronic` (a signature PDF once signed for), `certified_return_receipt` (the green card). The proof gives the exact price before anything is charged. Current prices: https://mailsnail.dev/pricing

## Limits of this address

Typed text and US addresses only. A letter that is already a PDF: the person uploads it at https://mailsnail.dev/send (no account). A proof can be paid for for about 22 hours.

## Other ways in

- Nobody at the keyboard (a scheduled job, an unattended agent): an API key from one call, `POST https://api.mailsnail.dev/v1/accounts`, used at https://api.mailsnail.dev/key/mcp. Letters are paid from a prepaid balance a person funds, so the balance is the spending cap. A test key (`POST /v1/accounts/test`) mails and charges nothing.
- A MailSnail account (prepaid balance, PDFs by `file_url`, cancelling): `gemini mcp add --transport http mailsnail https://api.mailsnail.dev/mcp`, then `/mcp auth mailsnail` to sign in.

Full reference for agents: https://mailsnail.dev/llms.txt
