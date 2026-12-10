import React, { useEffect, useState } from "react";
import {
  Activity,
  Globe2,
  RefreshCw,
  ExternalLink,
  X,
  Pause,
  Play,
  Pencil,
  Trash2,
  Check,
  Download,
  LoaderCircle,
  CircleHelp,
} from "lucide-react";
import { api, tone, ms, percent, fullDate, ago, frequency } from "../lib";
import { Status } from "./shared";
function Chart({ checks }) {
  const points = [...checks]
    .reverse()
    .filter((item) => item.statusCode != null);
  if (!points.length)
    return (
      <div className="chart-empty">
        <Activity size={28} />
        <p>Response history will appear after the first completed check.</p>
      </div>
    );
  const max = Math.max(200, ...points.map((p) => p.responseTimeMs)) * 1.15;
  const width = 640,
    height = 160,
    pad = 12;
  const xy = points.map((p, i) => [
    pad + (i / Math.max(1, points.length - 1)) * (width - pad * 2),
    height - pad - (p.responseTimeMs / max) * (height - pad * 2),
  ]);
  return (
    <div className="chart">
      <div className="chart-axis">
        <span>{ms(max)}</span>
        <span>{ms(max / 2)}</span>
        <span>0 ms</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Response times for ${points.length} recent checks, from ${ms(Math.min(...points.map((p) => p.responseTimeMs)))} to ${ms(Math.max(...points.map((p) => p.responseTimeMs)))}`}
      >
        <path className="chart-grid" d="M0 12H640M0 80H640M0 148H640" />
        {xy.length > 1 && (
          <>
            <path
              d={`M${xy.map((p) => p.join(",")).join(" L")} L${xy.at(-1)[0]},148 L${xy[0][0]},148 Z`}
              fill="var(--accent-soft)"
            />
            <polyline
              points={xy.map((p) => p.join(",")).join(" ")}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </>
        )}
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" fill="var(--accent)">
            <title>
              {fullDate(points[i].checkedAt)}: {ms(points[i].responseTimeMs)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="chart-labels">
        <span>{fullDate(points[0].checkedAt)}</span>
        <span>Latest check</span>
      </div>
    </div>
  );
}

export default function Detail({
  monitor,
  onClose,
  onEdit,
  onDelete,
  onToggle,
  onCheck,
  checking,
  reloadKey,
  canManage = true,
}) {
  const [checks, setChecks] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api(`/api/monitors/${monitor.id}/history`, { signal: controller.signal })
      .then((data) => {
        setChecks(data.checks);
        setError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [monitor.id, reloadKey]);
  return (
    <section className="detail" aria-labelledby="detail-title">
      <div className="section-heading">
        <div className="detail-name">
          <span className="site-icon">
            <Globe2 size={23} />
          </span>
          <div>
            <h2 id="detail-title">{monitor.name}</h2>
            <a href={monitor.url} target="_blank" rel="noreferrer">
              {monitor.url}
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close website details"
        >
          <X size={20} />
        </button>
      </div>
      <div className="detail-state">
        <Status value={monitor.lastStatus} paused={!monitor.active} />
        <span>Last checked {ago(monitor.lastCheckedAt)}</span>
        <span>Every {frequency(monitor.intervalSeconds)}</span>
      </div>
      {monitor.lastMessage && (
        <p className={`diagnosis ${tone(monitor.lastStatus)}`}>
          <CircleHelp size={18} />
          {monitor.lastMessage}
        </p>
      )}
      <div className="detail-metrics">
        <div>
          <span>Latest response</span>
          <strong>{ms(monitor.lastResponseMs)}</strong>
        </div>
        <div>
          <span>Successful checks</span>
          <strong>{percent(monitor.uptime)}</strong>
        </div>
        <div>
          <span>HTTP status</span>
          <strong>{monitor.lastCode ?? "—"}</strong>
        </div>
        <div>
          <span>Recorded checks</span>
          <strong>{monitor.checkCount}</strong>
        </div>
      </div>
      <div className="section-heading compact">
        <h3>Response time</h3>
        <span>Latest {checks.length} checks · time to response headers</span>
      </div>
      {error ? (
        <p className="inline-error" role="alert">
          {error}
        </p>
      ) : loading ? (
        <div className="chart-empty">
          <LoaderCircle className="spin" />
          Loading history…
        </div>
      ) : (
        <Chart checks={checks} />
      )}
      {checks[0]?.attempts?.length > 0 && (
        <details className="attempt-details">
          <summary>
            Latest check: {checks[0].attempts.length} attempt
            {checks[0].attempts.length === 1 ? "" : "s"}
          </summary>
          <ol>
            {checks[0].attempts.map((attempt, index) => (
              <li key={index}>
                <div>
                  <Status value={attempt.status} />
                  <span>
                    {attempt.statusCode ? `HTTP ${attempt.statusCode} · ` : ""}
                    {ms(attempt.responseTimeMs)}
                  </span>
                </div>
                <p>{attempt.message}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className="detail-toolbar">
        {canManage && (
          <>
            <button
              className="button primary"
              disabled={checking || !monitor.active}
              onClick={() => onCheck(monitor)}
            >
              <RefreshCw size={16} className={checking ? "spin" : ""} />
              {checking ? "Checking…" : "Check now"}
            </button>
            <button
              className="button secondary"
              onClick={() => onToggle(monitor)}
            >
              {monitor.active ? <Pause size={16} /> : <Play size={16} />}
              {monitor.active ? "Pause" : "Resume"}
            </button>
            <button
              className="button secondary"
              onClick={() => onEdit(monitor)}
            >
              <Pencil size={16} />
              Edit
            </button>
          </>
        )}
        <a
          className="button secondary"
          href={`/api/monitors/${monitor.id}/report.csv`}
          download
        >
          <Download size={16} />
          Export history
        </a>
        {canManage && (
          <button
            className="button danger subtle"
            onClick={() => onDelete(monitor)}
          >
            <Trash2 size={16} />
            Delete
          </button>
        )}
      </div>
      <div className="history">
        <h3>Check history</h3>
        {!checks.length ? (
          <p className="muted">No checks recorded yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Checked at</th>
                  <th>Result</th>
                  <th>HTTP</th>
                  <th>Response</th>
                </tr>
              </thead>
              <tbody>
                {checks.slice(0, 20).map((check) => (
                  <tr key={check.id}>
                    <td title={check.message}>{fullDate(check.checkedAt)}</td>
                    <td>
                      <Status value={check.status} />
                    </td>
                    <td>{check.statusCode ?? "—"}</td>
                    <td>{ms(check.responseTimeMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
