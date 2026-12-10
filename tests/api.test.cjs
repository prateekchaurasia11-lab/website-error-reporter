const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");
const { createApp } = require("../backend/app.cjs");

test("API validates input, persists monitor edits, checks, alerts and safe CSV reports", async () => {
  const store = await createStore({ filePath: ":memory:" });
  const service = createService({
    store,
    checker: async () => ({
      status: "HTTP_ERROR",
      statusCode: 503,
      responseTimeMs: 42,
      message: "Server unavailable",
    }),
  });
  const app = createApp({ store, service });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, method = "GET", body) => {
    const response = await fetch(base + route, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  try {
    assert.equal(
      (await call("/api/monitors", "POST", { url: "http://127.0.0.1" })).status,
      400,
    );
    assert.equal(
      (
        await call("/api/monitors", "POST", {
          url: "https://example.com",
          intervalSeconds: "60x",
        })
      ).status,
      400,
    );
    const created = await call("/api/monitors", "POST", {
      name: "=Example",
      url: "https://example.com",
      intervalSeconds: 60,
    });
    assert.equal(created.status, 201);
    const id = created.body.id;
    assert.equal(
      (await call("/api/monitors", "POST", { url: "https://example.com/" }))
        .status,
      409,
    );
    assert.equal(
      (await call(`/api/monitors/${id}/check`, "POST")).body.status,
      "HTTP_ERROR",
    );
    const state = (await call("/api/state")).body;
    assert.equal(state.monitors[0].lastCode, 503);
    assert.equal(state.incidents.length, 1);
    const incidentId = state.incidents[0].id;
    assert.equal(
      (await call(`/api/incidents/${incidentId}/acknowledge`, "POST")).status,
      200,
    );
    assert.equal(
      (
        await call(`/api/monitors/${id}`, "PATCH", {
          active: false,
          name: "Edited",
        })
      ).body.active,
      false,
    );
    assert.equal((await call(`/api/monitors/${id}/check`, "POST")).status, 409);
    assert.equal(
      (await call(`/api/monitors/${id}/history`)).body.checks.length,
      1,
    );
    const csv = await (
      await fetch(base + `/api/monitors/${id}/report.csv`)
    ).text();
    assert.ok(csv.includes("503"));
    const overview = await (await fetch(base + "/api/reports.csv")).text();
    assert.ok(overview.includes("Edited"));
    const crossOrigin = await fetch(base + "/api/monitors", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.equal(crossOrigin.status, 403);
    const wrongHost = await new Promise((resolve, reject) => {
      require("node:http")
        .get(
          base + "/api/state",
          { headers: { Host: "evil.example" } },
          (response) => {
            resolve(response.statusCode);
            response.resume();
          },
        )
        .on("error", reject);
    });
    assert.equal(wrongHost, 403);
    assert.equal((await call(`/api/monitors/${id}`, "DELETE")).status, 200);
    assert.equal((await call(`/api/monitors/${id}/history`)).status, 404);
  } finally {
    await service.stop();
    await new Promise((resolve) => server.close(resolve));
    await store.close();
  }
});
