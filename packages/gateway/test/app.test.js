import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createGatewayApp } from "../src/app.js";
import { ProviderError } from "@mailsnail/core";

const addr = {
  name: "Jane Doe",
  address_line1: "123 Main St",
  address_city: "Springfield",
  address_state: "IL",
  address_zip: "62701",
};

function fakeProvider(overrides = {}) {
  return {
    name: "fake",
    isLive: false,
    calls: [],
    async verifyAddress(input) {
      this.calls.push(["verifyAddress", input]);
      return { deliverability: "deliverable", normalized: addr };
    },
    async sendLetter(input) {
      this.calls.push(["sendLetter", input]);
      return { id: "job-1", status: "queued", mode: "TEST" };
    },
    async sendPostcard(input) {
      this.calls.push(["sendPostcard", input]);
      return { id: "pc-1", status: "queued", mode: "TEST" };
    },
    async getLetter(id) {
      this.calls.push(["getLetter", id]);
      return { id, status: "processing" };
    },
    async cancelLetter(id) {
      this.calls.push(["cancelLetter", id]);
      return { id };
    },
    ...overrides,
  };
}

const servers = [];
async function start(provider, opts = {}) {
  const logs = [];
  const app = createGatewayApp({
    provider,
    log: (l) => logs.push(l),
    ...opts,
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  servers.push(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, logs };
}
after(() => servers.forEach((s) => s.close()));

async function post(base, path, body) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test("healthz reports provider and mode", async () => {
  const { base } = await start(fakeProvider());
  const res = await fetch(`${base}/healthz`);
  assert.deepEqual(await res.json(), { ok: true, mode: "TEST", provider: "fake" });
});

test("verify requires address_line1 and passes through", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider);
  const bad = await post(base, "/v1/verify", {});
  assert.equal(bad.status, 400);
  const good = await post(base, "/v1/verify", { address_line1: "123 Main St" });
  assert.equal(good.status, 200);
  assert.equal(good.body.deliverability, "deliverable");
});

test("letter with body_text is rendered and sent as pdf_buffer", async () => {
  const provider = fakeProvider();
  const { base, logs } = await start(provider);
  const res = await post(base, "/v1/letters", {
    to: addr,
    from: addr,
    body_text: "Hello from the gateway test.",
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.id, "job-1");
  const [op, input] = provider.calls.find(([o]) => o === "sendLetter");
  assert.equal(op, "sendLetter");
  assert.equal(input.file_url, undefined);
  assert.ok(Buffer.isBuffer(input.pdf_buffer) || input.pdf_buffer instanceof Uint8Array);
  const line = logs.find((l) => l.tool === "POST /v1/letters");
  assert.equal(line.ok, true);
  assert.equal(line.kind, "letter");
  assert.equal(line.provider, "fake");
});

test("letter validation failures are 400 with the field named", async () => {
  const { base } = await start(fakeProvider());
  const res = await post(base, "/v1/letters", { to: addr, from: addr });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /file_url or body_text/);
});

test("provider send failure surfaces safe_to_retry honestly", async () => {
  const provider = fakeProvider({
    async sendLetter() {
      throw new ProviderError("boom", { provider: "fake", status: 500, safeToRetry: false });
    },
  });
  const { base } = await start(provider);
  const res = await post(base, "/v1/letters", { to: addr, from: addr, body_text: "x" });
  assert.equal(res.status, 502);
  assert.equal(res.body.safe_to_retry, false);
});

