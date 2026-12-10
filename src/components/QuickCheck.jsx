import React, { useState } from "react";
import { api, ms } from "../lib";
import { Status } from "./shared";

export default function QuickCheck() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  async function check(event) {
    event.preventDefault();
    setRunning(true);
    setResult(null);
    setError("");
    try {
      setResult(
        await api("/api/check", {
          method: "POST",
          body: JSON.stringify({ url }),
        }),
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setRunning(false);
    }
  }
  return (
    <section className="panel quick-check" aria-labelledby="quick-check-title">
      <h2 id="quick-check-title">Try a website check</h2>
      <p>
        Check a public URL without signing in. This check is not saved to the
        monitoring workspace.
      </p>
      <form onSubmit={check}>
        <label htmlFor="quick-url">Website URL to check</label>
        <div className="quick-check-fields">
          <input
            id="quick-url"
            type="url"
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
          />
          <button className="button primary" disabled={running}>
            {running ? "Checking…" : "Check website"}
          </button>
        </div>
      </form>
      <div aria-live="polite">
        {error && <p className="inline-error">{error}</p>}
        {result && (
          <div className="quick-result" data-testid="quick-check-result">
            <Status value={result.status} />
            <p>{result.message}</p>
            <span>
              {result.statusCode ? `HTTP ${result.statusCode} · ` : ""}
              {ms(result.responseTimeMs)}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
