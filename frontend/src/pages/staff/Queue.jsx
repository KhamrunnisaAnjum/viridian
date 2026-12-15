import Proof from "./Proof";
import { useState, useEffect, useRef } from "react";
import {
  Action,
  State,
  useResource,
  Pages,
  History,
  Deadline,
} from "../../components/desk/Controls";
import { coords, LocationMap } from "../citizen/Location";
import { date } from "../../services/grievances";
import { Intelligence } from "./Intelligence";
import Task from "./Task";
import { ChevronRight, MapPin, Search } from "lucide-react";

export function Place({ item }) {
  const loc = item.location || {},
    point = coords({ lat: String(loc.lat ?? ""), lng: String(loc.lng ?? "") });
  return (
    <section>
      <h3>Location</h3>
      <p>{loc.street || item.area || "Address unavailable"}</p>
      {point ? (
        <>
          <p>{point.join(", ")}</p>
          <LocationMap
            location={{ lat: String(point[0]), lng: String(point[1]) }}
          />
          <a
            href={
              "https://www.openstreetmap.org/directions?to=" +
              encodeURIComponent(point.join(","))
            }
            target="_blank"
            rel="noreferrer"
          >
            Open directions ↗
          </a>
        </>
      ) : (
        <small>Directions need a verified pin.</small>
      )}
    </section>
  );
}
function LocationDetail({ item }) {
  const [open, set] = useState(false);
  return (
    <details
      className="ds-location"
      onToggle={(e) => set(e.currentTarget.open)}
    >
      <summary>Location &amp; directions</summary>
      {open && <Place item={item} />}
    </details>
  );
}
function Actions({ item, officer, done, escalations }) {
  const people = useResource(officer ? "workers" : "officers");
  const person = officer ? "field worker" : "officer";
  const [view, set] = useState(
    escalations ? "Escalation" : officer ? "Progress" : "Assignment",
  );
  const actions = {
    Assignment: [
      officer ? "assignWorker" : "assignOfficer",
      (item?.[officer ? "worker" : "officer"] ? "Reassign " : "Assign ") +
        person,
      [
        [
          "assigneeId",
          "Select " + person,
          people.data?.filter((p) => p.status === "Active") || [],
        ],
        ["note", "Instructions", "area", true],
      ],
    ],
    [officer ? "Progress" : "Status"]: [
      "transition",
      officer ? "Update progress" : "Change status",
      [
        ["status", "Next status", item?.transitions || []],
        ["note", "Update", "area"],
      ],
    ],
    Remarks: [
      "remark",
      officer ? "Add internal remark" : "Add administrative remark",
      [["note", "Internal note", "area"]],
    ],
    ...(officer
      ? {
          Evidence: [
            "review",
            "Submit evidence review",
            [
              ["fileId", "Evidence", item?.files || []],
              [
                "decision",
                "Decision",
                ["Approve", "Reject", "Request correction"],
              ],
              ["note", "Review comments", "area"],
            ],
          ],
          Resolution: [
            "resolve",
            "Submit resolution",
            [
              ["note", "Resolution summary", "area"],
              ["fileId", "Completion evidence", item?.files || []],
            ],
          ],
        }
      : {
          Escalation: [
            "escalate",
            "Update escalation",
            [
              ["action", "Action", item?.escalations || []],
              ["reason", "Reason", "area"],
            ],
          ],
        }),
  };
  const [op, title, fields] = actions[view];
  const blocked = !item
    ? "Select an available complaint to make changes."
    : !item.permissions?.includes(op)
      ? "This action is unavailable for this record."
      : "";
  return (
    <>
      <div className="ds-tabs">
        {Object.keys(actions).map((name) => (
          <button
            aria-pressed={view === name}
            key={name}
            onClick={() => set(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {view === "Assignment" && (
        <State source={people} label="Available staff" />
      )}
      {view === "Evidence" && item && (
        <div className="ds-comparison">
          {["before", "after"].map((stage) => (
            <section key={stage}>
              <h3>{stage === "before" ? "Before work" : "After work"}</h3>
              {item.files?.some((x) => x.stage === stage) ? (
                item.files
                  .filter((x) => x.stage === stage)
                  .map((f) => <Proof key={f.id} item={item} file={f} />)
              ) : (
                <small>No photo available</small>
              )}
            </section>
          ))}
        </div>
      )}
      {view === "Evidence" && (
        <Intelligence
          mode="verification"
          input={{ id: item?.id }}
          blocked={
            !item?.files?.some((f) => f.stage === "before") ||
            !item?.files?.some((f) => f.stage === "after")
          }
        />
      )}
      <Action
        key={op}
        op={op}
        title={title}
        fields={fields}
        record={item}
        done={done}
        blocked={blocked}
      />
    </>
  );
}
export default function Queue({ role, view, initial }) {
  const worker = role === "field-worker",
    officer = role === "officer";
  const source = useResource(worker ? "tasks" : officer ? "assigned" : "queue");
  const [q, search] = useState(""),
    [area, locate] = useState(""),
    [filters, set] = useState({}),
    [id, choose] = useState(initial || null),
    [page, go] = useState(1);
  const detail = useRef(null);
  const data = (source.data || []).filter((x) =>
    view === "escalations"
      ? x.escalated
      : worker
        ? view === "history"
          ? x.status === "Complete"
          : x.status !== "Complete"
        : true,
  );
  const [group, showGroup] = useState("All");
  const groups = worker
    ? ["All", "To visit", "In progress", "Returned", "Pending verification"]
    : ["All", "Active", "Finished"];
  const inGroup = (x, g) =>
    g === "All" ||
    (worker
      ? x.status === g
      : ["Resolved", "Rejected", "Closed"].includes(x.status) ===
        (g === "Finished"));
  const matches = data.filter(
    (x) =>
      inGroup(x, group) &&
      [x.title, x.reference, x.officer, x.department]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()) &&
      [x.area, x.location?.street]
        .join(" ")
        .toLowerCase()
        .includes(area.trim().toLowerCase()) &&
      Object.entries(filters).every(([key, v]) => !v || x[key] === v),
  );
  if (initial && id === initial)
    matches.sort(
      (a, b) =>
        Number(String(b.id) === initial) - Number(String(a.id) === initial),
    );
  const shown = matches.slice((page - 1) * 10, page * 10);
  const selected =
    shown.find((x) => String(x.id) === String(id)) ??
    (worker || (initial && id === initial) ? null : shown[0]);
  useEffect(() => {
    if (
      id != null &&
      (worker || window.matchMedia("(max-width:900px)").matches)
    ) {
      detail.current?.focus();
      detail.current?.scrollIntoView({ block: "start" });
    }
  }, [id, worker]);
  function reset() {
    choose(null);
    go(1);
  }
  function done() {
    reset();
    source.reload();
  }
  return (
    <div
      className={
        "ds-split " +
        (officer ? "ds-officer" : "") +
        (worker ? " ds-worker" : "")
      }
    >
      <section>
        {source.data && (officer || (worker && view !== "history")) && (
          <div className="ds-groups">
            {groups.map((g) => (
              <button
                key={g}
                aria-pressed={g === group}
                onClick={() => {
                  showGroup(g);
                  set({});
                  reset();
                }}
              >
                {g} <b>{data.filter((x) => inGroup(x, g)).length}</b>
              </button>
            ))}
          </div>
        )}
        {source.ready && source.data && !officer && !worker && (
          <p className="ds-total">
            {matches.length} {worker ? "tasks" : "complaints"}{" "}
            {matches.filter(
              (x) =>
                x.dueAt &&
                Date.parse(x.dueAt) < Date.now() &&
                !["Complete", "Rejected", "Resolved", "Closed"].includes(
                  x.status,
                ),
            ).length > 0
              ? " · Overdue work in this view"
              : ""}
          </p>
        )}
        <div className="ds-row">
          <label className="ds-find">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search complaints"
              placeholder="Search"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                reset();
              }}
            />
          </label>
          <label className="ds-find">
            <MapPin size={16} />
            <input
              aria-label="Filter by area"
              placeholder="Area or address"
              value={area}
              onChange={(e) => {
                locate(e.target.value);
                reset();
              }}
            />
          </label>
        </div>
        {!worker && (
          <div className="ds-row">
            {["status", "category", "priority"].map((key) => (
              <select
                key={key}
                aria-label={"Filter by " + key}
                value={filters[key] || ""}
                onChange={(e) => {
                  set({ ...filters, [key]: e.target.value });
                  showGroup("All");
                  reset();
                }}
              >
                <option value="">
                  {
                    {
                      status: "All statuses",
                      category: "Categories",
                      priority: "Priorities",
                    }[key]
                  }
                </option>
                {Array.from(
                  new Set(data.map((x) => x[key]).filter(Boolean)),
                ).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            ))}
          </div>
        )}
        <State
          source={source}
          label={worker ? "Tasks" : "Grievances"}
          empty={!shown.length && "No matching records."}
        />
        {shown.map((x) => (
          <button
            key={x.id}
            aria-pressed={x === selected}
            className="ds-line"
            onClick={() => {
              if (id === x.id) {
                detail.current?.focus();
                detail.current?.scrollIntoView();
              } else choose(x.id);
            }}
          >
            <span>
              <small title={x.reference}>
                {x.reference?.length > 18
                  ? "…" + x.reference.slice(-8)
                  : x.reference}{" "}
                · {x.area}
              </small>
              <strong>{x.title}</strong>
              <small>
                {x.category} {x.officer && " / " + x.officer}
              </small>
            </span>
            <span>
              <span className="ds-stage" data-stage={x.status}>
                {x.status}
              </span>
              <small>{x.priority}</small>
              <Deadline item={x} />
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {(q ||
          area ||
          group !== "All" ||
          Object.values(filters).some(Boolean)) && (
          <button
            onClick={() => {
              reset();
              search("");
              locate("");
              showGroup("All");
              set({});
            }}
          >
            Clear filters
          </button>
        )}
        <Pages
          total={matches.length}
          page={page}
          change={(p) => {
            choose(null);
            go(p);
          }}
        />
      </section>
      <aside
        hidden={worker && !selected}
        ref={detail}
        tabIndex={-1}
        key={selected?.id ?? "empty"}
      >
        {selected ? (
          <>
            <button
              className="ds-return"
              onClick={() => {
                choose(null);
                window.scrollTo(0, 0);
                document.querySelector(".ds-find input")?.focus();
              }}
            >
              ↑ Back to list
            </button>
            <small>
              {selected.reference} · {selected.status}
            </small>
            <h2>{selected.title}</h2>
            <p>{selected.description}</p>
            <Deadline item={selected} />
            {selected.created && (
              <small>Reported {date(selected.created)}</small>
            )}
            <p>
              {selected.department}{" "}
              {selected.officer && " · " + selected.officer}{" "}
              {selected.worker && " · " + selected.worker}
            </p>
            <LocationDetail item={selected} />
            {selected.files?.map((f) => (
              <Proof key={f.id} file={f} item={selected} />
            ))}
          </>
        ) : (
          <h2>{worker ? "Choose a task" : "No complaint selected"}</h2>
        )}
        {worker
          ? selected && <Task item={selected} done={done} />
          : (selected || !source.ready) && (
              <Actions
                item={selected}
                done={done}
                officer={officer}
                escalations={view === "escalations"}
              />
            )}
        {selected && (
          <>
            <h3>Work history</h3>
            <History events={selected.history} />
          </>
        )}
      </aside>
    </div>
  );
}
