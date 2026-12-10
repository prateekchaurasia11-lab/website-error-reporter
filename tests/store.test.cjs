const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createStore } = require("../backend/store.cjs");

test("persists checks and opens, acknowledges and resolves one incident per outage", async () => {
  const store = await createStore({ filePath: ":memory:" });
  try {
    const monitor = await store.createMonitor({
      name: "Example",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    const bad = {
      status: "HTTP_ERROR",
      statusCode: 503,
      responseTimeMs: 120,
      message: "Server unavailable",
      attempts: [
        {
          status: "HTTP_ERROR",
          statusCode: 503,
          responseTimeMs: 120,
          message: "Server unavailable",
        },
      ],
    };
    await store.recordCheck(monitor.id, bad);
    await store.recordCheck(monitor.id, bad);
    let incidents = await store.listIncidents();
    assert.equal(incidents.length, 1);
    assert.equal(incidents[0].resolvedAt, null);
    await store.acknowledgeIncident(incidents[0].id);
    assert.equal((await store.listIncidents())[0].acknowledged, true);
    await store.recordCheck(monitor.id, {
      status: "UP",
      statusCode: 200,
      responseTimeMs: 80,
      message: "Responding normally",
    });
    incidents = await store.listIncidents();
    assert.ok(incidents[0].resolvedAt);
    const summary = (await store.listMonitors())[0];
    assert.equal(summary.lastStatus, "UP");
    assert.equal(summary.checkCount, 3);
    assert.equal(Math.round(summary.uptime), 33);
    assert.equal((await store.history(monitor.id)).length, 3);
    assert.equal(
      (await store.history(monitor.id))[1].attempts[0].statusCode,
      503,
    );
    assert.equal(await store.recordCheck("deleted-id", bad), null);
    await store.deleteMonitor(monitor.id);
    assert.equal((await store.listMonitors()).length, 0);
    assert.equal((await store.listIncidents()).length, 0);
  } finally {
    await store.close();
  }
});

test("retains data across database reopen and pauses monitors durably", async () => {
  const { mkdtemp, rm } = require("node:fs/promises");
  const { tmpdir } = require("node:os");
  const path = require("node:path");
  const directory = await mkdtemp(path.join(tmpdir(), "reporter-test-"));
  const filePath = path.join(directory, "test.db");
  let store = await createStore({ filePath });
  try {
    const monitor = await store.createMonitor({
      name: "Saved",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    await store.updateMonitor(monitor.id, { ...monitor, active: false });
    await store.close();
    store = await createStore({ filePath });
    assert.equal((await store.listMonitors())[0].active, false);
    assert.equal((await store.listMonitors())[0].name, "Saved");
  } finally {
    await store.close();
    await rm(directory, { recursive: true });
  }
});

test("concurrent partial edits preserve changes to different fields", async () => {
  const store = await createStore({ filePath: ":memory:" });
  try {
    const monitor = await store.createMonitor({
      name: "Example",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    await Promise.all([
      store.updateMonitor(monitor.id, { active: false }),
      store.updateMonitor(monitor.id, { name: "Renamed" }),
    ]);
    const updated = await store.getMonitor(monitor.id);
    assert.equal(updated.active, false);
    assert.equal(updated.name, "Renamed");
    assert.equal(updated.url, "https://example.com/");
  } finally {
    await store.close();
  }
});
