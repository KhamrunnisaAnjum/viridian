import { Layers, Clock3, CircleCheck, ClipboardList, UserRoundPlus, MessageSquare, ShieldCheck, BadgeCheck, ArrowUpRight } from "lucide-react";
import { available } from "../../services/extensions";
import { labels } from "../../services/contracts";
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
  const units = useResource(officer ? null : "departments");
  const live = available("queuePage");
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
          live && !officer,
        ],
        ...(live ? [["departmentId", "Department", units.data?.filter(d=>d.status==="Active") || [], true]]
          : [["note", "Instructions", "area", true]]),
      ],
    ],
    [officer ? "Progress" : "Status"]: [
      "transition",
      officer ? "Update progress" : "Change status",
      [
        ["status", "Next status", item?.transitions || []],
        ["note", live ? "Update visible to citizen" : "Update", "area"],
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
              ...(live ? [] : [["fileId", "Completion evidence", item?.files || []]]),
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
  const tools = { Assignment: UserRoundPlus, Progress: ClipboardList, Remarks: MessageSquare, Evidence: ShieldCheck, Resolution: BadgeCheck, Escalation: ArrowUpRight, Status: Clock3 };
  const [op, title, fields] = actions[view];
  const blocked = !item
    ? "Select an available complaint to make changes."
    : !item.permissions?.includes(op)
      ? "This action is unavailable for this record."
      : "";
  return (
    <>
      <div className="ds-tabs">
        {Object.keys(actions).map((name) => {const Icon = tools[name]; return (
          <button
            aria-pressed={view === name}
            key={name}
            onClick={() => set(name)}
          >
            <Icon size={19} />{name}
          </button>
        )})}
      </div>
      {view === "Assignment" && (
        <> <State source={people} label="Available staff" />
          {live && !officer && <><State source={units} label="Departments" /><small>Choose an officer, a department or both. Blank fields keep the current assignment.</small></>} </>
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
export default function Queue({ role, view, initial, initialStatus }) {
  const worker = role === "field-worker",
    officer = role === "officer";
  const live = !worker && available("queuePage") && view !== "escalations";
  const [q, search] = useState(""),
    [area, locate] = useState(""),
    [filters, set] = useState(initialStatus === "IN_PROGRESS" ? {status:"In Progress"} : {}),
    [id, choose] = useState(initial || null),
    [page, go] = useState(1);
  const [group, showGroup] = useState("All");
  const focus = initial && id === initial ? initial : null;
  const source = useResource(live ? "queuePage" : worker ? "tasks" : officer ? "assigned" : view === "escalations" ? "escalations" : "queue",
    live ? {page, q, filters, area, group, officer, focus} : {});
  const categories = useResource(live ? "categories" : null);
  const detail = useRef(null);
  const data = ((live ? source.data?.rows : source.data) || []).filter((x) =>
    view === "escalations"
      ? x.escalated
      : worker
        ? view === "history"
          ? x.status === "Complete"
          : x.status !== "Complete"
        : true,
  );

  const groups = worker
    ? ["All", "To visit", "In progress", "Returned", "Pending verification"]
    : ["All", "Active", "Finished"];
  const inGroup = (x, g) =>
    g === "All" ||
    (worker
      ? x.status === g
      : ["Resolved", "Rejected", "Closed"].includes(x.status) ===
        (g === "Finished"));
  const matches = live ? data : data.filter(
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
  const total = live ? source.data?.count ?? 0 : matches.length;
  const shown = live ? matches : matches.slice((page - 1) * 10, page * 10);
  const selected =
    shown.find((x) => String(x.id) === String(id)) ??
    (worker || (initial && id === initial) ? null : shown[0]);
  const history = useResource(live && selected ? "history" : null, {id:selected?.id, refresh:selected?.status});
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
        {live && focus && <button onClick={reset}>Show full queue</button>}
        {(live || source.data) && (officer || (worker && view !== "history")) && (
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
                {officer && (g === "All" ? <Layers/> : g === "Active" ? <Clock3/> : <CircleCheck/>)}{g} {!live && <b>{data.filter((x) => inGroup(x, g)).length}</b>}
              </button>
            ))}
          </div>
        )}
        {source.ready && source.data && !officer && !worker && (
          <p className="ds-total">
            {total} {worker ? "tasks" : "complaints"}{" "}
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
            {(live ? ["status","category"] : ["status", "category", "priority"]).map((key) => (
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
                {live ? key === "status" ? Object.values(labels).map(v=><option key={v}>{v}</option>)
                  : categories.data?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)
                  : Array.from(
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
        {officer && <h3>Assigned complaints {source.data && "· " + total}</h3>}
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
          total={total}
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
            {officer && <div className="case-watercolor"><span>{selected.category}</span></div>}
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
            {live && <State source={history} label="History" />}
            <History events={live ? history.data : selected.history} />
          </>
        )}
      </aside>
    </div>
  );
}
