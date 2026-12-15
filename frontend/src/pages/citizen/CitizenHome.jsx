import Drafts from "./Drafts";
import { useResource } from "../../components/desk/Controls";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  FilePenLine,
  LogOut,
  MapPinned,
  Paperclip,
  Plus,
  Search,
  UserRound,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { date, operation, verification } from "../../services/grievances";
import { useLoad } from "./Fields";
import "../../styles/citizen-home.css";

const complaints = "/citizen/complaints";
const map = "/#explore";
const closed = ["Resolved", "Closed", "Rejected"];
const resolved = ["Resolved", "Closed"];

function Account({ demo, name }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState("");
  const trigger = useRef(null);
  async function leave() {
    setState("busy");
    try {
      await logout();
      navigate("/signin", { replace: true });
    } catch {
      setState("error");
    }
  }
  return (
    <>
      <button
        className="ch-account"
        ref={trigger}
        popoverTarget="account-panel"
        aria-label="Account and navigation"
      >
        <UserRound aria-hidden="true" />
        <span className="ch-account-name">{name || "My account"}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div
        id="account-panel"
        popover="auto"
        onKeyDown={(e) => {
          if (e.key === "Escape") trigger.current.focus();
        }}
      >
        <p className="ch-panel-caption">
          {demo ? "Local demo session" : "Signed in"}
        </p>
        <Link to="/account?view=settings">Profile & settings</Link>
        <Link to="/account?view=notifications">Notifications</Link>
        <Link to={complaints}>My complaints</Link>
        <Link to="/track">Track a reference</Link>
        <Link to="/report">Report an issue</Link>
        <Link to={map}>Explore issues</Link>
        <Link to="/help">Help & support</Link>
        <button disabled={state === "busy"} onClick={leave}>
          <LogOut aria-hidden="true" />
          Sign out
        </button>
        {state === "error" && <p role="alert">Sign out failed. Try again.</p>}
      </div>
    </>
  );
}

function Badge({ status }) {
  return (
    <span className="ch-badge" data-status={status}>
      {status}
    </span>
  );
}

function ReportRow({ item }) {
  const id = encodeURIComponent(item.id);
  const draft = item.draft;
  const resume = draft && item.permissions?.includes("resume");
  const files = item.files?.length || 0;
  return (
    <Link
      className="ch-row"
      title={item.reference}
      to={resume ? "/report?draft=" + id : complaints + "/" + id}
      aria-label={
        (draft ? "Open draft " : "Open complaint ") +
        (item.title || item.reference || "")
      }
    >
      <span className="ch-row-icon" aria-hidden="true">
        {draft ? (
          <FilePenLine />
        ) : resolved.includes(item.status) ? (
          <CircleCheck />
        ) : (
          <Clock3 />
        )}
      </span>
      <span className="ch-row-main">
        <span className="ch-row-title">
          <strong>{item.title || "Untitled draft"}</strong>
          <Badge status={draft ? "Draft" : item.status} />
        </span>
        <span className="ch-row-meta">
          {item.reference?.length > 18
            ? "…" + item.reference.slice(-8)
            : item.reference || "Draft"}{" "}
          · {item.category || "No category"}
          {item.updated || item.created
            ? " · " + date(item.updated || item.created)
            : ""}
        </span>
      </span>
      {files > 0 && (
        <span
          className="ch-files"
          title={files + (files === 1 ? " attachment" : " attachments")}
        >
          <Paperclip aria-hidden="true" />
          {files}
        </span>
      )}
      <ChevronRight className="ch-chevron" aria-hidden="true" />
    </Link>
  );
}

