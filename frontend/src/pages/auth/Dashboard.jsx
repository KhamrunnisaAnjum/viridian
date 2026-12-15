import Overview from "../staff/Overview";
import { LayoutGrid, CircleHelp } from "lucide-react";
import "../../styles/spatial.css";
import { lazy, Suspense, useLayoutEffect, useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bell,
  ChartColumn,
  Building2,
  ClipboardList,
  Users,
  Settings,
  BookOpen,
  Flag,
  FileText,
  Menu,
  LogOut,
  HardHat,
  MessageCircle,
  UserRound,
  History as HistoryIcon,
} from "lucide-react";
import { roles, useAuth } from "../../context/AuthContext";
import {
  Action,
  State,
  useResource,
  History,
} from "../../components/desk/Controls";
import Queue from "../staff/Queue";
import Directory from "../staff/Directory";
import { Intelligence } from "../staff/Intelligence";
import "../../styles/desk.css";
const Reports = lazy(() => import("../staff/Reports"));
const options = {
  overview: ["Overview", LayoutGrid],
  queue: ["All grievances", ClipboardList],
  assigned: ["My queue", ClipboardList],
  tasks: ["My tasks", HardHat],
  history: ["Completed tasks", HistoryIcon],
  departments: ["Departments", Building2],
  users: ["Users", Users],
  officers: ["Officers", UserRound],
  workers: ["Field workers", HardHat],
  escalations: ["Escalations", Flag],
  audit: ["Audit history", BookOpen],
  analytics: ["Analytics", ChartColumn],
  reports: ["Reports", FileText],
  notifications: ["Notifications", Bell],
  settings: ["Profile & settings", Settings],
  assistant: ["Civic assistant", MessageCircle],
};
const sections = {
  admin: [
    "overview",
    "queue",
    "escalations",
    "departments",
    "users",
    "officers",
    "workers",
    "audit",
    "analytics",
    "reports",
  ],
  officer: ["assigned"],
  "field-worker": ["tasks", "history"],
  citizen: ["reports"],
};
function SettingsPage({ session }) {
  const key = "viridian.preferences." + session.id;
  const [msg, set] = useState("");
  const [prefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  return (
    <div className="ds-split">
      <section>
        <h2>{session.name}</h2>
        <p>
          {session.email} · {roles[session.role].label}
        </p>
        <Action
          op="profile"
          title="Edit profile"
          fields={[
            ["name", "Full name"],
            ["email", "Email address", "email"],
          ]}
          initial={session}
          done={() => window.location.reload()}
        />
        <Action
          op="password"
          title="Change password"
          fields={[
            ["current", "Current password", "password"],
            ["password", "New password", "password"],
            ["confirm", "Confirm password", "password"],
          ]}
        />
      </section>
      <aside>
        <form
          className="ds-form"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              localStorage.setItem(
                key,
                JSON.stringify(Object.fromEntries(new FormData(e.target))),
              );
              set("Preferences saved on this device.");
            } catch {
              set("Browser storage unavailable.");
            }
          }}
        >
          <fieldset>
            <legend>Notification preferences</legend>
            <small>
              Choose which notices appear in this browser. Email delivery is
              unavailable.
            </small>
            {["updates", "deadlines", "assignments"].map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  name={k}
                  defaultChecked={!!prefs[k] || !prefs.saved}
                />{" "}
                {k}
              </label>
            ))}
            <input type="hidden" name="saved" value="yes" />
            <button>Save preferences</button>
            <p role="status">{msg}</p>
          </fieldset>
        </form>
        <Link to="/help">Help & support</Link>
      </aside>
    </div>
  );
}
function Inbox({ role, source, items, audit }) {
  const [q, set] = useState(""),
    [filter, choose] = useState("");
  const matches = items.filter(
    (x) =>
      [x.title, x.message, x.action, x.actor, x.reference, x.note]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (!filter || (audit ? x.action === filter : !x.read)),
  );
  return (
    <section>
      <div className="ds-row">
        <input
          type="search"
          aria-label="Search history"
          placeholder="Search"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <select
          aria-label="Filter activity"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All</option>
          {audit ? (
            Array.from(new Set(items.map((x) => x.action))).map((x) => (
              <option key={x}>{x}</option>
            ))
          ) : (
            <option>Unread</option>
          )}
        </select>
      </div>
      <State
        source={source}
        label={audit ? "Audit history" : "Notifications"}
        empty={!matches.length && "No matching activity."}
      />
      {audit
        ? matches.length > 0 && <History events={matches} />
        : matches.map((n) => (
            <article key={n.id}>
              <strong>
                {!n.read && "Unread · "}
                {n.title}
              </strong>
              <p>{n.message}</p>
              {n.grievance && <Link to={role === "citizen" ? "/citizen/complaints/" + n.grievance
                : "?view=" + (role === "admin" ? "queue" : "assigned") + "&case=" + n.grievance}>View complaint →</Link>}
              {!n.read && (
                <Action
                  op="read"
                  title="Mark as read"
                  record={n}
                  confirm={false}
                  done={source.reload}
                />
              )}
            </article>
          ))}
    </section>
  );
}
export default function Dashboard() {
  const { session, logout } = useAuth(),
    { role } = session;
  const [params] = useSearchParams(),
    [open, toggle] = useState(false);
  const links = [...sections[role], "notifications", "assistant", "settings"];
  const view = links.includes(params.get("view"))
    ? params.get("view")
    : role === "citizen"
      ? "settings"
      : links[0];
  const admin = role === "admin";
  const [light, dim] = useState(72);
  const title = options[view][0],
    main = useRef();
  const notifications = useResource("notifications"),
    audit = useResource(view === "audit" ? "audit" : null);
  let prefs;
  try {
    prefs = JSON.parse(
      localStorage.getItem("viridian.preferences." + session.id),
    );
  } catch {
    /* optional */
  }
  const items = (notifications.data || []).filter(
    (x) => !prefs?.saved || !x.kind || prefs[x.kind],
  );
  const count = items.filter((x) => !x.read).length;
  useLayoutEffect(() => {
    document.title = title + " | Viridian";
    main.current.focus();
    window.scrollTo(0, 0);
  }, [title]);
  return (
    <div
      className={"desk desk-" + role}
      data-scene={admin ? view : undefined}
      style={admin ? { "--sun": 0.28 + light / 100 } : undefined}
      onPointerMove={
        admin
          ? (e) => {
              if (e.pointerType === "mouse") {
                e.currentTarget.style.setProperty(
                  "--dx",
                  (e.clientX / window.innerWidth - 0.5) * 18 + "px",
                );
                e.currentTarget.style.setProperty(
                  "--dy",
                  (e.clientY / window.innerHeight - 0.5) * 14 + "px",
                );
              }
            }
          : undefined
      }
    >
      {admin && <div className="sky-back" />}
      <header>
        <Link to="/" className="ds-logo">
          <img src="/mark.svg" alt="" width="25" height="25" />
          Viridian
        </Link>
        <span>{roles[role].label}</span>
        {admin && (
          <div className="sky-tabs">
            {["overview", "queue", "analytics", "reports"].map((k) => (
              <Link
                key={k}
                to={"?view=" + k}
                aria-current={view === k ? "page" : undefined}
                onClick={() => toggle(false)}
              >
                {options[k][0]}
              </Link>
            ))}
          </div>
        )}
        <button
          className="ds-menu"
          aria-expanded={open}
          aria-controls="ds-nav"
          onClick={() => toggle(!open)}
        >
          <Menu size={17} /> Menu
        </button>
        <button onClick={logout}>
          <LogOut size={16} /> Sign out
        </button>
      </header>
      <div className="ds-layout">
        <nav
          id="ds-nav"
          aria-label="Workspace"
          data-open={open}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              toggle(false);
              document.querySelector(".ds-menu")?.focus();
            }
          }}
        >
          {role === "citizen" && (
            <Link to="/citizen/dashboard">← My complaints</Link>
          )}
          {links.map((k) => {
            const [name, Icon] = options[k];
            return (
              <Link
                key={k}
                title={name}
                aria-label={name}
                data-tool={k}
                aria-current={view === k ? "page" : undefined}
                to={"?view=" + k}
                onClick={() => toggle(false)}
              >
                <Icon size={17} />
                {name}
                {k === "notifications" && count > 0 && <b>{count}</b>}
              </Link>
            );
          })}
          <Link to="/help" title="Help & support" aria-label="Help & support">
            <CircleHelp size={17} /> Help & support
          </Link>
        </nav>
        <main key={view} tabIndex={-1} ref={main}>
          <h1>{view === "overview" ? "Service overview" : title}</h1>
          {view === "overview" ? (
            <Overview light={light} dim={dim} />
          ) : ["departments", "users", "officers", "workers"].includes(view) ? (
            <Directory kind={view} />
          ) : view === "settings" ? (
            <SettingsPage session={session} />
          ) : view === "notifications" ? (
            <Inbox role={role} source={notifications} items={items} />
          ) : view === "audit" ? (
            <Inbox source={audit} items={audit.data || []} audit />
          ) : view === "assistant" ? (
            <Intelligence mode="assistant" />
          ) : ["analytics", "reports"].includes(view) ? (
            <Suspense fallback={<p>Loading reports…</p>}>
              <Reports view={view} session={session} />
            </Suspense>
          ) : (
            <Queue role={role} view={view} initial={params.get("case")} />
          )}
        </main>
      </div>
    </div>
  );
}
