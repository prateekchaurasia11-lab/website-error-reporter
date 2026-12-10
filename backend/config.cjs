function readConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  const username = env.APP_USERNAME || "";
  const password = env.APP_PASSWORD || "";
  if (Boolean(username) !== Boolean(password))
    throw new Error(
      "Set both APP_USERNAME and APP_PASSWORD, or leave both unset locally.",
    );
  if (username.includes(":"))
    throw new Error("APP_USERNAME cannot contain a colon.");
  if (production && (!username || password.length < 20))
    throw new Error(
      "Production requires APP_USERNAME and APP_PASSWORD (at least 20 characters).",
    );
  if (production && !env.DATABASE_URL)
    throw new Error(
      "Production requires DATABASE_URL for persistent PostgreSQL storage.",
    );
  if (env.DATABASE_URL) {
    let database;
    try {
      database = new URL(env.DATABASE_URL);
    } catch {
      throw new Error(
        "DATABASE_URL must be a valid PostgreSQL connection URL.",
      );
    }
    if (
      !["postgres:", "postgresql:"].includes(database.protocol) ||
      !database.hostname
    )
      throw new Error("DATABASE_URL must be a PostgreSQL connection URL.");
  }
  const origins = [
    ...new Set([env.APP_ORIGIN, env.RENDER_EXTERNAL_URL].filter(Boolean)),
  ];
  const allowedOrigins = [];
  let publicOrigin;
  for (const origin of origins) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Error("APP_ORIGIN must be a valid browser origin.");
    }
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      (production && url.protocol !== "https:")
    )
      throw new Error(
        "APP_ORIGIN must be an HTTPS origin in production, without a path or credentials.",
      );
    allowedOrigins.push(url.origin);
  }
  publicOrigin = allowedOrigins[0];
  if (production && !publicOrigin)
    throw new Error(
      "Set APP_ORIGIN or use the Render-provided RENDER_EXTERNAL_URL.",
    );
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be a whole number between 1 and 65535.");
  return {
    host: env.HOST || (production ? "0.0.0.0" : "127.0.0.1"),
    port,
    publicOrigin,
    allowedOrigins,
    publicDemo: env.PUBLIC_DEMO === "1",
    auth: username ? { username, password } : null,
    databaseUrl: env.DATABASE_URL,
    filePath: env.DATA_FILE,
  };
}

module.exports = { readConfig };
