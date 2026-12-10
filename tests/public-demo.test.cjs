const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");
const { createApp, validateMonitor } = require("../backend/app.cjs");
const { readConfig } = require("../backend/config.cjs");

test("public demo exposes deliberate public monitors but keeps owner data and mutations private", async () => {
  const store = await createStore({ filePath: ":memory:" });
  const service = createService({
    store,
    checker: async () => ({
      status: "UP",
      statusCode: 200,
      responseTimeMs: 25,
      message: "Responding normally.",
    }),
  });
  const visible = await store.createMonitor(
    validateMonitor({
      name: "Private alias",
      url: "https://portfolioxprateek.netlify.app",
    }),
  );
  const hidden = await store.createMonitor(
    validateMonitor({
      name: "Private monitor",
      url: "https://example.com/?token=private-test-value",
    }),
  );
  await service.run(visible.id);
  await service.run(hidden.id);
  const auth = {
    username: "owner",
    password: "test-only-owner-password-long-enough",
  };
  const server = createApp({ store, service, auth, publicDemo: true }).listen(
    0,
    "127.0.0.1",
  );
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const owner = {
    Authorization:
      "Basic " +
      Buffer.from(`${auth.username}:${auth.password}`).toString("base64"),
  };
  try {
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("www-authenticate"), null);
    assert.equal((await fetch(base, { method: "HEAD" })).status, 200);
    const state = await (await fetch(base + "/api/state")).json();
    assert.equal(state.canManage, false);
    assert.equal(state.publicDemo, true);
    assert.deepEqual(
      state.monitors.map((m) => m.id),
      [visible.id],
    );
    assert.equal(state.monitors[0].name, "Prateek Portfolio");
    for (const route of [
      "/api/state",
      "/api/monitors",
      "/api/incidents",
      "/api/reports.csv",
      `/api/monitors/${visible.id}/history`,
      `/api/monitors/${visible.id}/report.csv`,
    ]) {
      const response = await fetch(base + route);
      assert.equal(response.status, 200, route);
      const body = await response.text();
      assert.ok(!body.includes("private-test-value"), route);
      assert.ok(!body.includes("Private alias"), route);
      assert.ok(!body.includes("Private monitor"), route);
    }
    for (const suffix of ["history", "report.csv"])
      assert.equal(
        (await fetch(`${base}/api/monitors/${hidden.id}/${suffix}`)).status,
        404,
      );
    for (const route of ["/admin", "/admin/"])
      assert.equal((await fetch(base + route)).status, 401);
    for (const [method, route] of [
      ["POST", "/api/monitors"],
      ["PATCH", `/api/monitors/${visible.id}`],
      ["DELETE", `/api/monitors/${visible.id}`],
      ["POST", "/api/monitors/check-all"],
      ["POST", `/api/monitors/${visible.id}/check`],
      ["POST", "/api/incidents/missing/acknowledge"],
    ]) {
      assert.equal((await fetch(base + route, { method })).status, 401, route);
    }
    const quick = await fetch(base + "/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "ftp://example.com" }),
    });
    assert.equal(quick.status, 400);
    assert.equal((await store.listMonitors()).length, 2);
    const privateState = await (
      await fetch(base + "/api/state", { headers: owner })
    ).json();
    assert.equal(privateState.canManage, true);
    assert.equal(privateState.monitors.length, 2);
    assert.equal(
      (await fetch(base + "/admin", { headers: owner })).status,
      200,
    );
  } finally {
    await service.stop();
    await new Promise((resolve) => server.close(resolve));
    await store.close();
  }
});

test("Netlify and Render exact origins are supported without trusting forwarded hosts", () => {
  const config = readConfig({
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://example.invalid/reporter",
    APP_USERNAME: "owner",
    APP_PASSWORD: "test-only-owner-password-long-enough",
    APP_ORIGIN: "https://website-error-reporter-prateek.netlify.app",
    RENDER_EXTERNAL_URL: "https://website-error-reporter-9aoz.onrender.com",
    PUBLIC_DEMO: "1",
  });
  assert.equal(config.publicDemo, true);
  assert.deepEqual(config.allowedOrigins, [
    "https://website-error-reporter-prateek.netlify.app",
    "https://website-error-reporter-9aoz.onrender.com",
  ]);
});
