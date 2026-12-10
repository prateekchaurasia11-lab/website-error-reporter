const { randomUUID } = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");

const schema = `
CREATE TABLE IF NOT EXISTS monitors (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE,
 interval_seconds INTEGER NOT NULL, timeout_ms INTEGER NOT NULL, slow_ms INTEGER NOT NULL,
 active INTEGER NOT NULL DEFAULT 1, next_check TEXT NOT NULL, created_at TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS checks (
 id TEXT PRIMARY KEY, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
 status TEXT NOT NULL, status_code INTEGER, response_time_ms INTEGER NOT NULL,
 message TEXT NOT NULL, checked_at TEXT NOT NULL, attempts_json TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS checks_monitor_time ON checks(monitor_id, checked_at DESC);
CREATE TABLE IF NOT EXISTS incidents (
 id TEXT PRIMARY KEY, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
 title TEXT NOT NULL, status TEXT NOT NULL, opened_at TEXT NOT NULL,
 resolved_at TEXT, acknowledged INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_incident ON incidents(monitor_id) WHERE resolved_at IS NULL;
`;

function monitorRow(row) {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    active: Boolean(row.active),
    intervalSeconds: row.interval_seconds,
    timeoutMs: row.timeout_ms,
    slowMs: row.slow_ms,
    nextCheck: row.next_check,
    createdAt: row.created_at,
    revision: row.revision,
    lastStatus: row.last_status || null,
    lastCode: row.last_code ?? null,
    lastResponseMs: row.last_response_ms ?? null,
    lastCheckedAt: row.last_checked_at || null,
    lastMessage: row.last_message || null,
    checkCount: Number(row.check_count || 0),
    uptime: row.uptime == null ? null : Number(row.uptime),
    averageResponseMs:
      row.average_response_ms == null
        ? null
        : Math.round(Number(row.average_response_ms)),
  };
}

