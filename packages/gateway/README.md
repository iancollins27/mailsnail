# @mailsnail/gateway

A self-hostable physical-mail REST API. Bring your own print-provider
credentials; get the same wire protocol as Mailsnail's managed service
(`api.mailsnail.dev`) on your own infrastructure — no payments layer, because
your provider account is the one being billed. PII never leaves your servers.

```bash
MAIL_PROVIDER=click2mail \
CLICK2MAIL_USERNAME=... CLICK2MAIL_PASSWORD=... \
npx @mailsnail/gateway
# [mailsnail-gateway] listening on 127.0.0.1:8080 (provider=click2mail, mode=TEST, key=none, ...)
```

**Protect it.** The gateway mails letters on your print account, so anyone who
can call it can spend your money. Set `GATEWAY_API_KEY` to a long random
string and every route except `/healthz` and the proof links needs
`Authorization: Bearer <that key>`; the MCP server sends its
`MAILSNAIL_API_KEY` that way, so give it the same value:

```bash
export GATEWAY_API_KEY=$(openssl rand -hex 32)
echo "$GATEWAY_API_KEY"   # copy this into the MCP server's MAILSNAIL_API_KEY
```

Without a key the gateway listens on `127.0.0.1` only and answers only
requests addressed to `localhost`, and a LIVE gateway will not start on a
network address without one. Under Docker that means a key is required:
without one the gateway binds the container's own loopback and the published
port cannot reach it.

Or with failover across providers (see [the spec](../../spec/README.md) for
when a send is allowed to move to the next provider):

```bash
MAIL_PROVIDERS=click2mail,lob \
CLICK2MAIL_USERNAME=... CLICK2MAIL_PASSWORD=... LOB_API_KEY=live_... \
MAIL_ALLOW_LIVE=1 npx @mailsnail/gateway   # with GATEWAY_API_KEY exported, as below
```

Docker:

```bash
docker build -t mailsnail-gateway packages/gateway
docker run -p 8080:8080 -e GATEWAY_API_KEY=... -e MAIL_PROVIDER=click2mail \
  -e CLICK2MAIL_USERNAME=... -e CLICK2MAIL_PASSWORD=... mailsnail-gateway
```

## Routes

| Route | What it does |
|---|---|
| `GET /healthz` | `{ ok, mode, provider }` |
| `POST /v1/verify` | Check a US address against USPS records |
| `POST /v1/preview` | Draft + hosted proof PDF, nothing mailed. Returns `draft_id` (drafting providers) or a render-only proof |
| `GET /v1/preview/:token` | The proof PDF (30-min TTL, credential-free) |
| `POST /v1/letters` | Send a letter (`body_text` is rendered server-side, or pass `file_url`, a PDF on the public Internet; private and local addresses are refused; the download goes direct, not through an HTTP proxy); `{ draft_id }` confirms a preview |
| `GET /v1/letters/:id` | Provider status for a piece |
| `DELETE /v1/letters/:id` | Cancel before production (provider windows apply) |
| `POST /v1/postcards` | Send a postcard |

Request/response shapes are pinned by
[`spec/mailpiece.schema.json`](../../spec/mailpiece.schema.json).

## Pointing the MCP server at your gateway

```json
"env": {
  "MAIL_PROVIDER": "gateway",
  "MAIL_API_BASE_URL": "https://mail.internal.example.com",
  "MAILSNAIL_API_KEY": "<your GATEWAY_API_KEY>"
}
```

Agents get the same 7 tools; your gateway does the rendering and talks to
your provider account.

## Env

| Variable | Default | Purpose |
|---|---|---|
| `MAIL_PROVIDER` / `MAIL_PROVIDERS` | — (required) | Which core provider(s) to run. `click2mail`, `lob`, or a comma-separated failover chain. |
| `MAIL_ALLOW_LIVE` | `0` | Must be `1` for real mail. Otherwise drafts/dry-runs only. (`MAIL_API_ALLOW_LIVE` is honored as an alias.) |
| `GATEWAY_API_KEY` | — | Required as a Bearer key on every route but `/healthz` and proof links. Without it the gateway listens on 127.0.0.1 only. |
| `GATEWAY_HOST` | `0.0.0.0` with a key, `127.0.0.1` without | Listen address. LIVE mode refuses a network address without a key. |
| `PORT` | `8080` | Listen port. |
| `PUBLIC_BASE_URL` | `http://localhost:PORT` | External base URL used in returned `proof_url`s. |
| provider creds | — | `CLICK2MAIL_USERNAME`/`CLICK2MAIL_PASSWORD`, `LOB_API_KEY` — per provider. |

## Observability

One JSON line per invocation on stdout (`evt: "invocation"` — route, status,
duration, piece kind, provider, mode). Local only; nothing phones home.

## What the managed service adds on top

Same protocol, plus: pay-per-piece billing over Stripe SPT / HTTP 402 (so
agents need no account at all), auto-refund when a paid piece fails to mail,
and abuse screening. Self-host when you want control and your own provider
rates; use managed when you want zero setup.

MIT.
