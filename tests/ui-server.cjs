const { createStore } = require("../backend/store.cjs");
const { createService } = require("../backend/service.cjs");
const { createApp } = require("../backend/app.cjs");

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
})();
