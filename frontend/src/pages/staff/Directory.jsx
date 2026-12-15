import { useState } from "react";
import {
  Action,
  State,
  useResource,
  Pages,
  History,
} from "../../components/desk/Controls";
const labels = {
  departments: "department",
  users: "user",
  officers: "officer",
  workers: "field worker",
};
export default function Directory({ kind }) {
  const [term, search] = useState(""),
    [filter, set] = useState(""),
    [selected, choose] = useState(null),
    [page, go] = useState(1);
  const source = useResource(kind);
  const departments = useResource(
    kind === "departments" ? null : "departments",
  );
  const label = labels[kind],
    unit = kind === "departments";
  const list = (source.data || []).filter(
    (x) =>
      (!filter || x.status === filter) &&
      [x.name, x.email, x.department, x.code]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const shown = list.slice((page - 1) * 10, page * 10);
  const record = shown.find((x) => x.id === selected);
  const fields = [
    ["name", unit ? "Department name" : "Full name"],
    ...(unit
      ? [
          ["code", "Department code"],
          ["description", "Responsibilities", "area"],
        ]
      : [
          ["email", "Email address", "email"],
          ...(kind === "users"
            ? [
                [
                  "role",
                  "Role",
                  ["Citizen", "Officer", "Administrator", "Field Worker"],
                ],
              ]
            : []),
          [
            "departmentId",
            "Department",
            departments.data?.filter((x) => x.status === "Active") || [],
            kind === "users",
          ],
        ]),
  ];
  function reset() {
    choose(null);
    go(1);
  }
  function reload() {
    reset();
    source.reload();
  }
  return (
    <div className="ds-split">
      <section>
        <div className="ds-row">
          <input
            type="search"
            aria-label="Search directory"
            placeholder={unit ? "Name or code" : "Name, email or department"}
            value={term}
            onChange={(e) => {
              search(e.target.value);
              reset();
            }}
          />
          <select
            aria-label="Account status"
            value={filter}
            onChange={(e) => {
              set(e.target.value);
              reset();
            }}
          >
            <option value="">All statuses</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
          <button
            onClick={() => {
              choose(null);
              requestAnimationFrame(() =>
                document.querySelector('aside [name="name"]')?.focus(),
              );
            }}
          >
            Add {label}
          </button>
        </div>
        <State
          source={source}
          label="Directory"
          empty={!shown.length && "No matching records."}
        />
        {shown.map((x) => (
          <button
            className="ds-line"
            key={x.id}
            aria-pressed={x === record}
            onClick={() => {
              choose(x.id);
              if (window.matchMedia("(max-width:900px)").matches)
                requestAnimationFrame(() =>
                  document.querySelector("aside")?.scrollIntoView(),
                );
            }}
          >
            <span>
              <strong>{x.name}</strong>
              <small>
                {x.email || x.code} · {x.department || x.description}
              </small>
            </span>
            <span>
              {x.status}
              {x.openCount != null && <small>{x.openCount} open</small>}
            </span>
          </button>
        ))}
        <Pages
          page={page}
          change={(p) => {
            choose(null);
            go(p);
          }}
          total={list.length}
        />
      </section>
      <aside key={record?.id ?? "new"}>
        {record && (
          <>
            <h2>{record.name}</h2>
            <p>
              {record.role} {record.department} · {record.status}
            </p>
            {kind === "officers" && (
              <>
                <h3>Officer workload</h3>
                <p>
                  {record.openCount ?? "Unavailable"} open ·{" "}
                  {record.overdueCount ?? "Unavailable"} overdue
                </p>
                {record.assignments?.map((a) => (
                  <p key={a.id}>
                    {a.reference} · {a.title}
                  </p>
                ))}
              </>
            )}
          </>
        )}
        {!unit && <State source={departments} label="Department options" />}
        <Action
          title={(record ? "Edit " : "Add ") + label}
          op={kind + ".save"}
          initial={record}
          record={record}
          fields={fields}
          done={reload}
        />
        {record && (
          <>
            <Action
              title={
                (record.status === "Active" ? "Deactivate " : "Reactivate ") +
                label
              }
              op={
                kind +
                (record.status === "Active" ? ".deactivate" : ".activate")
              }
              record={record}
              fields={[["reason", "Reason", "area"]]}
              done={reload}
            />
            <History events={record.history} />
          </>
        )}
      </aside>
    </div>
  );
}