function MyComplaints({ session }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("active");
  const load = useCallback(
    (signal) => operation(session, "list", {}, { signal }),
    [session],
  );
  const { data = [], loading, error, reload } = useLoad(load);
  const active = data.filter(
    (item) => !item.draft && !closed.includes(item.status),
  );
  const done = data.filter((item) => resolved.includes(item.status));
  const review = data.filter(
    (item) =>
      item.status === verification && item.permissions?.includes("confirm"),
  );
  const drafts = data.filter((item) => item.draft);
  const filters = [
    ["active", "Active", active.length],
    ["all", "All", data.length],
    ["resolved", "Resolved", done.length],
    ...(drafts.length ? [["drafts", "Drafts", drafts.length]] : []),
  ];
  const match = (item) => {
    const text = [item.title, item.reference, item.category]
      .join(" ")
      .toLowerCase();
    if (!text.includes(query.trim().toLowerCase())) return false;
    if (view === "active") return !item.draft && !closed.includes(item.status);
    if (view === "resolved") return resolved.includes(item.status);
    if (view === "drafts") return Boolean(item.draft);
    return true;
  };
  const rows = data
    .filter(match)
    .sort(
      (a, b) =>
        Number(review.includes(b)) - Number(review.includes(a)) ||
        Date.parse(b.updated || b.created) - Date.parse(a.updated || a.created),
    );
  const shown = rows.slice(0, 6);
  return (
    <section className="ch-panel" aria-labelledby="mine-title">
      <div className="ch-panel-head">
        <div>
          <h2 id="mine-title">My complaints</h2>
          <p className="ch-summary" role="status" aria-atomic="true">
            {loading
              ? "Loading your complaints"
              : error
                ? "Status unavailable"
                : active.length + " active · " + done.length + " resolved"}
          </p>
        </div>
        <Link className="ch-text-link" to={complaints}>
          Full list <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <div className="ch-toolbar">
        <label className="ch-search">
          <Search aria-hidden="true" />
          <span className="ch-visually-hidden">Search my complaints</span>
          <input
            type="search"
            placeholder="Search title or reference"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div
          className="ch-segmented"
          role="group"
          aria-label="Filter my complaints"
        >
          {filters.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              {label}
              <span aria-hidden="true">{count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="ch-list" aria-live="polite" aria-busy={loading}>
        {loading ? (
          <>
            <span className="ch-visually-hidden">Loading complaints…</span>
            {[0, 1, 2].map((i) => (
              <div className="ch-skeleton" key={i} aria-hidden="true">
                <span />
                <span />
              </div>
            ))}
          </>
        ) : error ? (
          <div className="ch-state" role="alert">
            <strong>Couldn’t load your complaints</strong>
            <p>{error}</p>
            <button type="button" className="ch-state-action" onClick={reload}>
              Try again
            </button>
          </div>
        ) : shown.length ? (
          <>
            {shown.map((item) => (
              <ReportRow item={item} key={item.id} />
            ))}
            {rows.length > shown.length && (
              <Link className="ch-more" to={complaints}>
                {rows.length - shown.length} more in My complaints{" "}
                <ChevronRight aria-hidden="true" />
              </Link>
            )}
          </>
        ) : data.length ? (
          <div className="ch-state">
            <ClipboardEmpty />
            <div>
              <strong>No complaints match this view</strong>
              <p>Try another filter or clear your search.</p>
            </div>
            <button
              type="button"
              className="ch-state-action"
              onClick={() => {
                setQuery("");
                setView("all");
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="ch-state">
            <ClipboardEmpty />
            <div>
              <strong>No complaints yet</strong>
              <p>Your reports and their latest status will appear here.</p>
            </div>
            <Link className="ch-state-action" to="/report">
              Report an issue
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function ClipboardEmpty() {
  return (
    <svg
      className="ch-state-art"
      width="76"
      height="70"
      viewBox="0 0 76 70"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="38" cy="65" rx="28" ry="3" fill="#e7efe2" />
      <path
        d="M16 15h44v46H16z"
        fill="#fff"
        stroke="#427352"
        strokeWidth="1.6"
      />
      <path
        d="M16 15l6-7h32l6 7"
        stroke="#427352"
        strokeWidth="1.6"
        fill="#dceaca"
      />
      <rect
        x="27"
        y="6"
        width="22"
        height="9"
        rx="3"
        fill="#dceaca"
        stroke="#427352"
        strokeWidth="1.6"
      />
      <path
        d="M26 30h24M26 39h24M26 48h15"
        stroke="#8aa98f"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CitizenHome() {
  const { session } = useAuth();
  const main = useRef(null);
  const alerts = useResource("notifications");
  let prefs;
  try {
    prefs = JSON.parse(
      localStorage.getItem("viridian.preferences." + session.id),
    );
  } catch {
    /* optional */
  }
  const unread = alerts.data?.filter(
    (x) => !x.read && (!prefs?.saved || !x.kind || prefs[x.kind]),
  ).length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  useLayoutEffect(() => {
    document.title = "My complaints | Viridian";
    window.scrollTo(0, 0);
    main.current.focus({ preventScroll: true });
  }, []);
  return (
    <div className="ch">
      <header className="ch-header">
        <div className="ch-header-inner">
          <Link className="ch-logo" to="/">
            <img src="/mark.svg" alt="" width="27" height="27" />
            Viridian
          </Link>
          <nav className="ch-nav" aria-label="Citizen">
            <Link to="/citizen/dashboard" aria-current="page">
              My complaints
            </Link>
            <Link to="/track">Track a reference</Link>
            <Link to={map}>Explore issues</Link>
            <Link to="/help">Help</Link>
          </nav>
          <Account demo={session.demo} name={session.name} />
        </div>
      </header>
      <main className="ch-main" tabIndex={-1} ref={main}>
        <div className="ch-intro">
          <div>
            <p className="ch-kicker">
              Good {greeting}
              {session.name ? ", " + session.name.split(" ")[0] : ""}
            </p>
            <h1>My complaints</h1>
            <p className="ch-sub">
              See what you reported, what changed, and what needs your
              attention.
            </p>
          </div>
          <div className="ch-intro-actions">
            <Link className="action action-primary" to="/report">
              <Plus aria-hidden="true" />
              Report an issue
            </Link>
            <Link className="action action-secondary" to="/track">
              <Search aria-hidden="true" />
              Track a reference
            </Link>
          </div>
        </div>
        <nav aria-label="My tools" className="ch-tools">
          <Link to="/account?view=notifications">
            Notifications {unread > 0 ? "(" + unread + ")" : ""}
          </Link>
          <Link to="/account?view=reports">My reports</Link>
          <Link to="/account?view=assistant">Civic assistant</Link>
          <Link to="/account?view=settings">Profile & settings</Link>
        </nav>
        <MyComplaints session={session} />
        <Drafts session={session} />
        <p className="ch-footnote">
          <MapPinned aria-hidden="true" />
          <Link to={map}>Explore community issues on the public map</Link>
        </p>
      </main>
    </div>
  );
}
