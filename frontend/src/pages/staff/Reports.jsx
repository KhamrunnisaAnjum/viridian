import ReportMap from "./ReportMap";
import { Link } from "react-router-dom";
import { useState, useCallback } from "react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { State, useResource, Deadline } from "../../components/desk/Controls";
import { useLoad } from "../citizen/Fields";
import { operation, date } from "../../services/grievances";
import { Intelligence } from "./Intelligence";
const columns = [
  "reference",
  "title",
  "category",
  "status",
  "created",
  "dueAt",
];
function exportCSV(rows) {
  const cell = (value) => {
    let s = String(value ?? "");
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const csv = [
    columns.join(","),
    ...rows.map((x) => columns.map((k) => cell(x[k])).join(",")),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "viridian-reports.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Chart({ rows, field }) {
  const counts = new Map();
  for (const row of rows) {
    const key = row[field] || "Unknown";
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const data = Array.from(counts, ([name, count]) => ({ name, count }));
  return (
    <section>
      <h3>By {field}</h3>
      <div style={{ height: Math.max(135, 38 * data.length), minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ left: 0, right: 22 }}
          >
            <CartesianGrid horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={115}
              tick={{ fontSize: 11 }}
            />
            <Tooltip />
            <Bar
              dataKey="count"
              fill="var(--ds-green)"
              barSize={15}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <small>{data.map((x) => x.name + " · " + x.count).join(" / ")}</small>
    </section>
  );
}
export default function Reports({ session, view }) {
  const citizen = session.role === "citizen";
  const load = useCallback(
    (signal) =>
      citizen
        ? operation(session, "list", {}, { signal })
        : Promise.resolve([]),
    [citizen, session],
  );
  const mine = useLoad(load),
    staff = useResource(citizen ? null : "queue");
  const source = citizen ? { ...mine, ready: true } : staff;
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [area, set] = useState(""),
    [status, choose] = useState("");
  const data = source.data || [];
  const rows = data.filter(
    (x) =>
      (!status || x.status === status) &&
      (!from || Date.parse(x.created) >= Date.parse(from + "T00:00")) &&
      (!to || Date.parse(x.created) <= Date.parse(to + "T23:59:59.999")) &&
      [x.location?.street, x.area]
        .join(" ")
        .toLowerCase()
        .includes(area.trim().toLowerCase()),
  );
  return (
    <section className="ds-reports">
      <div className="ds-row">
        <label>
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            min={from}
            value={to}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        <label>
          Location
          <input
            placeholder="Area or address"
            value={area}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => choose(e.target.value)}>
            <option value="">All statuses</option>
            {Array.from(new Set(data.map((x) => x.status))).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      {from && to && from > to && (
        <p role="alert">Choose an end date on or after the start date.</p>
      )}
      <State
        source={source}
        label="Report data"
        empty={!rows.length && "No matching reports."}
      />
      {!!rows.length && (
        <>
          <p className="ds-range">
            {from || "Start"} – {to || "Latest"} · {area || "All locations"} ·{" "}
            {status || "All statuses"}
          </p>
          <h2>
            {rows.length} {citizen ? "personal" : "service"}{" "}
            {rows.length === 1 ? "complaint" : "complaints"}
          </h2>
          <div className="ds-row">
            <button onClick={() => exportCSV(rows)}>Download CSV</button>
            <button onClick={() => window.print()}>Print / Save as PDF</button>
          </div>
          <ReportMap rows={rows} citizen={citizen} />
          <div className="ds-charts">
            <Chart rows={rows} field="status" />
            <Chart rows={rows} field="category" />
          </div>
          {rows.map((x) => (
            <article key={x.id}>
              <Link to={citizen ? "/citizen/complaints/"+x.id : "?view=queue&case="+x.id}><strong>{x.title}</strong></Link> · {x.reference}
              <p>
                {x.category} · {x.status} · {date(x.created)}
              </p>
              <Deadline item={x} />
            </article>
          ))}
        </>
      )}
      {view === "analytics" && <Intelligence mode="forecast" />}
    </section>
  );
}
