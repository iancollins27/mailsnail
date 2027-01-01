#!/usr/bin/env node
// Run a Mailsnail gateway from env config.
//
//   MAIL_PROVIDER=click2mail CLICK2MAIL_USERNAME=... CLICK2MAIL_PASSWORD=... \
//   MAIL_ALLOW_LIVE=0 npx mailsnail-gateway
//
// MAIL_API_ALLOW_LIVE is honored as an alias of MAIL_ALLOW_LIVE for parity
// with the managed deployment's env naming.
//
// Access: set GATEWAY_API_KEY and every mail route needs it as a Bearer key.
// Without a key the gateway listens on 127.0.0.1 only and answers only requests
// addressed to localhost; GATEWAY_HOST can override the address,
// but a LIVE gateway refuses to start on a network address without a key.

import { createProvider } from "@mailsnail/core";
import { createGatewayApp } from "./app.js";

const PORT = Number(process.env.PORT ?? 8080);
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL ?? `http://localhost:${PORT}`;

const env = {
  ...process.env,
  MAIL_ALLOW_LIVE: process.env.MAIL_ALLOW_LIVE ?? process.env.MAIL_API_ALLOW_LIVE,
};

// A self-hosted gateway must talk to a real print provider — pointing it at
// another gateway (managed mode) would just be a proxy. Default to requiring
// an explicit provider choice.
if (!env.MAIL_PROVIDER && !env.MAIL_PROVIDERS) {
  console.error(
    "[mailsnail-gateway] set MAIL_PROVIDER=click2mail|lob (or MAIL_PROVIDERS=a,b for failover) plus that provider's credentials.",
  );
  process.exit(1);
}

let provider;
try {
  provider = createProvider(env);
} catch (err) {
  console.error(`[mailsnail-gateway] ${err.message}`);
  process.exit(1);
}

const API_KEY = (process.env.GATEWAY_API_KEY ?? "").trim() || undefined;
const HOST = process.env.GATEWAY_HOST || (API_KEY ? "0.0.0.0" : "127.0.0.1");
const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);

if (!API_KEY && !LOOPBACK.has(HOST)) {
  if (provider.isLive) {
    console.error(
      `[mailsnail-gateway] refusing to start LIVE on ${HOST} without GATEWAY_API_KEY: anyone who can reach the port could mail letters on your print account. Set GATEWAY_API_KEY, or listen on 127.0.0.1.`,
    );
    process.exit(1);
  }
  console.error(
    `[mailsnail-gateway] warning: listening on ${HOST} without GATEWAY_API_KEY; anyone who can reach the port can use it. Set GATEWAY_API_KEY before going live.`,
  );
}

const app = createGatewayApp({ provider, publicBaseUrl: PUBLIC_BASE_URL, apiKey: API_KEY, localOnly: !API_KEY });

app.listen(PORT, HOST, () => {
  console.error(
    `[mailsnail-gateway] listening on ${HOST}:${PORT} (provider=${provider.name}, mode=${provider.isLive ? "LIVE" : "TEST"}, key=${API_KEY ? "required" : "none"}, public=${PUBLIC_BASE_URL})`,
  );
});
