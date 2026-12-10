const dns = require("node:dns/promises");
const http = require("node:http");
const https = require("node:https");
const { isIP } = require("node:net");
const ipaddr = require("ipaddr.js");

function blocked(message) {
  return Object.assign(new Error(message), { code: "BLOCKED" });
}

function assertPublicAddress(address) {
  if (!ipaddr.isValid(address)) throw blocked("Invalid network address.");
  const parsed = ipaddr.process(address);
  if (parsed.kind() === "ipv6" && parsed.match(ipaddr.parse("64:ff9b::"), 96)) {
    // RFC 6052 NAT64 uses the final 32 bits as the actual IPv4 destination.
    assertPublicAddress(parsed.toByteArray().slice(-4).join("."));
    return;
  }
  if (
    parsed.range() !== "unicast" ||
    (parsed.kind() === "ipv6" && !parsed.match(ipaddr.parse("2000::"), 3))
  ) {
    throw blocked(
      "Private, local and reserved network addresses cannot be monitored.",
    );
  }
}

function normalizeUrl(input) {
  if (typeof input !== "string" || !input.trim() || input.length > 2048)
    throw blocked("Enter a valid website URL (up to 2,048 characters).");
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    throw blocked("Enter a complete URL beginning with https:// or http://.");
  }
  if (!["http:", "https:"].includes(url.protocol))
    throw blocked("Only HTTP and HTTPS websites are supported.");
  if (url.username || url.password)
    throw blocked("URLs containing usernames or passwords are not supported.");
  if (url.port)
    throw blocked("Only the standard HTTP and HTTPS ports are supported.");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(host)) assertPublicAddress(host);
  if (
    (!host.includes(".") && !isIP(host)) ||
    /(^|\.)(localhost|local|internal|test|invalid)$/.test(host)
  )
    throw blocked("Enter a public website address.");
  url.hash = "";
  return url.href;
}

function requestPublic(url, { addresses, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    // Pin the validated DNS answers to this connection; do not resolve again.
    const request = client.request(
      url,
      {
        method: "GET",
        agent: false,
        headers: {
          "User-Agent": "WebsiteErrorReporter/1.0",
          Accept: "text/html,*/*;q=0.8",
        },
        lookup: (_host, options, callback) => {
          if (options.all) callback(null, addresses);
          else callback(null, addresses[0].address, addresses[0].family);
        },
      },
      (response) => {
        resolve({
          statusCode: response.statusCode,
          location: response.headers.location,
        });
        response.destroy();
      },
    );
    const timer = setTimeout(
      () =>
        request.destroy(
          Object.assign(new Error("Request timed out"), { code: "ETIMEDOUT" }),
        ),
      timeoutMs,
    );
    request.on("error", reject);
    request.on("close", () => clearTimeout(timer));
    request.end();
  });
}

async function deadline(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              Object.assign(new Error("Request timed out"), {
                code: "ETIMEDOUT",
              }),
            ),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function explain(error) {
  const code = error.code || error.cause?.code || "";
  if (code === "BLOCKED") return ["BLOCKED", error.message];
  if (code === "REDIRECT_ERROR")
    return [
      "REDIRECT_ERROR",
      "The website redirected too many times. Check its redirect configuration.",
    ];
  if (["ETIMEDOUT", "ABORT_ERR"].includes(code))
    return [
      "TIMEOUT",
      "No response arrived before the timeout. Check server load, connectivity or the timeout setting.",
    ];
  if (["ENOTFOUND", "EAI_AGAIN", "ENODATA"].includes(code))
    return [
      "DNS_ERROR",
      "The hostname could not be resolved. Check the domain spelling and DNS records.",
    ];
  if (/CERT|TLS|SSL|UNABLE_TO_VERIFY|SELF_SIGNED/.test(code))
    return [
      "TLS_ERROR",
      "The HTTPS certificate could not be verified. Check its expiry, hostname and certificate chain.",
    ];
  return [
    "NETWORK_ERROR",
    "The connection failed. Check the hosting service, firewall and website availability.",
  ];
}

async function checkWebsite(
  input,
  {
    timeoutMs = 10000,
    maxRedirects = 3,
    retries = 1,
    slowMs = 2000,
    lookup = dns.lookup,
    request = requestPublic,
  } = {},
) {
  const started = performance.now();
  const attempts = [];
  let last;
  const finish = () => {
    const result = {
      ...last,
      responseTimeMs: Math.round(performance.now() - started),
      attempts,
    };
    if (result.status === "UP" && result.responseTimeMs > slowMs) {
      result.status = "SLOW";
      result.message = `Total check time exceeded the ${slowMs} ms slow-response threshold.`;
    }
    if (attempts.length > 1 && ["UP", "SLOW"].includes(result.status))
      result.message += ` Recovered on retry after ${attempts[0].statusCode ? `HTTP ${attempts[0].statusCode}` : attempts[0].status.replaceAll("_", " ").toLowerCase()}.`;
    return result;
  };
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      if (timeoutMs - (performance.now() - started) <= 150) break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    const start = performance.now();
    try {
      let url = new URL(normalizeUrl(input));
      let response;
      for (let redirects = 0; ; redirects++) {
        const remaining = Math.max(
          1,
          timeoutMs - (performance.now() - started),
        );
        const host = url.hostname.replace(/^\[|\]$/g, "");
        const addresses = isIP(host)
          ? [{ address: host, family: isIP(host) }]
          : await deadline(
              lookup(host, { all: true, verbatim: true }),
              remaining,
            );
        if (!addresses.length)
          throw Object.assign(new Error("DNS empty"), { code: "ENOTFOUND" });
        addresses.forEach(({ address }) => assertPublicAddress(address));
        const left = timeoutMs - (performance.now() - started);
        if (left <= 0)
          throw Object.assign(new Error("Request timed out"), {
            code: "ETIMEDOUT",
          });
        response = await deadline(
          request(url, { addresses, timeoutMs: left }),
          left,
        );
        if (
          ![301, 302, 303, 307, 308].includes(response.statusCode) ||
          !response.location
        )
          break;
        if (redirects >= maxRedirects)
          throw Object.assign(new Error("Redirect limit"), {
            code: "REDIRECT_ERROR",
          });
        url = new URL(normalizeUrl(new URL(response.location, url).href));
      }
      const responseTimeMs = Math.round(performance.now() - start);
      const successful =
        response.statusCode >= 200 && response.statusCode < 400;
      const status = !successful
        ? "HTTP_ERROR"
        : responseTimeMs > slowMs
          ? "SLOW"
          : "UP";
      const message =
        status === "UP"
          ? "The website is responding normally."
          : status === "SLOW"
            ? `Response exceeded the ${slowMs} ms slow-response threshold.`
            : response.statusCode >= 500
              ? `HTTP ${response.statusCode}: the remote server reported an error. Check its logs and hosting status.`
              : `HTTP ${response.statusCode}: the request was rejected. Check the URL, permissions and access rules.`;
      last = {
        status,
        statusCode: response.statusCode,
        responseTimeMs,
        message,
      };
      attempts.push({ ...last });
      if (response.statusCode >= 500 && attempt < retries) continue;
      return finish();
    } catch (error) {
      const [status, message] = explain(error);
      last = {
        status,
        statusCode: null,
        responseTimeMs: Math.round(performance.now() - start),
        message,
      };
      attempts.push({ ...last });
      if (!["TIMEOUT", "NETWORK_ERROR", "DNS_ERROR"].includes(status)) break;
    }
  }
  return finish();
}

module.exports = {
  normalizeUrl,
  assertPublicAddress,
  checkWebsite,
  requestPublic,
};
