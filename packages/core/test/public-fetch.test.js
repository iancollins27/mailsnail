import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicAddress, fetchPublicPdf } from "../src/public-fetch.js";

test("private, local and special addresses are not public", () => {
  for (const a of [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1",
    "::ffff:169.254.169.254", "2001:db8::1", "2002:a00:1::", "64:ff9b::a00:1", "not-an-ip",
  ]) assert.equal(isPublicAddress(a), false, a);
});

test("ordinary public addresses are public", () => {
  for (const a of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111", "2a00:1450:4001::200e"])
    assert.equal(isPublicAddress(a), true, a);
});

test("refuses bad schemes, ports and credentials before any lookup", async () => {
  const resolve = () => { throw new Error("should not resolve"); };
  for (const u of ["file:///etc/passwd", "ftp://x.example/a.pdf", "http://x.example:8080/a.pdf", "https://u:p@x.example/a.pdf"]) {
    await assert.rejects(fetchPublicPdf(u, { resolve }), /standard port|valid URL/, u);
  }
});

test("refuses a hostname that resolves to a private address", async () => {
  const resolve = async () => [{ address: "169.254.169.254", family: 4 }];
  await assert.rejects(fetchPublicPdf("http://metadata.example/latest", { resolve }), /public Internet/);
});

test("refuses when any DNS answer is private", async () => {
  const resolve = async () => [{ address: "8.8.8.8", family: 4 }, { address: "10.0.0.5", family: 4 }];
  await assert.rejects(fetchPublicPdf("https://mixed.example/a.pdf", { resolve }), /public Internet/);
});

test("refuses a literal private IP", async () => {
  await assert.rejects(fetchPublicPdf("http://127.0.0.1/a.pdf"), /public Internet/);
  await assert.rejects(fetchPublicPdf("http://[::1]/a.pdf"), /public Internet/);
});
