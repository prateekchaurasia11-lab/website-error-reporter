import React from "react";
import { Globe2, Check, CheckCircle2, CircleAlert } from "lucide-react";
import { statusLabel, tone, ago } from "../lib";
function Status({ value, paused }) {
  const status = paused ? "PAUSED" : value || "PENDING";
  return (
    <span className={`status ${tone(status)}`}>
      <span className="status-dot" />
      {statusLabel[status] || status}
    </span>
  );
}

function Empty({ icon: Icon = Globe2, title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-symbol">
        <Icon size={29} strokeWidth={1.5} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

function IncidentList({
  incidents,
  onSelect,
  onAcknowledge,
  canManage = true,
}) {
  return (
    <div className="incident-list">
      {incidents.map((incident) => (
        <article className="incident-row" key={incident.id}>
          <span
            className={`incident-symbol ${incident.resolvedAt ? "good" : tone(incident.status)}`}
          >
            {incident.resolvedAt ? (
              <CheckCircle2 size={19} />
            ) : (
              <CircleAlert size={19} />
            )}
          </span>
          <div className="incident-copy">
            <button
              className="text-button"
              onClick={() => onSelect(incident.monitorId)}
            >
              {incident.name}
            </button>
            <p>{incident.title}</p>
            <span>
              {incident.resolvedAt
                ? `Recovered ${ago(incident.resolvedAt)}`
                : `Opened ${ago(incident.openedAt)}`}
              {incident.acknowledged && " · Acknowledged"}
            </span>
          </div>
          {incident.resolvedAt ? (
            <span className="resolved-label">Resolved</span>
          ) : !incident.acknowledged && canManage ? (
            <button
              className="button secondary small"
              onClick={() => onAcknowledge(incident.id)}
            >
              <Check size={14} />
              Acknowledge
            </button>
          ) : (
            <span className="muted small-text">Watching for recovery</span>
          )}
        </article>
      ))}
    </div>
  );
}

export { Status, Empty, IncidentList };
