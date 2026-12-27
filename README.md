<img src="assets/logo.png" width="120" alt="MailSnail" />

# MailSnail

[![smoke](https://github.com/iancollins27/mailsnail/actions/workflows/smoke.yml/badge.svg)](https://github.com/iancollins27/mailsnail/actions/workflows/smoke.yml)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-iancollins27-mailsnail-40590ca2/badge.svg)](https://www.tensorblock.co/mcp/servers/github-iancollins27-mailsnail-40590ca2)


**Real USPS letters and Certified Mail from AI agents.** The official MailSnail MCP server, hosted and run by MailSnail, with three addresses, and the open-source, provider-agnostic gateway behind it that you can self-host.

Agents have every channel except one. They can email, text, call, and post to every feed — but until now, putting a real, postmarked envelope in a mailbox meant a human signing up for a print-provider account, provisioning API keys, and wiring billing. MailSnail closes that gap:

- **Three ways in, nothing to install.**
  - **No account:** `https://api.mailsnail.dev/guest/mcp`. The agent checks the address (`verify_address`), makes a free PDF proof with the exact price (`preview_letter`), and the person pays for that one letter by card on a link (`send_letter`). No sign-in, no card saved.
  - **API key, for unattended agents:** `https://api.mailsnail.dev/key/mcp`. `POST https://api.mailsnail.dev/v1/accounts` returns a key; a prepaid balance is the spending cap. A free `msk_test_` key checks addresses and makes proofs and never prints, mails or charges anything.
  - **Sign in:** `https://api.mailsnail.dev/mcp` (OAuth) for Claude, ChatGPT, Cursor, VS Code and Codex; letters draw on a prepaid balance.
- **Certified Mail with proof.** USPS tracking on every certified letter, and a return receipt either electronic (the signature PDF, linked from `get_letter` after delivery) or the physical green card.
- **No subscription or minimum.** One page today: First-Class $1.51 by card or $1.21 from a balance; Certified $8.83 / $8.61; with electronic return receipt $12.33 by card without an account ($11.83 by card with an account) / $11.64 from a balance; with the green card $14.42 / $14.27. The $0.50 no-account fee for the electronic receipt is returned after mailing if you paid us before December 17, 2026 at 23:00 UTC. The proof always shows the exact price before anything is charged. Full table: [mailsnail.dev/pricing](https://mailsnail.dev/pricing).
- **No lock-in, ever.** The provider layer is open and swappable: self-host the whole gateway against your own print-provider account, or chain providers for failover. The managed service is a convenience, not a cage.
- **Built for compliance mail.** Certified letters with `extra_service: "certified"` — the mail that legally *must* be physical (preliminary lien notices, legal notices) and must not miss its deadline because one print API had a bad day.

```bash
# no account, the person pays per letter by card
claude mcp add -t http mailsnail https://api.mailsnail.dev/guest/mcp
# or sign in: claude mcp add -t http mailsnail https://api.mailsnail.dev/mcp, then /mcp → mailsnail → Authenticate
# then: "Mail a thank-you letter to my aunt."
```

In Claude, press [Add to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=MailSnail&connectorUrl=https%3A%2F%2Fapi.mailsnail.dev%2Fmcp): it opens Claude's "Add custom connector" form with the name and address filled in, on every plan including Free. In ChatGPT, add `https://api.mailsnail.dev/mcp` as a custom MCP server. In Cursor, press [Add to Cursor](https://cursor.com/en/install-mcp?name=mailsnail&config=eyJ1cmwiOiJodHRwczovL2FwaS5tYWlsc25haWwuZGV2L21jcCJ9). In VS Code, press [Add to VS Code](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522mailsnail%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fapi.mailsnail.dev%252Fmcp%2522%257D). In Codex, run `codex mcp add mailsnail --url https://api.mailsnail.dev/mcp`, then `codex mcp login mailsnail`. Steps for every app: [mailsnail.dev/setup](https://mailsnail.dev/setup). Developers: [mailsnail.dev/developers](https://mailsnail.dev/developers). Running your own print-provider account instead? See [Ways to run it](#ways-to-run-it).

## Hosted connector and plugins

The quickest start needs no install. Add `https://api.mailsnail.dev/mcp` as a custom connector in Claude, ChatGPT, Cursor or any MCP client that supports remote servers, then sign in. Each app's setup steps are at [mailsnail.dev/setup](https://mailsnail.dev/setup).

[`plugins/mailsnail`](plugins/mailsnail) packages that connector with skills for sending letters, sending certified mail and tracking mail. It works in Claude (chat, Cowork and Claude Code) and in Cursor. To install it in Claude Code:

```text
/plugin marketplace add iancollins27/mailsnail
/plugin install mailsnail@mailsnail
```

## Packages

| Package | What it is |
|---|---|
| [`mailsnail`](packages/mailsnail) | MCP server — 11 tools (`doctor`, `verify_address`, `preview_letter`, `send_letter`, `send_postcard`, `get_balance`, `top_up`, `get_letter`, `get_postcard`, `list_letters`, `cancel_letter`) over any provider below. Works in Claude Code, Claude Desktop, Cursor, Codex CLI, OpenAI Agents SDK. |
| [`@mailsnail/core`](packages/core) | Provider-agnostic core: adapters for two print providers and for any MailSnail gateway, multi-provider failover router, request validation. Zero dependencies. |
| [`@mailsnail/gateway`](packages/gateway) | Self-hostable REST API: BYO provider credentials, `body_text`→PDF rendering, proofs, invocation logging. The managed service at `api.mailsnail.dev` runs the same wire protocol. |
| [`spec/`](spec) | The provider-neutral mail-piece schema + the failover-safety contract. Implement it and anything — including a print shop — becomes a MailSnail-compatible node. |

## Ways to run it

| Mode | Credentials | Paying | Good for |
|---|---|---|---|
| **hosted connector** (`api.mailsnail.dev/mcp`) | none; you sign in | you, per letter by card or from a balance | people in Claude, ChatGPT, Cursor; zero-setup |
| **managed** (stdio default) | none | agent, per piece (Stripe SPT) | agents that can mint an SPT |
| **gateway** | your own, on your server | your provider account | teams; PII stays in your infra |
| **single provider** (BYOK, `MAIL_PROVIDER`) | yours, local env | your provider account | direct control, one provider |
| **failover chain** | yours, per provider | your provider accounts | mail that must not miss deadlines |

Failover is deliberately conservative: a send moves to the next provider **only** when the failed provider guarantees nothing entered production and no money moved (`safeToRetry` — see [the spec](spec/README.md)). A duplicate certified letter is worse than an error.

## Running behind an egress proxy or allowlist

Sandboxed agents — CI runners, enterprise agent platforms, hosted agent sessions — usually sit behind an egress allowlist, and that is the environment managed mode is *for*. Two minutes of setup:

```bash
npx mailsnail doctor      # says exactly what it can and can't reach, and why. Free; never mails.
```

**Allow this host:**

| Mode | Host to permit | Port |
|---|---|---|
| managed (default) | `api.mailsnail.dev` | 443 (TCP / HTTPS `CONNECT`) |
| self-hosted gateway | whatever `MAIL_API_BASE_URL` points at | its port |
| click2mail (BYOK) | `rest.click2mail.com` | 443 |
| lob (BYOK) | `api.lob.com` | 443 |

Allowlist by **hostname**, not IP: the managed gateway runs on managed infrastructure and its addresses change without notice. If your policy is IP-only, self-host [`@mailsnail/gateway`](packages/gateway) on an address you control — that escape hatch is the whole point of the open provider layer.

**Through an HTTP proxy.** Node's `fetch` ignores `HTTPS_PROXY` unless you tell it not to, so an allowlisted gateway can still time out silently. Either:

```bash
export NODE_USE_ENV_PROXY=1        # Node >= 22.21
export HTTPS_PROXY=http://proxy.example:8080
```

or install `undici` alongside `mailsnail` (`npm i undici`) and MailSnail routes through `HTTPS_PROXY`/`HTTP_PROXY`/`ALL_PROXY` itself, honoring `NO_PROXY`. `mailsnail doctor` tells you which of these is actually in effect.

**TLS-inspecting proxy?** Point `NODE_EXTRA_CA_CERTS` at your organization's CA bundle.

**When it's blocked anyway**, the failure says so instead of guessing: transport errors carry a `code` of `unreachable`, `egress_blocked`, or `tls_untrusted`, plus the exact `host:port` to permit. Any of those codes means the request never reached the backend — nothing mailed, nothing was charged, and the fix is network policy, not your account.

## Safety

- Dry-run by default everywhere; live mail requires an explicit `MAIL_MCP_ALLOW_LIVE=1`.
- Per-session spend caps in the MCP server; auto-refund in managed mode when a paid piece fails to mail.
- `preview_letter` returns a proof PDF and exact price before anything is charged — show it to your user first.
- Don't use this for spam, harassment, or fraud. Provider terms and USPS regulations apply; managed mode enforces its own abuse screening.

## Why open source

You're letting software put paper in mailboxes and spend money doing it. Read the code. Run it yourself with your own provider account for free. Use managed mode when you'd rather not hold credentials at all. If we ever disappoint you, point `MAIL_PROVIDER` at your own print account and your mail keeps moving — that's the deal, and it's enforceable because this repo exists.

## Status

Early. US-only today. Hosted service: first-class letters and certified mail (postcards are not offered on the hosted service; the self-host package still has postcard tools). The managed API, the three hosted MCP addresses, the self-host gateway and two print-provider adapters are live; additional adapters are next — [CONTRIBUTING.md](CONTRIBUTING.md) has the adapter guide if you want one sooner.

## License

MIT.
