const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");
const { createApp, validateMonitor } = require("../backend/app.cjs");

(async () => {
  const store = await createStore({ filePath: ":memory:" });
  let checks = 0;
  // Only the external network boundary is controlled; API, storage and UI are real.
  const service = createService({
    store,
    checker: async () =>
      ++checks === 1
        ? {
            status: "HTTP_ERROR",
            statusCode: 503,
            responseTimeMs: 40,
            message: "HTTP 503: remote server unavailable.",
          }
        : {
            status: "UP",
            statusCode: 200,
            responseTimeMs: 85,
            message: "The website is responding normally.",
          },
  });
  createApp({ store, service }).listen(3101, "127.0.0.1");
  const demoStore = await createStore({ filePath: ":memory:" });
  const demoService = createService({
    store: demoStore,
    checker: async () => ({
      status: "UP",
      statusCode: 200,
      responseTimeMs: 42,
      message: "Responding normally.",
    }),
  });
  const monitor = await demoStore.createMonitor(
    validateMonitor({
      name: "Portfolio",
      url: "https://portfolioxprateek.netlify.app",
    }),
  );
  await demoService.run(monitor.id);
  await demoStore.createMonitor(
    validateMonitor({
      name: "Private monitor",
      url: "https://example.com/?token=private-ui-test",
    }),
  );
  createApp({
    store: demoStore,
    service: demoService,
    auth: {
      username: "owner",
      password: "test-only-owner-password-long-enough",
    },
    publicDemo: true,
  }).listen(3102, "127.0.0.1");
})();
