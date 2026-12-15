import { Pages, Deadline } from "../../components/desk/Controls";
import "../../styles/desk.css";
import { liveRef } from "../../services/contracts";
import { LocationMap, coords } from "./Location";
import { useLocation } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { categories } from "../../data/demo";
import { useAuth } from "../../context/AuthContext";
import {
  isDemo,
  message,
  operation,
  statuses,
  track,
  date,
} from "../../services/grievances";
import { ErrorText, useLoad } from "./Fields";
import { FileList } from "./Evidence";
import { address } from "./Location";

function Timeline({ record }) {
  const events = record.history?.length
    ? record.history
    : record.created
      ? [{ status: "Submitted", at: record.created }]
      : [];
  return (
    <section className="cw-history">
      <div className="cw-row">
        <strong>{record.reference}</strong>
        <span className="cw-state">{record.status}</span>
      </div>
      {record.sample && (
        <p>
          Sample report · {record.title} · {record.area}
        </p>
      )}
      {record.demo && <p>Local demo · No live service updates</p>}
      <dl className="cw-facts">
        {Object.entries({
          Category: record.category,
          Submitted: date(record.created),
          "Last updated":
            record.updated && record.updated !== record.created
              ? date(record.updated)
              : "",
          Department: record.department,
          Priority: record.priority,
        }).map(
          ([k, v]) =>
            v && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
      {record.expected && (
        <Deadline item={{ ...record, dueAt: record.expected }} />
      )}
      <h2>Complaint timeline</h2>
      {!record.history?.length && (
        <p>
          Full status history is unavailable. The current status is shown above.
        </p>
      )}
      <ol>
        {events.map((event, index) => (
          <li key={index}>
            <strong>{event.status}</strong>
            {event.at && <small>{date(event.at)}</small>}
            {event.note && <p>{event.note}</p>}
          </li>
        ))}
      </ol>
      {record.resolution && <p>Resolution notes · {record.resolution}</p>}
      {record.comparison && (
        <div className="cw-grid">
          {["before", "after"].map(
            (phase) =>
              record.comparison[phase] && (
                <figure key={phase}>
                  <img src={record.comparison[phase]} alt={phase + " repair"} />
                  <figcaption>{phase}</figcaption>
                </figure>
              ),
          )}
        </div>
      )}
    </section>
  );
}

export function Track() {
  const [params] = useSearchParams();
  const initial = params.get("ref") || "";
  const { session, restoring } = useAuth();
  const [value, set] = useState(initial),
    [result, show] = useState({});
  const version = useRef(0);
  const lookup = useCallback(
    async (raw) => {
      const ref = raw
          .trim()
          .replace(/[‐-―−]/g, "-")
          .toUpperCase(),
        key = ++version.current;
      if (
        !/^VIR-\d{4}$/.test(ref) &&
        !/^VIR-DEMO-\d{4}-[A-Z0-9]+$/.test(ref) &&
        !liveRef.test(ref)
      ) {
        show({
          error:
            "Copy the full complaint reference from your receipt, including the hyphens.",
          invalid: true,
        });
        return;
      }
      if (liveRef.test(ref) && !session) {
        show({
          signIn: "/signin?next=" + encodeURIComponent("/track?ref=" + ref),
        });
        return;
      }
      show({ loading: true });
      try {
        const record = await track(ref, session);
        if (key === version.current)
          show(
            record
              ? { record }
              : {
                  error:
                    "No matching complaint was found. Check the reference and use the account that submitted it.",
                },
          );
      } catch (err) {
        if (key === version.current)
          show({
            error: err.message || "Tracking is unavailable. Try again later.",
          });
      }
    },
    [session],
  );
  useEffect(() => {
    if (initial && !restoring) lookup(initial);
    return () => {
      version.current++;
    };
  }, [initial, lookup, restoring]);
  return (
    <>
      <h1>
        Track a <em>complaint</em>
      </h1>
      <p className="cw-lead">
        Enter the reference you received when you submitted your report.
      </p>
      <form
        className="cw-track"
        onSubmit={(e) => {
          e.preventDefault();
          lookup(value);
        }}
      >
        <label htmlFor="refId">Complaint reference</label>
        <div className="cw-row">
          <input
            id="refId"
            name="refId"
            maxLength={80}
            placeholder="Paste your complaint reference"
            aria-describedby="outcome"
            aria-invalid={!!result.invalid}
            value={value}
            onChange={(e) => {
              version.current++;
              set(e.target.value);
              show({});
            }}
          />
          <button
            type="submit"
            className="action action-primary"
            disabled={result.loading}
          >
            <Search size={18} />
            Track complaint
          </button>
        </div>
      </form>
      <div role="status" id="outcome">
        {result.loading ? (
          <p>Checking reference…</p>
        ) : result.record ? (
          <>
            {result.record.own && <h2>{result.record.title}</h2>}
            <Timeline record={result.record} />
            {result.record.own && (
              <Link
                className="cw-link"
                to={"/citizen/complaints/" + result.record.id}
              >
                View full complaint and attachments <ArrowRight size={18} />
              </Link>
            )}
          </>
        ) : result.signIn ? (
          <p>
            <Link className="cw-link" to={result.signIn}>
              Sign in to view this complaint
            </Link>{" "}
            using the citizen account that submitted it.
          </p>
        ) : result.error ? (
          <ErrorText text={result.error} />
        ) : (
          <p>For a demo preview, try sample reference VIR-1001.</p>
        )}
      </div>
      <div className="cw-bottom">
        {session?.role === "citizen" && (
          <Link to="/citizen/complaints">My complaints</Link>
        )}
        <Link to="/#explore">Explore sample issues</Link>
      </div>
    </>
  );
}

export function Complaints() {
  const { session } = useAuth();
  const uncertain = useLocation().state?.uncertain;
  const [page, go] = useState(1);
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [status, select] = useState(""),
    [sort, order] = useState("new");
  const paged = !session.demo;
  const load = useCallback(
    (signal) =>
      operation(session, paged ? "page" : "list", { page, query, category, status, sort }, { signal }),
    [session, paged, page, query, category, status, sort],
  );
  const { loading, error, data: response, reload } = useLoad(load);
  const data = paged
    ? response?.results || []
    : Array.isArray(response)
      ? response
      : [];
  const categoriesLoad = useCallback(
    (signal) => operation(session, "categories", {}, { signal }),
    [session],
  );
  const options = useLoad(categoriesLoad);
  const rows = data
    .filter(
      (r) =>
        (!category || r.category === category) &&
        (!status || r.status === status) &&
        [r.title, r.reference]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (sort === "new" ? 1 : -1) *
        (new Date(b.created || b.updated) - new Date(a.created || a.updated)),
    );
  return (
    <>
      <h1>
        My <em>complaints</em>
      </h1>
      {isDemo(session) && (
        <p className="cw-lead">
          Local demo · Drafts and reports belong to this tab’s demo citizen.
          Clear site data to erase local records.
        </p>
      )}
      {uncertain && (
        <p role="alert">
          Submission could not be confirmed. Check your history before
          submitting again.
        </p>
      )}
      <div className="cw-tools" onChangeCapture={() => go(1)}>
        <input
          type="search"
          aria-label="Search by reference or title"
          placeholder="Reference or title"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All statuses</option>
          {(session.demo
            ? ["Draft", ...statuses]
            : [
                "Submitted",
                "Acknowledged",
                "In Progress",
                "Resolved",
                "Rejected",
              ]
          ).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All categories</option>
          {(session.demo
            ? categories
            : (options.data || []).map((c) => c.name)
          ).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Sort by date"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
        </select>
      </div>
      {loading ? (
        <p role="status">Loading complaints…</p>
      ) : error ? (
        <>
          <ErrorText text={error} />
          <button onClick={reload}>Retry</button>
        </>
      ) : rows.length ? (
        <ul className="cw-list">
          {(paged ? rows : rows.slice((page - 1) * 10, page * 10)).map(
            (item) => (
              <li key={item.id}>
                <Link to={"/citizen/complaints/" + encodeURIComponent(item.id)}>
                  <span>
                    <small>
                      {item.reference || "Saved draft"} ·{" "}
                      {date(item.created || item.updated)}
                    </small>
                    <strong>{item.title || "Untitled draft"}</strong>
                    {item.category}
                  </span>
                  <span className="cw-state">{item.status}</span>
                  <ArrowRight size={18} />
                </Link>
                {item.draft && item.permissions?.includes("resume") && (
                  <Link
                    className="cw-link"
                    to={"/report?draft=" + encodeURIComponent(item.id)}
                  >
                    Resume draft
                  </Link>
                )}
              </li>
            ),
          )}
        </ul>
      ) : (
        <p role="status">
          {data.length
            ? "No matching complaints. Try another filter."
            : "You haven’t saved a draft or submitted a complaint yet."}
        </p>
      )}
      <div className="cw-bottom">
        <Pages
          total={paged ? response?.count || 0 : rows.length}
          page={page}
          change={go}
        />
        <Link className="action action-primary" to="/report">
          Report an issue
        </Link>
        <Link to="/track">Track complaint</Link>
        <Link to="/citizen/dashboard">Dashboard</Link>
      </div>
    </>
  );
}
export function Complaint() {
  const { session } = useAuth();
  const { id } = useParams(),
    navigate = useNavigate();
  const load = useCallback(
    () => operation(session, "get", { id }),
    [session, id],
  );
  const { data, loading, error } = useLoad(load);
  const [changed, set] = useState(null),
    [action, start] = useState(""),
    [notice, note] = useState(""),
    [busy, lock] = useState(false);
  const conflict = useLocation().state?.conflict;
  const item = changed || data;
  if (loading) return <p role="status">Loading complaint…</p>;
  if (error || !item)
    return (
      <>
        <h1>Complaint unavailable</h1>
        <ErrorText text={error || "Check the link and try again."} />
        <Link to="/citizen/complaints">Back to my complaints</Link>
      </>
    );
  const can = (permission) => item.permissions?.includes(permission);
  async function submit(e) {
    e.preventDefault();
    if (busy || !can(action)) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (action === "reopen" && !fields.reason.trim()) {
      note("Enter a reason.");
      return;
    }
    lock(true);
    note("");
    try {
      const updated = await operation(session, action, {
        id,
        version: item.version,
        ...fields,
        ...(fields.rating ? { rating: Number(fields.rating) } : {}),
      });
      if (action === "delete") {
        navigate("/citizen/complaints", { replace: true });
        return;
      }
      set(updated);
      start("");
      note("Changes saved.");
    } catch (e) {
      if (e.status === 409) {
        start("");
        try {
          set(await load());
        } catch {
          window.location.reload();
        }
      }
      note(message(e));
    } finally {
      lock(false);
    }
  }
  const labels = {
    delete: item.draft ? "Delete draft" : "Delete complaint",
    confirm: "Confirm resolution",
    reopen: "Reopen complaint",
    feedback: "Submit feedback",
    simulate: "Demo only · Simulate a resolution",
  };
  return (
    <>
      <Link className="cw-link" to="/citizen/complaints">
        ← My complaints
      </Link>
      <h1 className="cw-title">{item.title || "Untitled draft"}</h1>
      <p>
        {item.draft
          ? item.demo
            ? "Local demo draft"
            : "Draft"
          : item.category}
      </p>
      {conflict && <p role="alert">{conflict}</p>}
      {item.location && coords(item.location) && (
        <LocationMap location={item.location} />
      )}
      <p className="multiline">{item.description}</p>
      {item.location && (
        <p>
          {address(item.location)}
            {coords(item.location) && <><br /><a className="cw-link" target="_blank" rel="noreferrer"
              href={"https://www.openstreetmap.org/?mlat="+item.location.lat+"&mlon="+item.location.lng+"#map=13/"+item.location.lat+"/"+item.location.lng}>
              View saved pin · {item.location.lat}, {item.location.lng} ↗
            </a></>}
        </p>
      )}
      {!!item.files?.length && <FileList files={item.files} />}
      {!item.draft && <Timeline record={item} />}
      {item.feedback && (
        <p>
          Your rating · {item.feedback.rating}/5 {item.feedback.comment}
        </p>
      )}
      <div className="cw-controls">
        {!item.draft && item.reference && (
          <Link
            className="cw-light"
            to="/report/success"
            state={{
              receipt: {
                owner: session.id,
                id: item.id,
                reference: item.reference,
                category: item.category,
                title: item.title,
                status: item.status,
                created: item.created,
              },
            }}
          >
            View receipt
          </Link>
        )}
        {can("resume") && (
          <Link
            className="action action-primary"
            to={"/report?draft=" + encodeURIComponent(id)}
          >
            Resume draft
          </Link>
        )}
        {can("edit") && (
          <Link
            className="action action-secondary"
            to={"/report?edit=" + encodeURIComponent(id)}
          >
            Edit complaint
          </Link>
        )}
        {Object.entries(labels).map(
          ([key, label]) =>
            can(key) &&
            (key !== "simulate" || isDemo(session)) && (
              <button
                key={key}
                className="cw-light"
                disabled={busy}
                onClick={() => {
                  start(key);
                  note("");
                }}
              >
                {label}
              </button>
            ),
        )}
      </div>
      {action && (
        <form className="cw-fields" key={action} onSubmit={submit}>
          <h2>{labels[action]}?</h2>
          {action === "delete" && (
            <p>
              This will remove the saved record and its attachments. This action
              cannot be undone.
            </p>
          )}
          {action === "reopen" && (
            <label>
              Reason for reopening
              <textarea name="reason" required maxLength={1000} />
            </label>
          )}
          {action === "feedback" && (
            <>
              <label>
                Rating
                <select required name="rating">
                  <option value="">Choose a rating</option>
                  {[5, 4, 3, 2, 1].map((i) => (
                    <option key={i} value={i}>
                      {i} / 5
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Feedback
                <textarea name="comment" maxLength={1000} />
              </label>
            </>
          )}
          <div className="cw-row">
            <button
              className="cw-light"
              type="button"
              disabled={busy}
              onClick={() => start("")}
            >
              Cancel
            </button>
            <button className="action action-primary" disabled={busy}>
              {action === "delete" ? "Confirm deletion" : "Confirm"}
            </button>
          </div>
        </form>
      )}
      <p role="status">{notice}</p>
    </>
  );
}
