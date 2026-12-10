const { checkWebsite } = require("./checker.cjs");

function createService({ store, checker = checkWebsite, concurrency = 4 }) {
  const running = new Map();
  const waiters = [];
  let active = 0,
    timer = null,
    ticking = false,
    stopped = false;
  async function acquire() {
    if (active < concurrency) {
      active++;
      return;
    }
    await new Promise((resolve) => waiters.push(resolve));
  }
  function release() {
    const next = waiters.shift();
    if (next) next();
    else active--;
  }
  const service = {
    checking: () => [...running.keys()],
    run(id, { scheduled = false } = {}) {
      if (running.has(id)) return running.get(id);
      const task = (async () => {
        if (stopped)
          throw Object.assign(new Error("Monitoring is stopping."), {
            status: 503,
          });
        await acquire();
        let lease;
        try {
          if (stopped)
            throw Object.assign(new Error("Monitoring is stopping."), {
              status: 503,
            });
          lease = await store.acquireCheck(id);
          if (!lease)
            throw Object.assign(
              new Error(
                "A check is already running for this website. Try again shortly.",
              ),
              { status: 409 },
            );
          const monitor = await store.getMonitor(id);
          if (!monitor)
            throw Object.assign(new Error("Website not found."), {
              status: 404,
            });
          if (!monitor.active)
            throw Object.assign(
              new Error("Resume this paused website before checking it."),
              { status: 409 },
            );
          if (scheduled && Date.parse(monitor.nextCheck) > Date.now())
            return null;
          const result = await checker(monitor.url, {
            timeoutMs: monitor.timeoutMs,
            slowMs: monitor.slowMs,
          });
          return await store.recordCheck(id, result, monitor.revision, lease);
        } finally {
          try {
            await lease?.release();
          } finally {
            release();
          }
        }
      })().finally(() => running.delete(id));
      running.set(id, task);
      return task;
    },
    async tick() {
      if (ticking || stopped) return;
      ticking = true;
      try {
        const monitors = await store.listMonitors();
        for (const monitor of monitors) {
          if (
            monitor.active &&
            Date.parse(monitor.nextCheck) <= Date.now() &&
            !running.has(monitor.id)
          ) {
            service.run(monitor.id, { scheduled: true }).catch((error) => {
              if (![404, 409].includes(error.status))
                console.error("Scheduled check failed:", error.message);
            });
          }
        }
      } finally {
        ticking = false;
      }
    },
    async checkAll() {
      const monitors = await store.listMonitors();
      for (const monitor of monitors.filter((item) => item.active))
        service
          .run(monitor.id)
          .catch((error) =>
            console.error("Website check failed:", error.message),
          );
    },
    start() {
      if (timer) return;
      stopped = false;
      timer = setInterval(
        () =>
          service
            .tick()
            .catch((error) => console.error("Scheduler error:", error.message)),
        5000,
      );
      timer.unref();
      service
        .tick()
        .catch((error) => console.error("Scheduler error:", error.message));
    },
    async stop() {
      stopped = true;
      clearInterval(timer);
      timer = null;
      await Promise.allSettled([...running.values()]);
    },
  };
  return service;
}
module.exports = { createService };
