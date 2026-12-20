# MailSnail on Zapier

A Zapier integration (Zapier Platform CLI, plain JavaScript) for the MailSnail REST API:
mail real USPS letters and Certified Mail from a Zap or from Zapier MCP.

| Kind | Key | What it does |
| --- | --- | --- |
| Action | `preview_letter` | PDF proof and exact price. Free: mails nothing, charges nothing. |
| Action | `send_letter` | Mails a previewed letter (by `draft_id`) from the key's prepaid balance. |
| Action | `cancel_letter` | Takes a letter back before printing starts. |
| Search | `verify_address` | USPS address check. Free. |
| Search | `find_letter` | Status and USPS tracking of a mailed letter. |

Auth is a MailSnail API key (`Authorization: Bearer msk_…`), tested with `GET /v1/balance`.
A key is made with `POST https://api.mailsnail.dev/v1/accounts`, no sign-up. A test key
(`POST /v1/accounts/test`, `msk_test_…`) runs every step and prints, mails and charges nothing:
that is the key to give Zapier's reviewers.

## Check it

    npm install
    npm test                                   # each step's request, no network
    npx zapier-platform-cli@19.4.0 validate    # structure

## Publish (needs the owner's Zapier account)

Zapier asks that the account that owns the integration has an email at the app's own
domain (publishing requirement 3.1 / 7.2), so sign up or add a team member with the
mailsnail.dev address.

    npx zapier-platform-cli@19.4.0 login
    npx zapier-platform-cli@19.4.0 register "MailSnail"   # once; writes .zapierapprc (not committed)
    npx zapier-platform-cli@19.4.0 push

Then at https://developer.zapier.com: upload the logo (256x256 PNG, `brand/` in the site repo),
category "Printing" or "Documents", and the homepage https://mailsnail.dev/?utm_source=zapier.
Publish > Submit for Review, with a test key as the reviewer's account. Zapier answers within
a week; the integration is listed as Beta for 90 days, then public.
