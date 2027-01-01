// Download a caller-supplied document without becoming a private-network proxy.
//
// A letter's `file_url` comes from whoever calls the gateway, so fetching it
// blindly would let a caller make this server read its own metadata service,
// localhost admin ports or the office LAN. This follows the managed service's
// guard: http(s) on a standard port, no credentials in the URL, every DNS
// answer must be a public unicast address, the socket is pinned to the
// address that was checked (no second lookup to rebind), redirects are
// re-checked hop by hop, and the body is size-capped and must be a PDF.
// Zero dependencies, like the rest of core.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

function v4ToInt(a) {
  return a.split(".").reduce((n, p) => (n << 8) + Number(p), 0) >>> 0;
}

const V4_BLOCKED = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
  ["168.63.129.16", 32], // Azure's in-VM platform endpoint
].map(([base, bits]) => [v4ToInt(base), bits]);

function isPublicV4(a) {
  const n = v4ToInt(a);
  return !V4_BLOCKED.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return ((n & mask) >>> 0) === ((base & mask) >>> 0);
  });
}

function expandV6(a) {
  let s = a.toLowerCase().split("%")[0];
  // Embedded IPv4 tail (::ffff:1.2.3.4) -> two hex groups.
  const tail = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const n = v4ToInt(tail[1]);
    s = s.slice(0, -tail[1].length) + ((n >>> 16).toString(16)) + ":" + ((n & 0xffff).toString(16));
  }
  const [head, rest] = s.split("::");
  const h = head ? head.split(":") : [];
  const r = rest !== undefined ? (rest ? rest.split(":") : []) : null;
  const groups = r === null ? h : [...h, ...Array(8 - h.length - r.length).fill("0"), ...r];
  return groups.map((g) => parseInt(g || "0", 16));
}

function isPublicV6(a) {
  const g = expandV6(a);
  if (g.length !== 8 || g.some((x) => Number.isNaN(x))) return false;
  // Only global unicast 2000::/3 is public; then carve out the special blocks inside it.
  if ((g[0] & 0xe000) !== 0x2000) return false;
  if (g[0] === 0x2001 && g[1] < 0x0200) return false; // 2001::/23 IETF special (Teredo, ORCHID, docs benchmarks)
  if (g[0] === 0x2001 && g[1] === 0x0db8) return false; // documentation
  if (g[0] === 0x2002) return false; // 6to4 can tunnel to private v4
  if (g[0] === 0x3fff && g[1] < 0x1000) return false; // 3fff::/20 documentation
  return true;
}

export function isPublicAddress(address) {
  const kind = isIP(address);
  if (kind === 4) return isPublicV4(address);
  if (kind === 6) return isPublicV6(address);
  return false;
}

function parseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("file_url is not a valid URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && url.port !== (url.protocol === "https:" ? "443" : "80"))
  ) {
    throw new Error("file_url must be public http(s) on a standard port, without credentials.");
  }
  return url;
}

/**
 * Fetch a public PDF. Throws an Error with a plain message on any refusal.
 * resolve/requestHttp/requestHttps are injectable for tests only.
 */
export async function fetchPublicPdf(value, {
  maxBytes = 20 * 1024 * 1024,
  timeoutMs = 30_000,
  maxRedirects = 3,
  resolve = lookup,
  requestHttp = httpRequest,
  requestHttps = httpsRequest,
} = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  const timedOut = () => new Error("file_url download timed out.");
  try {
    return await download();
  } catch (err) {
    throw signal.aborted ? timedOut() : err;
  }

  async function download() {
  let url = parseUrl(value);
  for (let redirects = 0; ; redirects++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = isIP(host)
      ? [{ address: host, family: isIP(host) }]
      : await Promise.race([
          resolve(host, { all: true, verbatim: true }),
          new Promise((_, reject) => {
            if (signal.aborted) reject(timedOut());
            else signal.addEventListener("abort", () => reject(timedOut()), { once: true });
          }),
        ]);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      throw new Error("file_url must resolve only to public Internet addresses.");
    }
    signal.throwIfAborted();
    const pinned = addresses[0];
    // Every answer was checked above, so hand them all over (Node tries each,
    // as fetch would); none is ever resolved again.
    const response = await new Promise((resolveResponse, reject) => {
      const req = (url.protocol === "https:" ? requestHttps : requestHttp)(
        url,
        {
          method: "GET",
          agent: false,
          signal,
          headers: { Accept: "application/pdf", "Accept-Encoding": "identity" },
          // Keep the hostname for TLS and Host, but never resolve it again.
          autoSelectFamily: true,
          lookup(_hostname, options, callback) {
            if (options?.all) callback(null, addresses.map((a) => ({ address: a.address, family: a.family })));
            else callback(null, pinned.address, pinned.family);
          },
        },
        resolveResponse,
      );
      req.on("error", reject);
      req.end();
    });
    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      const location = response.headers.location;
      response.destroy();
      if (!location || redirects >= maxRedirects) throw new Error("file_url redirect limit exceeded.");
      url = parseUrl(new URL(location, url).href);
      continue;
    }
    if (response.statusCode === 200 && Number(response.headers["content-length"]) > maxBytes) {
      response.destroy();
      const err = new Error("file_url exceeds the size limit.");
      err.status = 413;
      throw err;
    }
    if (response.statusCode !== 200) {
      response.destroy();
      const err = new Error(`Failed to fetch file_url (${response.statusCode}).`);
      err.status = response.statusCode;
      throw err;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response) {
      size += chunk.length;
      if (size > maxBytes) {
        response.destroy();
        throw new Error("file_url exceeds the size limit.");
      }
      chunks.push(chunk);
    }
    const pdf = Buffer.concat(chunks);
    if (pdf.subarray(0, 5).toString() !== "%PDF-") throw new Error("file_url is not a PDF.");
    return pdf;
  }
  }
}
