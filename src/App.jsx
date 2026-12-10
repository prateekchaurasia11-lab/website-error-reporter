import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Globe2,
  Bell,
  FileDown,
  Plus,
  Search,
  RefreshCw,
  ChevronRight,
  X,
  Clock3,
  Trash2,
  Check,
  CheckCircle2,
  CircleAlert,
  ShieldCheck,
  Server,
  SlidersHorizontal,
  WifiOff,
  Menu,
  Inbox,
  Download,
  LoaderCircle,
} from "lucide-react";
import { tabs, ms, percent, fullDate, ago, frequency, api } from "./lib";
import { Status, Empty, IncidentList } from "./components/shared";
import MonitorForm from "./components/MonitorForm";
import Detail from "./components/MonitorDetail";
import QuickCheck from "./components/QuickCheck";
export default function App() {
  const [tab, setTab] = useState("overview");
  const [state, setState] = useState({
    monitors: [],
    incidents: [],
    checking: [],
    database: null,
    canManage: false,
    publicDemo: false,
  });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [toast, setToast] = useState("");
  const [form, setForm] = useState(null),
    [selected, setSelected] = useState(null),
    [deleting, setDeleting] = useState(null);
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [incidentFilter, setIncidentFilter] = useState("open");
  const [pending, setPending] = useState([]),
    [mobileNav, setMobileNav] = useState(false),
    [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const inflight = useRef(false),
    mounted = useRef(true),
    lastCheck = useRef("");
  const formRef = useRef(null),
    detailRef = useRef(null),
    deleteDialog = useRef(null),
    deleteCancel = useRef(null);
  const menuRef = useRef(null),
    sidebarRef = useRef(null),
    navWasOpen = useRef(false);

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const next = await api("/api/state");
      if (!mounted.current) return;
      setState(next);
      setError("");
      const signature = next.monitors
        .map((m) => `${m.id}:${m.lastCheckedAt}`)
        .join("|");
      if (signature !== lastCheck.current) {
        lastCheck.current = signature;
        setReloadKey((value) => value + 1);
      }
    } catch (error) {
      if (mounted.current) setError(error.message);
    } finally {
      inflight.current = false;
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (form)
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [form]);
  useEffect(() => {
    if (selected)
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);
  useEffect(() => {
    if (deleting) {
      deleteDialog.current?.showModal();
      deleteCancel.current?.focus();
    } else deleteDialog.current?.close();
  }, [deleting]);
  useEffect(() => {
    if (!mobileNav) {
      if (navWasOpen.current) menuRef.current?.focus();
      navWasOpen.current = false;
      return;
    }
    navWasOpen.current = true;
    sidebarRef.current?.querySelector(".nav-link.selected")?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileNav(false);
      }
      if (event.key !== "Tab") return;
      const items = [...sidebarRef.current.querySelectorAll("a,button")].filter(
        (item) => item.getClientRects().length,
      );
      const first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keydown);
    };
  }, [mobileNav]);
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const changed = () => {
      if (!media.matches) setMobileNav(false);
    };
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);

  const active = state.monitors.filter((m) => m.active);
  const canManage = state.canManage;
  const checked = active.filter((m) => m.lastStatus);
  const healthy = checked.filter((m) => m.lastStatus === "UP");
  const open = state.incidents.filter((i) => !i.resolvedAt);
  const unacknowledged = open.filter((i) => !i.acknowledged).length;
  const totalChecks = state.monitors.reduce((sum, m) => sum + m.checkCount, 0);
  const uptime = totalChecks
    ? state.monitors.reduce(
        (sum, m) => sum + (m.uptime || 0) * m.checkCount,
        0,
      ) / totalChecks
    : null;
  const responseMonitors = state.monitors.filter(
    (m) => m.averageResponseMs != null,
  );
  const avg = responseMonitors.length
    ? responseMonitors.reduce((sum, m) => sum + m.averageResponseMs, 0) /
      responseMonitors.length
    : null;
  const checking = [...new Set([...state.checking, ...pending])];
  const current = state.monitors.find((m) => m.id === selected);
  const filtered = state.monitors.filter(
    (m) =>
      `${m.name} ${m.url}`.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "all" ||
        (filter === "paused" && !m.active) ||
        (filter === "up" && m.active && m.lastStatus === "UP") ||
        (filter === "issues" &&
          m.active &&
          m.lastStatus &&
          m.lastStatus !== "UP") ||
        (filter === "pending" && m.active && !m.lastStatus)),
  );
  const visibleIncidents = state.incidents.filter(
    (i) =>
      incidentFilter === "all" ||
      (incidentFilter === "open" ? !i.resolvedAt : Boolean(i.resolvedAt)),
  );
  const headline = !active.length
    ? state.monitors.length
      ? "All website monitors are paused."
      : "Your websites, in view."
    : checked.length < active.length
      ? "Getting the first reading."
      : open.length
        ? `${open.length} ${open.length === 1 ? "website needs" : "websites need"} your attention.`
        : "Everything is looking good.";

  function navigate(id) {
    setTab(id);
    setForm(null);
    setSelected(null);
    setMobileNav(false);
  }
  function add() {
    setTab("websites");
    setSelected(null);
    setForm({ mode: "add" });
  }
  function edit(monitor) {
    setForm({ mode: "edit", monitor });
    setSelected(null);
  }
  async function save(values) {
    const editing = form.mode === "edit";
    const payload = {
      name: values.name,
      intervalSeconds: values.intervalSeconds,
      timeoutMs: values.timeoutMs,
      slowMs: values.slowMs,
      ...(!editing ? { url: values.url } : {}),
    };
    const result = await api(
      editing ? `/api/monitors/${form.monitor.id}` : "/api/monitors",
      { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) },
    );
    setForm(null);
    setToast(
      editing
        ? "Website settings updated."
        : "Website added. The first automatic check will begin shortly.",
    );
    await refresh();
    setSelected(result.id);
  }
  async function check(monitor) {
    setPending((ids) => [...ids, monitor.id]);
    try {
      await api(`/api/monitors/${monitor.id}/check`, { method: "POST" });
      await refresh();
      setToast(`Check completed for ${monitor.name}.`);
    } catch (error) {
      setToast(error.message);
    } finally {
      setPending((ids) => ids.filter((id) => id !== monitor.id));
    }
  }
  async function toggle(monitor) {
    try {
      await api(`/api/monitors/${monitor.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !monitor.active }),
      });
      await refresh();
      setToast(monitor.active ? "Monitoring paused." : "Monitoring resumed.");
    } catch (error) {
      setToast(error.message);
    }
  }
  async function remove() {
    try {
      await api(`/api/monitors/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      setSelected(null);
      await refresh();
      setToast("Website and its monitoring history deleted.");
    } catch (error) {
      setToast(error.message);
    }
  }
  async function checkAll() {
    setRefreshing(true);
    try {
      await api("/api/monitors/check-all", { method: "POST" });
      await refresh();
      setToast("Checks queued for your active websites.");
    } catch (error) {
      setToast(error.message);
    } finally {
      setRefreshing(false);
    }
  }
  async function acknowledge(id) {
    try {
      await api(`/api/incidents/${id}/acknowledge`, { method: "POST" });
      await refresh();
      setToast(
        "Incident acknowledged. It will close when the website recovers.",
      );
    } catch (error) {
      setToast(error.message);
    }
  }

  function selectIncident(id) {
    setTab("websites");
    setForm(null);
    setSelected(id);
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside
        ref={sidebarRef}
        id="main-navigation"
        className={`sidebar ${mobileNav ? "is-open" : ""}`}
      >
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate("overview");
          }}
        >
          <span className="brand-mark">
            <Activity size={24} />
          </span>
          <span>
            Website Error
            <br />
            <strong>Reporter</strong>
          </span>
        </a>
        <button
          className="icon-button mobile-close"
          onClick={() => setMobileNav(false)}
          aria-label="Close navigation"
        >
          <X />
        </button>
        <div className="workspace-label">
          {canManage ? "Your workspace" : "Public demo"}
        </div>
        <nav aria-label="Main navigation">
          {tabs.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              className={`nav-link ${tab === id ? "selected" : ""}`}
              onClick={() => navigate(id)}
              aria-current={tab === id ? "page" : undefined}
            >
              <Icon size={19} />
              {name}
              {id === "incidents" && unacknowledged > 0 && (
                <span className="nav-count">{unacknowledged}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="monitoring-note">
            <span className={`connection-light ${error ? "offline" : ""}`} />
            <span>
              {error ? "Server disconnected" : "Monitoring service online"}
            </span>
          </div>
          <p>Automatic checks run while your server is on.</p>
          <div className="workspace-user">
            <span className="avatar">P</span>
            <div>
              <strong>
                {canManage ? "Owner workspace" : "Project monitors"}
              </strong>
              <span>{canManage ? "Saved monitoring" : "Public view"}</span>
            </div>
            <ShieldCheck size={17} />
          </div>
        </div>
      </aside>
      {mobileNav && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <div className="main-shell" inert={mobileNav}>
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              ref={menuRef}
              className="icon-button mobile-menu"
              onClick={() => setMobileNav(true)}
              aria-label="Open navigation"
              aria-controls="main-navigation"
              aria-expanded={mobileNav}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{tabs.find((item) => item.id === tab).name}</strong>
          </div>
          <div className="topbar-end">
            <span className="live-status">
              <span className={`connection-light ${error ? "offline" : ""}`} />
              {error ? "Disconnected" : "Live updates"}
            </span>
            <button
              className="notification-button"
              onClick={() => navigate("incidents")}
              aria-label={`View incidents, ${unacknowledged} unacknowledged`}
            >
              <Bell size={20} />
              {unacknowledged > 0 && <span />}
            </button>
            <span className="avatar small-avatar">P</span>
          </div>
        </header>
        <main id="main">
          <div className="page-heading">
            <div>
              <h1>
                {tab === "overview"
                  ? "Overview"
                  : tab === "websites"
                    ? "Your websites"
                    : tab === "incidents"
                      ? "Incidents"
                      : "Monitoring reports"}
              </h1>
              <p>
                {tab === "overview"
                  ? "A clear picture of how your websites are doing."
                  : tab === "websites"
                    ? "Keep an eye on availability, errors and response times."
                    : tab === "incidents"
                      ? "Investigate issues and follow them through to recovery."
                      : "Take your monitoring data with you."}
              </p>
            </div>
            {canManage && (
              <button className="button primary" onClick={add}>
                <Plus size={18} />
                Add website
              </button>
            )}
          </div>
          {state.publicDemo && (
            <div className="demo-notice">
              <p>
                {canManage
                  ? "Owner workspace. Only the portfolio and Sourcewise demo monitors are publicly visible; other saved websites stay private."
                  : "Public demo. Explore live project monitors, history, incidents, and reports. Saved changes are owner-only."}
              </p>
              {!canManage && (
                <a className="button secondary small" href="/admin">
                  Owner sign in
                </a>
              )}
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <WifiOff size={19} />
              <span>{error}</span>
              <button className="text-button" onClick={refresh}>
                Retry connection
              </button>
            </div>
          )}
          {loading ? (
            <div className="loading-page" role="status">
              <LoaderCircle className="spin" size={30} />
              Loading your workspace…
            </div>
          ) : (
            <>
              {state.publicDemo && tab === "overview" && <QuickCheck />}
              {canManage && form && (
                <div ref={formRef} className="scroll-target">
                  <MonitorForm
                    key={form.monitor?.id || "new"}
                    monitor={form.monitor}
                    onCancel={() => setForm(null)}
                    onSave={save}
                  />
                </div>
              )}
              {tab === "overview" && (
                <>
                  <section
                    className={`health-banner ${open.length ? "attention" : ""}`}
                  >
                    <span className="health-icon">
                      {open.length ? (
                        <CircleAlert size={28} />
                      ) : !active.length ? (
                        <Activity size={28} />
                      ) : (
                        <ShieldCheck size={28} />
                      )}
                    </span>
                    <div>
                      <h2>{headline}</h2>
                      <p>
                        {!active.length
                          ? state.monitors.length
                            ? "Resume a website to restart automatic checks."
                            : canManage
                              ? "Add your first website and let us take it from here."
                              : "The demo monitors are getting ready. Try a website check above."
                          : `${healthy.length} of ${active.length} active websites operational${active.length - checked.length ? ` · ${active.length - checked.length} awaiting a check` : ""}.`}
                      </p>
                    </div>
                    <span className="health-end">
                      <Clock3 size={15} />
                      {state.serverTime
                        ? `Updated ${ago(state.serverTime)}`
                        : "Waiting for data"}
                    </span>
                  </section>
                  <section className="metrics" aria-label="Monitoring summary">
                    <div>
                      <span className="metric-title">
                        <Globe2 size={17} />
                        Monitored websites
                      </span>
                      <strong>
                        {state.monitors.length}
                        <span className="metric-unit">websites</span>
                      </strong>
                      <p>
                        {active.length} active ·{" "}
                        {state.monitors.length - active.length} paused
                      </p>
                    </div>
                    <div>
                      <span className="metric-title">
                        <ShieldCheck size={17} />
                        Successful checks
                      </span>
                      <strong>{percent(uptime)}</strong>
                      <p>
                        Across {totalChecks.toLocaleString()} recorded checks
                      </p>
                    </div>
                    <div>
                      <span className="metric-title">
                        <Activity size={17} />
                        Average response
                      </span>
                      <strong>
                        {avg == null ? "—" : Math.round(avg).toLocaleString()}
                        <span className="metric-unit">
                          {avg != null && "ms"}
                        </span>
                      </strong>
                      <p>Average of website response times</p>
                    </div>
                    <div>
                      <span className="metric-title">
                        <CircleAlert size={17} />
                        Open incidents
                      </span>
                      <strong className={open.length ? "text-bad" : ""}>
                        {open.length}
                      </strong>
                      <p>
                        {unacknowledged
                          ? `${unacknowledged} waiting for acknowledgement`
                          : "No unacknowledged issues"}
                      </p>
                    </div>
                  </section>
                </>
              )}
              {(tab === "overview" || tab === "websites") && (
                <section className="panel monitor-panel">
                  <div className="section-heading">
                    <div>
                      <h2>
                        Website monitors{" "}
                        <span className="count-label">
                          {state.monitors.length}
                        </span>
                      </h2>
                      <p>
                        {tab === "overview"
                          ? "Your availability watchlist, updated automatically."
                          : "Select a website to inspect its results and history."}
                      </p>
                    </div>
                    {canManage && (
                      <button
                        className="button secondary small"
                        onClick={checkAll}
                        disabled={
                          !active.length || refreshing || checking.length > 0
                        }
                      >
                        <RefreshCw
                          size={15}
                          className={
                            refreshing || checking.length ? "spin" : ""
                          }
                        />
                        {checking.length
                          ? `Checking ${checking.length}…`
                          : "Check all"}
                      </button>
                    )}
                  </div>
                  {state.monitors.length > 0 && (
                    <div className="list-toolbar">
                      <label className="search-field">
                        <Search size={17} />
                        <input
                          aria-label="Search websites"
                          placeholder="Search websites…"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                        />
                      </label>
                      <label className="filter-field">
                        <SlidersHorizontal size={16} />
                        <select
                          aria-label="Filter websites by status"
                          value={filter}
                          onChange={(event) => setFilter(event.target.value)}
                        >
                          <option value="all">All statuses</option>
                          <option value="up">Operational</option>
                          <option value="issues">With issues</option>
                          <option value="pending">Awaiting check</option>
                          <option value="paused">Paused</option>
                        </select>
                      </label>
                    </div>
                  )}
                  {!state.monitors.length ? (
                    <Empty
                      title={
                        canManage
                          ? "Your first website starts here"
                          : "Demo monitors are starting"
                      }
                      action={
                        canManage && (
                          <button className="button primary" onClick={add}>
                            <Plus size={17} />
                            Add your first website
                          </button>
                        )
                      }
                    >
                      Add a public website to track availability, catch errors
                      and see how quickly it responds.
                    </Empty>
                  ) : !filtered.length ? (
                    <Empty
                      icon={Search}
                      title="No matching websites"
                      action={
                        <button
                          className="button secondary"
                          onClick={() => {
                            setSearch("");
                            setFilter("all");
                          }}
                        >
                          Clear filters
                        </button>
                      }
                    >
                      Try a different name, URL or status filter.
                    </Empty>
                  ) : (
                    <div className="table-scroll">
                      <table className="monitor-table">
                        <thead>
                          <tr>
                            <th>Website</th>
                            <th>Status</th>
                            <th>Response</th>
                            <th>Success rate</th>
                            <th>Last checked</th>
                            <th>
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((monitor) => (
                            <tr
                              key={monitor.id}
                              className={
                                selected === monitor.id ? "selected-row" : ""
                              }
                            >
                              <td>
                                <div className="website-cell">
                                  <span className="site-icon">
                                    <Globe2 size={19} />
                                  </span>
                                  <div>
                                    <button
                                      className="website-name"
                                      onClick={() => {
                                        setSelected(monitor.id);
                                        setForm(null);
                                      }}
                                    >
                                      {monitor.name}
                                    </button>
                                    <span
                                      className="website-url"
                                      title={monitor.url}
                                    >
                                      {monitor.url}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                {checking.includes(monitor.id) ? (
                                  <span className="checking-label">
                                    <LoaderCircle size={14} className="spin" />
                                    Checking…
                                  </span>
                                ) : (
                                  <Status
                                    value={monitor.lastStatus}
                                    paused={!monitor.active}
                                  />
                                )}
                              </td>
                              <td className="numeric">
                                {ms(monitor.lastResponseMs)}
                              </td>
                              <td className="numeric">
                                {percent(monitor.uptime)}
                              </td>
                              <td
                                className="muted nowrap"
                                title={fullDate(monitor.lastCheckedAt)}
                              >
                                {ago(monitor.lastCheckedAt)}
                              </td>
                              <td>
                                <div className="row-actions">
                                  {canManage && (
                                    <button
                                      className="icon-button"
                                      onClick={() => check(monitor)}
                                      disabled={
                                        !monitor.active ||
                                        checking.includes(monitor.id)
                                      }
                                      aria-label={`Check ${monitor.name}`}
                                      title="Check now"
                                    >
                                      <RefreshCw
                                        size={16}
                                        className={
                                          checking.includes(monitor.id)
                                            ? "spin"
                                            : ""
                                        }
                                      />
                                    </button>
                                  )}
                                  <button
                                    className="icon-button"
                                    onClick={() => {
                                      setSelected(monitor.id);
                                      setForm(null);
                                    }}
                                    aria-label={`View ${monitor.name} details`}
                                  >
                                    <ChevronRight size={18} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {state.monitors.length > 0 && (
                    <div className="table-footer">
                      <span>
                        {filtered.length} of {state.monitors.length} websites
                      </span>
                      <span>
                        <Clock3 size={13} />
                        Automatic checks every 30 seconds or more
                      </span>
                    </div>
                  )}
                </section>
              )}
              {current &&
                (tab === "overview" || tab === "websites") &&
                !form && (
                  <div ref={detailRef} className="scroll-target">
                    <Detail
                      key={current.id}
                      monitor={current}
                      canManage={canManage}
                      reloadKey={reloadKey}
                      onClose={() => setSelected(null)}
                      onEdit={edit}
                      onDelete={setDeleting}
                      onToggle={toggle}
                      onCheck={check}
                      checking={checking.includes(current.id)}
                    />
                  </div>
                )}
              {tab === "overview" && (
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h2>Recent incidents</h2>
                      <p>
                        Issues are opened automatically and closed on recovery.
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => navigate("incidents")}
                    >
                      View all incidents
                      <ChevronRight size={15} />
                    </button>
                  </div>
                  {state.incidents.length ? (
                    <IncidentList
                      incidents={state.incidents.slice(0, 3)}
                      canManage={canManage}
                      onSelect={selectIncident}
                      onAcknowledge={acknowledge}
                    />
                  ) : (
                    <div className="all-clear">
                      <span>
                        <CheckCircle2 size={22} />
                      </span>
                      <div>
                        <strong>No incidents to report</strong>
                        <p>
                          {totalChecks
                            ? "We haven’t recorded any issues with your websites."
                            : "When a website has an issue, you’ll find the details here."}
                        </p>
                      </div>
                    </div>
                  )}
                </section>
              )}
              {tab === "incidents" && (
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h2>Incident activity</h2>
                      <p>
                        Acknowledging an incident marks it as seen. Recovery
                        closes it automatically.
                      </p>
                    </div>
                  </div>
                  <div className="segmented" aria-label="Filter incidents">
                    {[
                      ["open", "Open", open.length],
                      [
                        "resolved",
                        "Resolved",
                        state.incidents.length - open.length,
                      ],
                      ["all", "All", state.incidents.length],
                    ].map(([id, label, count]) => (
                      <button
                        className={incidentFilter === id ? "active" : ""}
                        key={id}
                        onClick={() => setIncidentFilter(id)}
                        aria-pressed={incidentFilter === id}
                      >
                        {label}
                        <span>{count}</span>
                      </button>
                    ))}
                  </div>
                  {visibleIncidents.length ? (
                    <IncidentList
                      incidents={visibleIncidents}
                      canManage={canManage}
                      onSelect={selectIncident}
                      onAcknowledge={acknowledge}
                    />
                  ) : (
                    <Empty
                      icon={Inbox}
                      title={
                        incidentFilter === "open"
                          ? "No open incidents"
                          : "No incidents here yet"
                      }
                    >
                      {incidentFilter === "open"
                        ? "This is where availability issues and slow responses will appear."
                        : "Incidents appear after a monitored website reports an issue."}
                    </Empty>
                  )}
                </section>
              )}
              {tab === "reports" && (
                <>
                  <section className="panel report-intro">
                    <span className="report-symbol">
                      <FileDown size={30} />
                    </span>
                    <div>
                      <h2>A record you can work with.</h2>
                      <p>
                        Download a CSV summary of your websites or export
                        individual check histories. Reports use recorded data
                        and UTC timestamps.
                      </p>
                      <a
                        className={`button primary ${!state.monitors.length ? "disabled-link" : ""}`}
                        href="/api/reports.csv"
                        download
                        aria-disabled={!state.monitors.length}
                        onClick={(event) => {
                          if (!state.monitors.length) event.preventDefault();
                        }}
                      >
                        <Download size={17} />
                        Download website summary
                      </a>
                    </div>
                  </section>
                  <section className="panel">
                    <div className="section-heading">
                      <div>
                        <h2>Website check histories</h2>
                        <p>
                          Up to 1,000 recent checks per website are retained.
                        </p>
                      </div>
                    </div>
                    {!state.monitors.length ? (
                      <Empty
                        icon={FileDown}
                        title="Your reports will grow with your websites"
                        action={
                          <button className="button secondary" onClick={add}>
                            Add a website
                          </button>
                        }
                      >
                        Start monitoring a website to create your first report.
                      </Empty>
                    ) : (
                      <div className="report-list">
                        {state.monitors.map((m) => (
                          <div key={m.id}>
                            <span className="site-icon">
                              <Globe2 size={19} />
                            </span>
                            <div>
                              <strong>{m.name}</strong>
                              <p>
                                {m.checkCount} recorded checks ·{" "}
                                {percent(m.uptime)} successful
                              </p>
                            </div>
                            <a
                              className="button secondary small"
                              href={`/api/monitors/${m.id}/report.csv`}
                              download
                            >
                              <Download size={15} />
                              Export CSV
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}
              <footer className="page-footer">
                <span>
                  <Server size={14} />
                  {state.database === "postgresql"
                    ? "PostgreSQL"
                    : "Local database"}{" "}
                  · Results saved automatically
                </span>
                <span>
                  Observed from this server · HTTP responses, not full browser
                  rendering.
                </span>
              </footer>
            </>
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Activity size={17} />
          <span>{toast}</span>
          <button
            className="icon-button"
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
      <dialog
        ref={deleteDialog}
        className="delete-dialog"
        onCancel={() => setDeleting(null)}
        onClose={() => setDeleting(null)}
      >
        <div>
          <span className="delete-symbol">
            <Trash2 size={24} />
          </span>
          <h2>Delete this website?</h2>
          <p>
            <strong>{deleting?.name}</strong> and all its check history and
            incidents will be permanently removed.
          </p>
          <div className="dialog-actions">
            <button
              ref={deleteCancel}
              className="button secondary"
              onClick={() => setDeleting(null)}
            >
              Keep website
            </button>
            <button className="button danger" onClick={remove}>
              Delete website
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
