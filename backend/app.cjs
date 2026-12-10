const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const { createHash, timingSafeEqual } = require("node:crypto");
const { normalizeUrl, checkWebsite } = require("./checker.cjs");
const { demoSites } = require("./public-demo.cjs");

function validateMonitor(body, current) {
  const data = {
    name: "",
    intervalSeconds: 60,
    timeoutMs: 10000,
    slowMs: 2000,
    active: true,
    ...current,
    ...body,
  };
  data.url = normalizeUrl(data.url);
  if (typeof data.name !== "string" || data.name.trim().length > 80)
    throw Object.assign(
      new Error("Website name must be at most 80 characters."),
      { status: 400 },
    );
  data.name = data.name.trim() || new URL(data.url).hostname;
  for (const [key, min, max] of [
    ["intervalSeconds", 30, 86400],
    ["timeoutMs", 2000, 30000],
    ["slowMs", 100, 30000],
  ]) {
    if (!Number.isInteger(data[key]) || data[key] < min || data[key] > max)
      throw Object.assign(
        new Error(`${key} must be a whole number between ${min} and ${max}.`),
        { status: 400 },
      );
  }
  if (data.slowMs > data.timeoutMs)
    throw Object.assign(
      new Error("The slow-response threshold cannot exceed the timeout."),
      { status: 400 },
    );
  if (typeof data.active !== "boolean")
    throw Object.assign(new Error("Active must be true or false."), {
      status: 400,
    });
  return data;
}
function csvCell(value) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
function csv(rows) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function createApp({
  store,
  service,
  publicOrigin = process.env.APP_ORIGIN,
  allowedOrigins = publicOrigin ? [publicOrigin] : [],
  publicDemo = false,
  auth = null,
}) {
  const app = express();
  app.disable("x-powered-by");
  app.get("/healthz", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      await store.ping();
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    let host;
    try {
      host = new URL(`http://${req.headers.host}`).hostname;
    } catch {
      return res.status(400).json({ error: "Invalid request host." });
    }
    const extraHosts = allowedOrigins.map((origin) => new URL(origin).hostname);
    if (!["127.0.0.1", "localhost", "[::1]", ...extraHosts].includes(host))
      return res.status(403).json({
        error: "This local app does not accept requests for that hostname.",
      });
    if (
      req.headers.origin &&
      req.headers.origin !== `http://${req.headers.host}` &&
      !allowedOrigins.includes(req.headers.origin)
    )
      return res
        .status(403)
        .json({ error: "Cross-origin requests are not allowed." });
    next();
  });
  app.use((req, res, next) => {
    req.canManage = !auth;
    next();
  });
  if (auth) {
    const digest = (value) => createHash("sha256").update(value).digest();
    const expected = digest(`${auth.username}:${auth.password}`);
    app.use((req, res, next) => {
      const header = req.get("Authorization") || "";
      const supplied = header.startsWith("Basic ")
        ? Buffer.from(header.slice(6), "base64").toString("utf8")
        : "";
      if (
        header.startsWith("Basic ") &&
        timingSafeEqual(expected, digest(supplied))
      ) {
        req.canManage = true;
        return next();
      }
      const ownerPage = /^\/admin(?:\/|$)/.test(req.path);
      if (
        publicDemo &&
        !ownerPage &&
        (["GET", "HEAD"].includes(req.method) ||
          (req.method === "POST" && req.path === "/api/check"))
      )
        return next();
      res.set({
        "WWW-Authenticate":
          'Basic realm="Website Error Reporter", charset="UTF-8"',
        "Cache-Control": "no-store",
      });
      res
        .status(401)
        .type("text")
        .send("Sign in with your workspace credentials.");
    });
  }
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "8kb" }));
  let requests = 0,
    windowStart = Date.now();
  const limitChecks = (req, res, next) => {
    if (Date.now() - windowStart > 60000) {
      requests = 0;
      windowStart = Date.now();
    }
    if (++requests > 60)
      return res.status(429).json({
        error: "Too many manual checks. Wait a minute and try again.",
      });
    next();
  };
  const visibleMonitors = async (req) => {
    const monitors = await store.listMonitors();
    return req.canManage
      ? monitors
      : monitors
          .filter((m) => demoSites.has(m.url))
          .map((m) => ({ ...m, name: demoSites.get(m.url) }));
  };
  const visibleMonitor = async (req, id) => {
    const monitor = await store.getMonitor(id);
    if (!monitor || (!req.canManage && !demoSites.has(monitor.url)))
      return null;
    return req.canManage
      ? monitor
      : { ...monitor, name: demoSites.get(monitor.url) };
  };
  const visibleIncidents = async (req) => {
    const incidents = await store.listIncidents();
    if (req.canManage) return incidents;
    const monitors = new Map(
      (await visibleMonitors(req)).map((m) => [m.id, m]),
    );
    return incidents
      .filter((i) => monitors.has(i.monitorId))
      .map((i) => ({ ...i, name: monitors.get(i.monitorId).name }));
  };
  app.get("/api/health", (req, res) =>
    res.json({ status: "ok", database: store.kind }),
  );
  app.get("/api/state", async (req, res) => {
    const [monitors, incidents] = await Promise.all([
      visibleMonitors(req),
      visibleIncidents(req),
    ]);
    res.json({
      monitors,
      incidents,
      checking: service
        .checking()
        .filter((id) => monitors.some((m) => m.id === id)),
      database: store.kind,
      canManage: req.canManage,
      publicDemo,
      serverTime: new Date().toISOString(),
    });
  });
  app.get("/api/monitors", async (req, res) =>
    res.json({ monitors: await visibleMonitors(req) }),
  );
  app.post("/api/monitors", async (req, res) => {
    if ((await store.listMonitors()).length >= 100)
      return res.status(400).json({
        error: "This workspace supports up to 100 monitored websites.",
      });
    res.status(201).json(await store.createMonitor(validateMonitor(req.body)));
  });
  app.patch("/api/monitors/:id", async (req, res) => {
    const updated = await store.updateMonitor(
      req.params.id,
      req.body,
      (candidate, current) => {
        const data = validateMonitor(candidate);
        if (data.url !== current.url)
          throw Object.assign(
            new Error(
              "Add the new URL as a separate website to keep its history accurate.",
            ),
            { status: 400 },
          );
        return data;
      },
    );
    if (!updated) return res.status(404).json({ error: "Website not found." });
    res.json(updated);
  });
  app.delete("/api/monitors/:id", async (req, res) => {
    if (!(await store.deleteMonitor(req.params.id)))
      return res.status(404).json({ error: "Website not found." });
    res.json({ deleted: true });
  });
  app.post("/api/monitors/check-all", limitChecks, async (req, res) => {
    await service.checkAll();
    res.status(202).json({ message: "Checks queued for active websites." });
  });
  app.post("/api/monitors/:id/check", limitChecks, async (req, res) => {
    const result = await service.run(req.params.id);
    if (!result)
      return res.status(409).json({
        error:
          "This website was removed or its settings changed during the check. Refresh and try again.",
      });
    res.json(result);
  });
  app.get("/api/monitors/:id/history", async (req, res) => {
    const monitor = await visibleMonitor(req, req.params.id);
    if (!monitor) return res.status(404).json({ error: "Website not found." });
    res.json({ monitor, checks: await store.history(monitor.id, 100) });
  });
  app.get("/api/incidents", async (req, res) =>
    res.json({ incidents: await visibleIncidents(req) }),
  );
  app.post("/api/incidents/:id/acknowledge", async (req, res) => {
    if (!(await store.acknowledgeIncident(req.params.id)))
      return res.status(404).json({ error: "Incident not found." });
    res.json({ acknowledged: true });
  });
  app.get("/api/reports.csv", async (req, res) => {
    const monitors = await visibleMonitors(req);
    res
      .attachment("website-monitoring-report.csv")
      .type("text/csv")
      .send(
        csv([
          [
            "Name",
            "URL",
            "Monitoring",
            "Last status",
            "HTTP code",
            "Response (ms)",
            "Successful checks (%)",
            "Recorded checks",
            "Last checked (UTC)",
          ],
          ...monitors.map((m) => [
            m.name,
            m.url,
            m.active ? "Active" : "Paused",
            m.lastStatus || "Pending",
            m.lastCode,
            m.lastResponseMs,
            m.uptime?.toFixed(2),
            m.checkCount,
            m.lastCheckedAt,
          ]),
        ]),
      );
  });
  app.get("/api/monitors/:id/report.csv", async (req, res) => {
    const monitor = await visibleMonitor(req, req.params.id);
    if (!monitor) return res.status(404).json({ error: "Website not found." });
    const history = await store.history(monitor.id, 1000);
    res
      .attachment("website-check-history.csv")
      .type("text/csv")
      .send(
        csv([
          [
            "Website",
            "URL",
            "Checked at (UTC)",
            "Status",
            "HTTP code",
            "Total response (ms)",
            "Details",
            "Attempts",
          ],
          ...history.map((c) => [
            monitor.name,
            monitor.url,
            c.checkedAt,
            c.status,
            c.statusCode,
            c.responseTimeMs,
            c.message,
            JSON.stringify(c.attempts),
          ]),
        ]),
      );
  });
  let quickCheckRunning = false;
  app.post("/api/check", limitChecks, async (req, res) => {
    const url = normalizeUrl(req.body?.url);
    if (quickCheckRunning)
      return res.status(429).json({
        error: "A quick check is already running. Try again shortly.",
      });
    quickCheckRunning = true;
    try {
      res.json({ url, ...(await checkWebsite(url)) });
    } finally {
      quickCheckRunning = false;
    }
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "API endpoint not found." }),
  );
  const dist = path.join(__dirname, "..", "dist");
  app.use(
    express.static(dist, {
      index: false,
      maxAge: auth ? 0 : "1h",
      setHeaders: auth
        ? (res) => res.setHeader("Cache-Control", "private, no-store")
        : undefined,
    }),
  );
  app.get(["/", "/admin", "/admin/"], (req, res) => {
    if (fs.existsSync(path.join(dist, "index.html")))
      return res
        .set("Cache-Control", auth ? "private, no-store" : "no-cache")
        .sendFile(path.join(dist, "index.html"));
    res
      .status(503)
      .type("text")
      .send("Build the dashboard with npm run build, then refresh this page.");
  });
  app.use((req, res) =>
    res
      .status(404)
      .type("text")
      .send("Page not found. Return to the dashboard at /."),
  );
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const duplicate =
      error.code === "23505" || /UNIQUE constraint failed/.test(error.message);
    const status = duplicate
      ? 409
      : error.code === "BLOCKED"
        ? 400
        : error.status || (error.type === "entity.parse.failed" ? 400 : 500);
    if (status === 500) console.error("API error:", error.message);
    res.status(status).json({
      error: duplicate
        ? "This website is already being monitored."
        : status === 500
          ? "The request could not be completed. Please try again."
          : error.message,
    });
  });
  return app;
}
module.exports = { createApp, validateMonitor, csvCell };
