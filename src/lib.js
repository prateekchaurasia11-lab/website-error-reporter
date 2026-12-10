import { LayoutDashboard, Globe2, Bell, FileDown } from "lucide-react";
const tabs = [
  { id: "overview", name: "Overview", icon: LayoutDashboard },
  { id: "websites", name: "Websites", icon: Globe2 },
  { id: "incidents", name: "Incidents", icon: Bell },
  { id: "reports", name: "Reports", icon: FileDown },
];
const statusLabel = {
  UP: "Operational",
  SLOW: "Slow response",
  HTTP_ERROR: "HTTP error",
  TIMEOUT: "Timed out",
  DNS_ERROR: "DNS error",
  TLS_ERROR: "Certificate error",
  NETWORK_ERROR: "Connection error",
  REDIRECT_ERROR: "Redirect error",
  BLOCKED: "Address blocked",
  PENDING: "Awaiting check",
  PAUSED: "Paused",
};
const tone = (status) =>
  status === "UP"
    ? "good"
    : status === "SLOW"
      ? "warning"
      : ["PENDING", "PAUSED"].includes(status) || !status
        ? "neutral"
        : "bad";
const ms = (value) =>
  value == null ? "—" : `${Math.round(value).toLocaleString()} ms`;
const percent = (value) =>
  value == null ? "—" : `${Number(value).toFixed(1)}%`;
const fullDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not checked yet";
function ago(value) {
  if (!value) return "Not checked yet";
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(value)) / 1000),
  );
  return seconds < 10
    ? "Just now"
    : seconds < 60
      ? `${seconds}s ago`
      : seconds < 3600
        ? `${Math.floor(seconds / 60)}m ago`
        : seconds < 86400
          ? `${Math.floor(seconds / 3600)}h ago`
          : `${Math.floor(seconds / 86400)}d ago`;
}
const frequency = (seconds) =>
  seconds < 60
    ? `${seconds} seconds`
    : seconds < 3600
      ? `${seconds / 60} minute${seconds === 60 ? "" : "s"}`
      : `${seconds / 3600} hour${seconds === 3600 ? "" : "s"}`;

async function api(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
      signal: options.signal || AbortSignal.timeout(70000),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(
      "Cannot reach the server. Make sure the project is running, then try again.",
    );
  }
  const data = await response
    .json()
    .catch(() => ({ error: "The server returned an unexpected response." }));
  if (!response.ok)
    throw new Error(data.error || "The request failed. Please try again.");
  return data;
}

export { tabs, statusLabel, tone, ms, percent, fullDate, ago, frequency, api };