async function createStore({
  filePath = path.join(__dirname, "..", "data", "reporter.db"),
  databaseUrl,
} = {}) {
  let query, transaction, close, acquireCheck;
  const kind = databaseUrl ? "postgresql" : "sqlite";
  const lockMonitor = kind === "postgresql" ? " FOR UPDATE" : "";
  if (databaseUrl) {
    const { Pool } = require("pg");
    const pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 5000,
    });
    pool.on("error", (error) =>
      console.error("Database connection error:", error.message),
    );
    query = async (sql, values = []) => (await pool.query(sql, values)).rows;
    acquireCheck = async (id) => {
      const client = await pool.connect();
      let broken = false,
        commit = false;
      const onError = () => {
        broken = true;
      };
      client.on("error", onError);
      const releaseClient = () => {
        client.removeListener("error", onError);
        client.release(broken);
      };
      try {
        await client.query("BEGIN");
        const lock = await client.query(
          "SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired",
          [id],
        );
        if (!lock.rows[0].acquired) {
          await client.query("ROLLBACK");
          releaseClient();
          return null;
        }
      } catch (error) {
        broken = true;
        releaseClient();
        throw error;
      }
      // The result commits on the same connection that owns the check lock.
      return {
        transaction: async (fn) => {
          const result = await fn(
            async (sql, values = []) => (await client.query(sql, values)).rows,
          );
          commit = true;
          return result;
        },
        release: async () => {
          try {
            if (broken)
              throw new Error(
                "Database check connection was lost; the result was not saved.",
              );
            await client.query(commit ? "COMMIT" : "ROLLBACK");
          } catch (error) {
            broken = true;
            throw error;
          } finally {
            releaseClient();
          }
        },
      };
    };
    transaction = async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(
          async (sql, values = []) => (await client.query(sql, values)).rows,
        );
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    };
    close = () => pool.end();
    await pool.query(schema);
    await pool.query(
      "ALTER TABLE monitors ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0",
    );
    await pool.query(
      "ALTER TABLE checks ADD COLUMN IF NOT EXISTS attempts_json TEXT NOT NULL DEFAULT '[]'",
    );
  } else {
    const { DatabaseSync } = require("node:sqlite");
    if (filePath !== ":memory:")
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const db = new DatabaseSync(filePath);
    db.exec(
      "PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;",
    );
    db.exec(schema);
    if (
      !db
        .prepare("PRAGMA table_info(monitors)")
        .all()
        .some((column) => column.name === "revision")
    )
      db.exec(
        "ALTER TABLE monitors ADD COLUMN revision INTEGER NOT NULL DEFAULT 0",
      );
    if (
      !db
        .prepare("PRAGMA table_info(checks)")
        .all()
        .some((column) => column.name === "attempts_json")
    )
      db.exec(
        "ALTER TABLE checks ADD COLUMN attempts_json TEXT NOT NULL DEFAULT '[]'",
      );
    query = async (sql, values = []) => {
      const statement = db.prepare(sql.replace(/\$\d+/g, "?"));
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /RETURNING/i.test(sql))
        return statement.all(...values);
      statement.run(...values);
      return [];
    };
    transaction = async (fn) => {
      db.exec("BEGIN");
      try {
        const result = await fn(query);
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    };
    close = async () => db.close();
    acquireCheck = async () => ({ transaction, release: async () => {} });
  }
  let pending = Promise.resolve();
  const write = (fn, transact = transaction) => {
    const operation = pending.then(() => transact(fn));
    pending = operation.catch(() => {});
    return operation;
  };

  const store = {
    kind,
    acquireCheck,
    async ping() {
      await query("SELECT 1");
    },
    close: async () => {
      await pending;
      await close();
    },
    async createMonitor(data) {
      return write(async (q) => {
        const id = randomUUID(),
          now = new Date().toISOString();
        const rows = await q(
          "INSERT INTO monitors (id,name,url,interval_seconds,timeout_ms,slow_ms,next_check,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
          [
            id,
            data.name,
            data.url,
            data.intervalSeconds,
            data.timeoutMs,
            data.slowMs,
            now,
            now,
          ],
        );
        return monitorRow(rows[0]);
      });
    },
    async getMonitor(id) {
      const rows = await query("SELECT * FROM monitors WHERE id=$1", [id]);
      return rows[0] ? monitorRow(rows[0]) : null;
    },
    async updateMonitor(id, patch, validate = (data) => data) {
      return write(async (q) => {
        const current = (
          await q("SELECT * FROM monitors WHERE id=$1" + lockMonitor, [id])
        )[0];
        if (!current) return null;
        const previous = monitorRow(current);
        const data = validate({ ...previous, ...patch }, previous);
        const rows = await q(
          "UPDATE monitors SET name=$1,url=$2,interval_seconds=$3,timeout_ms=$4,slow_ms=$5,active=$6,next_check=$7,revision=revision+1 WHERE id=$8 RETURNING *",
          [
            data.name,
            data.url,
            data.intervalSeconds,
            data.timeoutMs,
            data.slowMs,
            data.active ? 1 : 0,
            new Date().toISOString(),
            id,
          ],
        );
        return rows[0] ? monitorRow(rows[0]) : null;
      });
    },
    async deleteMonitor(id) {
      return write(
        async (q) =>
          (await q("DELETE FROM monitors WHERE id=$1 RETURNING id", [id]))
            .length > 0,
      );
    },
    async listMonitors() {
      const rows = await query(`SELECT m.*,
        (SELECT status FROM checks WHERE monitor_id=m.id ORDER BY checked_at DESC,id DESC LIMIT 1) AS last_status,
        (SELECT status_code FROM checks WHERE monitor_id=m.id ORDER BY checked_at DESC,id DESC LIMIT 1) AS last_code,
        (SELECT response_time_ms FROM checks WHERE monitor_id=m.id ORDER BY checked_at DESC,id DESC LIMIT 1) AS last_response_ms,
        (SELECT checked_at FROM checks WHERE monitor_id=m.id ORDER BY checked_at DESC,id DESC LIMIT 1) AS last_checked_at,
        (SELECT message FROM checks WHERE monitor_id=m.id ORDER BY checked_at DESC,id DESC LIMIT 1) AS last_message,
        (SELECT COUNT(*) FROM checks WHERE monitor_id=m.id) AS check_count,
        (SELECT AVG(CASE WHEN status IN ('UP','SLOW') THEN 100.0 ELSE 0.0 END) FROM checks WHERE monitor_id=m.id) AS uptime,
        (SELECT AVG(response_time_ms) FROM checks WHERE monitor_id=m.id AND status_code IS NOT NULL) AS average_response_ms
        FROM monitors m ORDER BY created_at DESC,id DESC`);
      return rows.map(monitorRow);
    },
    async history(id, limit = 100) {
      const rows = await query(
        "SELECT * FROM checks WHERE monitor_id=$1 ORDER BY checked_at DESC,id DESC LIMIT $2",
        [id, limit],
      );
      return rows.map((row) => ({
        id: row.id,
        monitorId: row.monitor_id,
        status: row.status,
        statusCode: row.status_code,
        responseTimeMs: row.response_time_ms,
        message: row.message,
        checkedAt: row.checked_at,
        attempts: JSON.parse(row.attempts_json),
      }));
    },
    async recordCheck(id, result, expectedRevision, lease) {
      return write(async (q) => {
        const monitors = await q(
          "SELECT * FROM monitors WHERE id=$1" + lockMonitor,
          [id],
        );
        if (
          !monitors[0] ||
          !monitors[0].active ||
          (expectedRevision !== undefined &&
            monitors[0].revision !== expectedRevision)
        )
          return null;
        const now = new Date().toISOString();
        const previous = await q(
          "SELECT checked_at FROM checks WHERE monitor_id=$1 ORDER BY checked_at DESC LIMIT 1",
          [id],
        );
        // Monotonic timestamps make back-to-back results deterministic.
        const checkedAt =
          previous[0]?.checked_at >= now
            ? new Date(Date.parse(previous[0].checked_at) + 1).toISOString()
            : now;
        const check = { ...result, id: randomUUID(), monitorId: id, checkedAt };
        await q(
          "INSERT INTO checks (id,monitor_id,status,status_code,response_time_ms,message,checked_at,attempts_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
          [
            check.id,
            id,
            result.status,
            result.statusCode,
            result.responseTimeMs,
            result.message,
            checkedAt,
            JSON.stringify(result.attempts || []),
          ],
        );
        await q("UPDATE monitors SET next_check=$1 WHERE id=$2", [
          new Date(
            Date.now() + monitors[0].interval_seconds * 1000,
          ).toISOString(),
          id,
        ]);
        if (result.status === "UP") {
          await q(
            "UPDATE incidents SET resolved_at=$1 WHERE monitor_id=$2 AND resolved_at IS NULL",
            [checkedAt, id],
          );
        } else {
          const open = await q(
            "SELECT id FROM incidents WHERE monitor_id=$1 AND resolved_at IS NULL",
            [id],
          );
          if (open[0])
            await q("UPDATE incidents SET status=$1,title=$2 WHERE id=$3", [
              result.status,
              result.message,
              open[0].id,
            ]);
          else
            await q(
              "INSERT INTO incidents (id,monitor_id,title,status,opened_at) VALUES ($1,$2,$3,$4,$5)",
              [randomUUID(), id, result.message, result.status, checkedAt],
            );
        }
        await q(
          "DELETE FROM checks WHERE monitor_id=$1 AND id NOT IN (SELECT id FROM checks WHERE monitor_id=$2 ORDER BY checked_at DESC,id DESC LIMIT 1000)",
          [id, id],
        );
        await q(
          "DELETE FROM incidents WHERE resolved_at IS NOT NULL AND id NOT IN (SELECT id FROM incidents WHERE resolved_at IS NOT NULL ORDER BY opened_at DESC LIMIT 200)",
        );
        return check;
      }, lease?.transaction);
    },
    async listIncidents() {
      const rows = await query(
        "SELECT i.*,m.name,m.url FROM incidents i JOIN monitors m ON m.id=i.monitor_id ORDER BY opened_at DESC,id DESC LIMIT 300",
      );
      return rows.map((row) => ({
        id: row.id,
        monitorId: row.monitor_id,
        name: row.name,
        url: row.url,
        title: row.title,
        status: row.status,
        openedAt: row.opened_at,
        resolvedAt: row.resolved_at,
        acknowledged: Boolean(row.acknowledged),
      }));
    },
    async acknowledgeIncident(id) {
      return write(
        async (q) =>
          (
            await q(
              "UPDATE incidents SET acknowledged=1 WHERE id=$1 RETURNING id",
              [id],
            )
          ).length > 0,
      );
    },
  };
  return store;
}

module.exports = { createStore };
