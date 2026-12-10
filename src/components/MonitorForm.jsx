import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  X,
  Check,
  CircleAlert,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import { frequency } from "../lib";
export default function MonitorForm({ monitor, onCancel, onSave }) {
  const [values, setValues] = useState(
    monitor || {
      name: "",
      url: "",
      intervalSeconds: 60,
      timeoutMs: 10000,
      slowMs: 2000,
    },
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const input = useRef(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const update = (event) =>
    setValues((current) => ({
      ...current,
      [event.target.name]:
        event.target.type === "number" || event.target.tagName === "SELECT"
          ? Number(event.target.value)
          : event.target.value,
    }));
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(values);
    } catch (error) {
      setError(error.message);
      setSaving(false);
    }
  }
  return (
    <section className="form-panel" aria-labelledby="form-title">
      <div className="section-heading">
        <div>
          <h2 id="form-title">{monitor ? "Edit website" : "Add a website"}</h2>
          <p>
            We’ll check the URL automatically and keep a record of every result.
          </p>
        </div>
        <button
          className="icon-button"
          onClick={onCancel}
          aria-label="Close website form"
        >
          <X size={20} />
        </button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            Website name
            <input
              ref={input}
              name="name"
              value={values.name}
              onChange={update}
              maxLength={80}
              placeholder="e.g. My portfolio"
            />
          </label>
          <label>
            Website URL
            <input
              name="url"
              type="url"
              required
              maxLength={2048}
              value={values.url}
              readOnly={Boolean(monitor)}
              onChange={update}
              placeholder="https://example.com"
            />
            {monitor && (
              <small>To monitor a different URL, add a new website.</small>
            )}
          </label>
        </div>
        <div className="form-grid three">
          <label>
            Check every
            <select
              name="intervalSeconds"
              value={values.intervalSeconds}
              onChange={update}
            >
              {[30, 60, 120, 300, 600, 1800, 3600, 21600, 86400].map((n) => (
                <option key={n} value={n}>
                  {frequency(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Timeout (milliseconds)
            <input
              name="timeoutMs"
              type="number"
              required
              min="2000"
              max="30000"
              step="100"
              value={values.timeoutMs}
              onChange={update}
            />
          </label>
          <label>
            Slow above (milliseconds)
            <input
              name="slowMs"
              type="number"
              required
              min="100"
              max={values.timeoutMs}
              step="100"
              value={values.slowMs}
              onChange={update}
            />
          </label>
        </div>
        {error && (
          <p className="inline-error" role="alert">
            <CircleAlert size={17} />
            {error}
          </p>
        )}
        <div className="form-actions">
          <p>
            <ShieldCheck size={16} />
            Public HTTP and HTTPS websites
          </p>
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="button primary" disabled={saving}>
            {saving ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Plus size={17} />
            )}
            {saving ? "Saving…" : monitor ? "Save changes" : "Start monitoring"}
          </button>
        </div>
      </form>
    </section>
  );
}
