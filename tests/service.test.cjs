const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");

test("coalesces concurrent checks and does not schedule paused monitors", async () => {
  const store = await createStore({ filePath: ":memory:" });
  let release;
  let calls = 0;
  const service = createService({
    store,
    checker: async () => {
      calls++;
      await new Promise((resolve) => {
        release = resolve;
      });
      return {
        status: "UP",
        statusCode: 200,
        responseTimeMs: 5,
        message: "OK",
      };
    },
  });
  try {
    const monitor = await store.createMonitor({
      name: "Example",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    const first = service.run(monitor.id);
    const second = service.run(monitor.id);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls, 1);
    release();
    await Promise.all([first, second]);
    assert.equal((await store.history(monitor.id)).length, 1);
    await store.updateMonitor(monitor.id, { ...monitor, active: false });
    await service.tick();
    assert.equal(calls, 1);
    await assert.rejects(service.run(monitor.id), /paused/i);
  } finally {
    release?.();
    await service.stop();
    await store.close();
  }
});

test("a deletion during a running check does not recreate history or incidents", async () => {
  const store = await createStore({ filePath: ":memory:" });
  let release;
  const service = createService({
    store,
    checker: async () => {
      await new Promise((resolve) => {
        release = resolve;
      });
      return {
        status: "HTTP_ERROR",
        statusCode: 503,
        responseTimeMs: 5,
        message: "Unavailable",
      };
    },
  });
  try {
    const monitor = await store.createMonitor({
      name: "Example",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    const running = service.run(monitor.id);
    await new Promise((resolve) => setImmediate(resolve));
    await store.deleteMonitor(monitor.id);
    release();
    assert.equal(await running, null);
    assert.equal((await store.listIncidents()).length, 0);
  } finally {
    release?.();
    await service.stop();
    await store.close();
  }
});

test("a pause/resume cycle discards the result from the superseded configuration", async () => {
  const store = await createStore({ filePath: ":memory:" });
  let release;
  const service = createService({
    store,
    checker: async () => {
      await new Promise((resolve) => {
        release = resolve;
      });
      return {
        status: "HTTP_ERROR",
        statusCode: 503,
        responseTimeMs: 5,
        message: "Unavailable",
      };
    },
  });
  try {
    const monitor = await store.createMonitor({
      name: "Example",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    const running = service.run(monitor.id);
    await new Promise((resolve) => setImmediate(resolve));
    await store.updateMonitor(monitor.id, { active: false });
    await store.updateMonitor(monitor.id, { active: true });
    release();
    assert.equal(await running, null);
    assert.equal((await store.listIncidents()).length, 0);
    assert.equal((await store.history(monitor.id)).length, 0);
  } finally {
    release?.();
    await service.stop();
    await store.close();
  }
});

test("enforces the worker ceiling and cancels queued work during shutdown", async () => {
  const store = await createStore({ filePath: ":memory:" });
  let releaseGate;
  const gate = new Promise((resolve) => {
    releaseGate = resolve;
  });
  let calls = 0;
  const service = createService({
    store,
    concurrency: 2,
    checker: async () => {
      calls++;
      await gate;
      return {
        status: "UP",
        statusCode: 200,
        responseTimeMs: 1,
        message: "OK",
      };
    },
  });
  try {
    const monitors = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        store.createMonitor({
          name: `Site ${i}`,
          url: `https://example.com/${i}`,
          intervalSeconds: 60,
          timeoutMs: 10000,
          slowMs: 2000,
        }),
      ),
    );
    const tasks = monitors.map((monitor) => service.run(monitor.id));
    const settled = Promise.allSettled(tasks);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls, 2);
    const stopping = service.stop();
    releaseGate();
    await stopping;
    const outcomes = await settled;
    assert.equal(calls, 2);
    assert.equal(
      outcomes.filter((outcome) => outcome.status === "fulfilled").length,
      2,
    );
    assert.equal(
      outcomes.filter((outcome) => outcome.status === "rejected").length,
      3,
    );
  } finally {
    releaseGate();
    await service.stop();
    await store.close();
  }
});

test("scheduler checks due websites and does not immediately repeat a completed check", async () => {
  const store = await createStore({ filePath: ":memory:" });
  let calls = 0;
  const service = createService({
    store,
    checker: async () => {
      calls++;
      return {
        status: "UP",
        statusCode: 200,
        responseTimeMs: 5,
        message: "OK",
      };
    },
  });
  try {
    const monitor = await store.createMonitor({
      name: "Scheduled",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    await service.tick();
    await Promise.all(service.checking().map((id) => service.run(id)));
    assert.equal(calls, 1);
    assert.equal((await store.history(monitor.id)).length, 1);
    await service.tick();
    assert.equal(calls, 1);
    assert.ok(
      Date.parse((await store.getMonitor(monitor.id)).nextCheck) > Date.now(),
    );
  } finally {
    await service.stop();
    await store.close();
  }
});

test("overlapping service instances respect the database claim and recheck due time", async () => {
  const store = await createStore({ filePath: ":memory:" });
  const held = new Set();
  const shared = {
    ...store,
    acquireCheck: async (id) => {
      if (held.has(id)) return null;
      held.add(id);
      const lease = await store.acquireCheck(id);
      return {
        ...lease,
        release: async () => {
          await lease.release();
          held.delete(id);
        },
      };
    },
  };
  let unlock;
  const gate = new Promise((resolve) => {
    unlock = resolve;
  });
  let calls = 0;
  const checker = async () => {
    calls++;
    await gate;
    return { status: "UP", statusCode: 200, responseTimeMs: 1, message: "OK" };
  };
  const first = createService({ store: shared, checker });
  const second = createService({ store: shared, checker });
  try {
    const monitor = await store.createMonitor({
      name: "Shared",
      url: "https://example.com/",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    });
    const running = first.run(monitor.id);
    await new Promise((resolve) => setImmediate(resolve));
    const other = second.run(monitor.id).catch((error) => error);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls, 1);
    assert.equal((await other).status, 409);
    unlock();
    await running;
    await second.run(monitor.id, { scheduled: true });
    assert.equal(calls, 1);
    assert.equal((await store.history(monitor.id)).length, 1);
    assert.equal(held.size, 0);
  } finally {
    unlock();
    await first.stop();
    await second.stop();
    await store.close();
  }
});
