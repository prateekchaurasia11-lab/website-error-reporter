const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { readConfig } = require("../backend/config.cjs");
const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");
const { createApp } = require("../backend/app.cjs");

test("production requires durable storage, HTTPS origin and complete strong credentials", () => {
  const valid = {
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://example.invalid/reporter",
    APP_USERNAME: "owner",
    APP_PASSWORD: "example-test-password-at-least-20",
    RENDER_EXTERNAL_URL: "https://reporter.example.com",
    PORT: "10000",
  };
  const config = readConfig(valid);
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.port, 10000);
  assert.equal(config.publicOrigin, "https://reporter.example.com");
  for (const patch of [
    { DATABASE_URL: "" },
    { APP_PASSWORD: "" },
    { APP_PASSWORD: "short" },
    { APP_USERNAME: "" },
    { RENDER_EXTERNAL_URL: "http://reporter.example.com" },
    { RENDER_EXTERNAL_URL: "" },
    { PORT: "invalid" },
  ]) {
    assert.throws(() => readConfig({ ...valid, ...patch }));
  }
  assert.equal(readConfig({}).host, "127.0.0.1");
  assert.equal(readConfig({}).auth, null);
});

test("hosted dashboard, APIs and reports require authentication while readiness exposes no data", async () => {
  const store = await createStore({ filePath: ":memory:" });
  const service = createService({ store });
  const auth = {
    username: "owner",
    password: "test-only-credential-long-enough",
  };
  const server = createApp({ store, service, auth }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const route of [
      "/",
      "/api/state",
      "/api/reports.csv",
      "/api/monitors",
    ]) {
      const response = await fetch(base + route);
      assert.equal(response.status, 401, route);
      assert.ok(response.headers.get("www-authenticate").startsWith("Basic "));
    }
    const denied = await fetch(base + "/api/state", {
      headers: {
        Authorization: "Basic " + Buffer.from("owner:wrong").toString("base64"),
      },
    });
    assert.equal(denied.status, 401);
    const authorized = await fetch(base + "/api/state", {
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${auth.username}:${auth.password}`).toString("base64"),
      },
    });
    assert.equal(authorized.status, 200);
    assert.deepEqual((await authorized.json()).monitors, []);
    for (const route of ["/index.html", "/favicon.svg"]) {
      const file = await fetch(base + route, {
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(`${auth.username}:${auth.password}`).toString("base64"),
        },
      });
      assert.equal(file.status, 200);
      assert.match(file.headers.get("cache-control"), /private/);
      assert.match(file.headers.get("cache-control"), /no-store/);
    }
    const readiness = await fetch(base + "/healthz");
    assert.equal(readiness.status, 200);
    assert.deepEqual(await readiness.json(), { status: "ok" });
  } finally {
    await service.stop();
    await new Promise((resolve) => server.close(resolve));
    await store.close();
  }
});

test("readiness returns unavailable when the database cannot answer", async () => {
  const store = await createStore({ filePath: ":memory:" });
  const service = createService({ store });
  const unavailable = {
    ...store,
    ping: async () => {
      throw new Error("private database connection detail");
    },
  };
  const server = createApp({ store: unavailable, service }).listen(
    0,
    "127.0.0.1",
  );
  await once(server, "listening");
  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/healthz`,
    );
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "unavailable" });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await store.close();
  }
});
