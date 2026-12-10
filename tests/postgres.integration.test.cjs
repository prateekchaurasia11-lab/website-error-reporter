const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Pool } = require("pg");
const { createStore } = require("../backend/store.cjs");

test(
  "PostgreSQL persists checks and holds the per-monitor claim through commit",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const admin = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      max: 1,
    });
    const schema = "reporter_test_" + randomUUID().replaceAll("-", "");
    const scoped = new URL(process.env.TEST_DATABASE_URL);
    scoped.searchParams.set("options", "-c search_path=" + schema);
    let first, second, lease;
    try {
      await admin.query(`CREATE SCHEMA "${schema}"`);
      first = await createStore({ databaseUrl: scoped.href });
      second = await createStore({ databaseUrl: scoped.href });
      const monitor = await first.createMonitor({
        name: "Integration fixture",
        url: "https://example.com/",
        intervalSeconds: 60,
        timeoutMs: 10000,
        slowMs: 2000,
      });
      lease = await first.acquireCheck(monitor.id);
      assert.ok(lease);
      assert.equal(await second.acquireCheck(monitor.id), null);
      await first.recordCheck(
        monitor.id,
        {
          status: "HTTP_ERROR",
          statusCode: 503,
          responseTimeMs: 20,
          message: "Fixture outage",
          attempts: [],
        },
        monitor.revision,
        lease,
      );
      assert.equal((await second.history(monitor.id)).length, 0);
      await lease.release();
      lease = null;
      assert.equal((await second.history(monitor.id)).length, 1);
      assert.equal((await second.listIncidents()).length, 1);
      lease = await second.acquireCheck(monitor.id);
      assert.ok(lease);
      await second.recordCheck(
        monitor.id,
        {
          status: "UP",
          statusCode: 200,
          responseTimeMs: 10,
          message: "Recovered",
          attempts: [],
        },
        monitor.revision,
        lease,
      );
      await lease.release();
      lease = null;
      assert.ok((await first.listIncidents())[0].resolvedAt);
      assert.equal((await first.listMonitors())[0].uptime, 50);
      await Promise.all([
        first.updateMonitor(monitor.id, { active: false }),
        second.updateMonitor(monitor.id, {
          name: "Edited on another connection",
        }),
      ]);
      const edited = await first.getMonitor(monitor.id);
      assert.equal(edited.active, false);
      assert.equal(edited.name, "Edited on another connection");
    } finally {
      if (lease) await lease.release();
      if (first) await first.close();
      if (second) await second.close();
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
    }
  },
);
