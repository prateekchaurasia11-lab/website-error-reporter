const { createStore } = require("./backend/store.cjs");
const { createService } = require("./backend/service.cjs");
const { createApp, validateMonitor } = require("./backend/app.cjs");
const { readConfig } = require("./backend/config.cjs");
const { demoSites } = require("./backend/public-demo.cjs");

async function start() {
  const config = readConfig();
  const store = await createStore({
    databaseUrl: config.databaseUrl,
    filePath: config.filePath,
  });
  const service = createService({ store });
  if (config.publicDemo) {
    const existing = new Set((await store.listMonitors()).map((m) => m.url));
    for (const [url, name] of demoSites) {
      if (!existing.has(url))
        await store.createMonitor(
          validateMonitor({ url, name, intervalSeconds: 300 }),
        );
    }
  }
  const app = createApp({
    store,
    service,
    publicOrigin: config.publicOrigin,
    allowedOrigins: config.allowedOrigins,
    publicDemo: config.publicDemo,
    auth: config.auth,
  });
  const { port, host } = config;
  const server = app.listen(port, host, () => {
    console.log(`Website Error Reporter is running at http://${host}:${port}`);
    console.log(
      `Database: ${store.kind}. Monitoring continues while this server is running.`,
    );
    service.start();
  });
  server.on("error", async (error) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `Port ${port} is already in use. Stop the old server or set PORT to another number.`
        : error.message,
    );
    await store.close();
    process.exitCode = 1;
  });
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    const force = setTimeout(() => process.exit(1), 65000).unref();
    server.close();
    await service.stop();
    await store.close();
    clearTimeout(force);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
start().catch((error) => {
  console.error("Startup failed:", error.message);
  process.exitCode = 1;
});
