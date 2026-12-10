const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeUrl,
  assertPublicAddress,
  checkWebsite,
  requestPublic,
} = require("../backend/checker.cjs");

test("rejects unsafe protocols, credentials, custom ports and private/reserved addresses", () => {
  for (const value of [
    "file:///etc/passwd",
    "http://user:pass@example.com",
    "http://example.com:9000",
  ]) {
    assert.throws(() => normalizeUrl(value));
  }
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.1.4",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "1000::1",
    "4000::1",
  ]) {
    assert.throws(() => assertPublicAddress(address), address);
  }
  assert.doesNotThrow(() => assertPublicAddress("93.184.215.14"));
  assert.equal(
    normalizeUrl("https://example.com/#hello"),
    "https://example.com/",
  );
});

const publicLookup = async () => [{ address: "93.184.215.14", family: 4 }];

test("allows well-known NAT64 addresses only when the embedded IPv4 is public", () => {
  for (const address of [
    "64:ff9b::2bcc:7316",
    "64:ff9b::43.204.115.22",
    "0064:ff9b:0000:0000:0000:0000:2bcc:7316",
  ]) {
    assert.doesNotThrow(() => assertPublicAddress(address), address);
  }
  assert.equal(
    normalizeUrl("https://[64:ff9b::2bcc:7316]/"),
    "https://[64:ff9b::2bcc:7316]/",
  );
  for (const address of [
    "64:ff9b::",
    "64:ff9b::7f00:1",
    "64:ff9b::a00:1",
    "64:ff9b::ac10:1",
    "64:ff9b::c0a8:101",
    "64:ff9b::a9fe:a9fe",
    "64:ff9b::6440:1",
    "64:ff9b::c000:201",
    "64:ff9b::e000:1",
    "64:ff9b::ffff:ffff",
    "64:ff9b:1::2bcc:7316",
  ]) {
    assert.throws(
      () => assertPublicAddress(address),
      { code: "BLOCKED" },
      address,
    );
  }
});

test("checks NAT64-only and mixed public DNS answers without changing the pinned addresses", async () => {
  const translated = { address: "64:ff9b::2bcc:7316", family: 6 };
  for (const answers of [
    [translated],
    [translated, { address: "43.204.115.22", family: 4 }],
  ]) {
    let calls = 0;
    const result = await checkWebsite("https://example.com", {
      lookup: async () => answers,
      request: async (_url, { addresses }) => {
        calls++;
        assert.deepEqual(addresses, answers);
        return { statusCode: 200 };
      },
    });
    assert.equal(result.status, "UP");
    assert.equal(calls, 1);
  }
});