test("preview falls back to render-only proof without a drafting provider", async () => {
  const { base } = await start(fakeProvider());
  const res = await post(base, "/v1/preview", { to: addr, from: addr, body_text: "Proof me" });
  assert.equal(res.status, 200);
  assert.equal(res.body.draft_id, undefined);
  assert.match(res.body.proof_url, /\/v1\/preview\//);
  // publicBaseUrl wasn't configured, so proof_url is relative to the gateway.
  const pdf = await fetch(new URL(res.body.proof_url, base));
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
});

test("preview + confirm uses provider drafts when supported", async () => {
  const provider = fakeProvider({
    async createDraft(input) {
      this.calls.push(["createDraft", input]);
      return { jobId: "draft-9", jobStatus: "created", normalized: addr };
    },
    async submitDraft(id) {
      this.calls.push(["submitDraft", id]);
      return { id, status: "submitted", mode: "TEST" };
    },
  });
  const { base } = await start(provider);
  const prev = await post(base, "/v1/preview", { to: addr, from: addr, body_text: "Draft me" });
  assert.equal(prev.status, 200);
  assert.equal(prev.body.draft_id, "draft-9");
  const confirm = await post(base, "/v1/letters", { draft_id: "draft-9" });
  assert.equal(confirm.status, 200);
  assert.equal(confirm.body.status, "submitted");
  const again = await post(base, "/v1/letters", { draft_id: "draft-9" });
  assert.equal(again.status, 404);
});

test("postcards validate and pass through", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider);
  const bad = await post(base, "/v1/postcards", { to: addr, from: addr });
  assert.equal(bad.status, 400);
  const good = await post(base, "/v1/postcards", {
    to: addr,
    from: addr,
    front_url: "https://x.test/f.pdf",
  });
  assert.equal(good.status, 200);
  assert.equal(good.body.id, "pc-1");
});

test("get and cancel letter round-trip", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider);
  const got = await fetch(`${base}/v1/letters/job-1`);
  assert.equal((await got.json()).status, "processing");
  const del = await fetch(`${base}/v1/letters/job-1`, { method: "DELETE" });
  assert.equal((await del.json()).cancelled, true);
});

test("with apiKey: mail routes refuse a missing or wrong key", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider, { apiKey: "s3cret-key" });
  const none = await post(base, "/v1/letters", { to: addr, from: addr, body_text: "x" });
  assert.equal(none.status, 401);
  assert.equal(none.body.error, "unauthorized");
  const wrong = await fetch(`${base}/v1/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer nope" },
    body: JSON.stringify({ address_line1: "123 Main St" }),
  });
  assert.equal(wrong.status, 401);
  const del = await fetch(`${base}/v1/letters/job-1`, { method: "DELETE" });
  assert.equal(del.status, 401);
  assert.equal(provider.calls.length, 0);
});

test("with apiKey: Bearer or x-api-key lets the call through", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider, { apiKey: "s3cret-key" });
  const bearer = await fetch(`${base}/v1/letters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer s3cret-key" },
    body: JSON.stringify({ to: addr, from: addr, body_text: "x" }),
  });
  assert.equal(bearer.status, 200);
  const header = await fetch(`${base}/v1/letters/job-1`, { headers: { "x-api-key": "s3cret-key" } });
  assert.equal(header.status, 200);
});

test("with apiKey: healthz and proof links stay open", async () => {
  const { base } = await start(fakeProvider(), { apiKey: "s3cret-key" });
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  // An unknown proof token is 404, not 401: the link itself is the credential.
  assert.equal((await fetch(`${base}/v1/preview/not-a-token`)).status, 404);
});

test("without apiKey the app stays open (the CLI binds it to 127.0.0.1)", async () => {
  const { base } = await start(fakeProvider());
  const res = await post(base, "/v1/verify", { address_line1: "123 Main St" });
  assert.equal(res.status, 200);
});

test("localOnly: answers localhost, refuses any other Host (DNS rebinding)", async () => {
  const provider = fakeProvider();
  const { base } = await start(provider, { localOnly: true });
  const ok = await post(base, "/v1/verify", { address_line1: "123 Main St" });
  assert.equal(ok.status, 200);
  const { request } = await import("node:http");
  const status = await new Promise((resolve, reject) => {
    const u = new URL(`${base}/v1/letters`);
    const r = request({ host: u.hostname, port: u.port, path: u.pathname, method: "POST",
      headers: { Host: "attacker.example", "Content-Type": "application/json" } }, (res) => { res.resume(); resolve(res.statusCode); });
    r.on("error", reject);
    r.end(JSON.stringify({ to: addr, from: addr, body_text: "x" }));
  });
  assert.equal(status, 403);
  assert.equal(provider.calls.filter(([o]) => o === "sendLetter").length, 0);
});