test("does not hide a forbidden translated DNS answer behind a public IPv4 answer", async () => {
  let calls = 0;
  const result = await checkWebsite("https://example.com", {
    lookup: async () => [
      { address: "43.204.115.22", family: 4 },
      { address: "64:ff9b::a9fe:a9fe", family: 6 },
    ],
    request: async () => {
      calls++;
      return { statusCode: 200 };
    },
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 0);
});

test("blocks a redirect to a NAT64 address that embeds a private destination", async () => {
  let calls = 0;
  const result = await checkWebsite("https://example.com", {
    lookup: publicLookup,
    request: async () => {
      calls++;
      return {
        statusCode: 302,
        location: "http://[64:ff9b::a9fe:a9fe]/latest/meta-data/",
      };
    },
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 1);
});

test("records a successful response and pins the validated DNS addresses", async () => {
  const result = await checkWebsite("https://example.com", {
    lookup: publicLookup,
    request: async (url, { addresses }) => {
      assert.equal(url.hostname, "example.com");
      assert.equal(addresses[0].address, "93.184.215.14");
      return { statusCode: 200, location: null };
    },
  });
  assert.equal(result.status, "UP");
  assert.equal(result.statusCode, 200);
  assert.ok(result.responseTimeMs >= 0);
});

test("revalidates redirect destinations before making an internal request", async () => {
  let calls = 0;
  const result = await checkWebsite("https://example.com", {
    lookup: publicLookup,
    request: async () => {
      calls++;
      return { statusCode: 302, location: "http://127.0.0.1/admin" };
    },
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(calls, 1);
});

test("rejects a hostname with even one private DNS answer", async () => {
  const result = await checkWebsite("https://example.com", {
    lookup: async () => [
      { address: "93.184.215.14", family: 4 },
      { address: "10.0.0.1", family: 4 },
    ],
    request: async () => {
      throw new Error("must not request");
    },
  });
  assert.equal(result.status, "BLOCKED");
});

test("bounds redirect chains and reports HTTP errors without retrying client errors", async () => {
  let calls = 0;
  const loop = await checkWebsite("https://example.com", {
    lookup: publicLookup,
    maxRedirects: 2,
    request: async () => {
      calls++;
      return { statusCode: 302, location: "/again" };
    },
  });
  assert.equal(loop.status, "REDIRECT_ERROR");
  assert.equal(calls, 3);
  calls = 0;
  const missing = await checkWebsite("https://example.com/missing", {
    lookup: publicLookup,
    request: async () => {
      calls++;
      return { statusCode: 404 };
    },
  });
  assert.equal(missing.status, "HTTP_ERROR");
  assert.equal(missing.statusCode, 404);
  assert.equal(calls, 1);
});

test("retries transient failures once and classifies timeout, TLS and DNS errors", async () => {
  let calls = 0;
  const recovered = await checkWebsite("https://example.com", {
    lookup: publicLookup,
    request: async () => {
      if (++calls === 1)
        throw Object.assign(new Error("reset"), { code: "ECONNRESET" });
      return { statusCode: 200 };
    },
  });
  assert.equal(recovered.status, "UP");
  assert.equal(calls, 2);
  assert.equal(recovered.attempts.length, 2);
  assert.equal(recovered.attempts[0].status, "NETWORK_ERROR");
  assert.equal(recovered.attempts[1].status, "UP");
  for (const [code, status] of [
    ["ETIMEDOUT", "TIMEOUT"],
    ["CERT_HAS_EXPIRED", "TLS_ERROR"],
    ["ENOTFOUND", "DNS_ERROR"],
  ]) {
    const result = await checkWebsite("https://example.com", {
      lookup: publicLookup,
      retries: 0,
      request: async () => {
        throw Object.assign(new Error("failure"), { code });
      },
    });
    assert.equal(result.status, status);
    assert.ok(result.message.length > 10);
  }
});

test("applies one deadline across retries and also bounds unresolved DNS", async () => {
  let calls = 0;
  const result = await checkWebsite("https://example.com", {
    timeoutMs: 500,
    lookup: publicLookup,
    request: async () => {
      const statusCode = ++calls === 1 ? 503 : 200;
      await new Promise((resolve) => setTimeout(resolve, 250));
      return { statusCode };
    },
  });
  assert.equal(result.status, "TIMEOUT");
  assert.equal(result.attempts.length, 2);
  assert.equal(result.attempts[0].statusCode, 503);
  const dnsResult = await checkWebsite("https://example.com", {
    timeoutMs: 20,
    lookup: () => new Promise(() => {}),
  });
  assert.equal(dnsResult.status, "TIMEOUT");
  assert.equal(dnsResult.attempts.length, 1);
});

test("HTTP transport connects using supplied addresses without a second DNS resolution", async () => {
  const http = require("node:http");
  const { once } = require("node:events");
  const server = http.createServer((request, response) => {
    assert.ok(request.headers.host.startsWith("pinned.example:"));
    response.writeHead(204);
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const result = await requestPublic(
      new URL(`http://pinned.example:${server.address().port}/`),
      { addresses: [{ address: "127.0.0.1", family: 4 }], timeoutMs: 1000 },
    );
    assert.equal(result.statusCode, 204);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
