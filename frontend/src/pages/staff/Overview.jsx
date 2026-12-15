import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Sun,
  Layers,
  Flag,
  MapPin,
  ClipboardList,
  ChevronRight,
  Building2,
  RefreshCw,
} from "lucide-react";
import { useResource, State } from "../../components/desk/Controls";
import { date } from "../../services/grievances";
export default function Overview({ light, dim }) {
  const stats = useResource("stats");
  const source = useResource("queue"),
    rows = source.data;
  const [metric, set] = useState(0);
  const metrics = [
    ["Resolved", stats.data?.status_breakdown.RESOLVED ?? rows?.filter((x) => x.status === "Resolved").length],
    ["Assigned", rows?.filter((x) => x.officer).length],
    ["In progress", stats.data?.status_breakdown.IN_PROGRESS ?? rows?.filter((x) => x.status === "In Progress").length],
  ];
  const [label, value] = metrics[metric];
  const percent = !source.ready
    ? light
    : rows?.length
      ? Math.round((value / rows.length) * 100)
      : null;
  const recent = [...(rows || [])]
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created))
    .slice(0, 3);
  return (
    <div className="sky-grid">
      <Link to="?view=reports" className="sky-city">
        <span>
          <MapPin /> Complaint locations
        </span>
        <ArrowUpRight />
        <b>View report map</b>
      </Link>
      <section className="sky-gauge">
        <div className="sky-label">
          <span>
            <Layers />
            {source.ready ? "Queue overview" : "Scene lighting"}
          </span>
          {source.ready && (
            <button
              aria-label="Refresh queue"
              onClick={() => {source.reload();stats.reload()}}
              disabled={!source.ready || source.loading}
            >
              <RefreshCw />
            </button>
          )}
        </div>
        <div className="sky-ring">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <defs>
              <linearGradient id="mint">
                <stop stopColor="#c9f694" />
                <stop offset="1" stopColor="#55e7cc" />
              </linearGradient>
            </defs>
            <circle
              cx="100"
              cy="100"
              r="91"
              fill="none"
              stroke="#ffffff25"
              strokeWidth="12"
            />
            <circle
              cx="100"
              cy="100"
              r="91"
              fill="none"
              stroke="url(#mint)"
              strokeWidth="12"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - (percent ?? 0)}
              strokeLinecap="round"
              transform="rotate(-90 100 100)"
            />
          </svg>
          <div aria-live="polite">
            <strong>{percent == null ? "—" : percent + "%"}</strong>
            <small>{source.ready ? label : "Brightness"}</small>
          </div>
        </div>
        <div className="sky-metrics">
          {!source.ready
            ? [
                ["Dusk", 22],
                ["Warm", 72],
                ["Bright", 100],
              ].map(([name, n]) => (
                <button
                  key={name}
                  aria-pressed={light === n}
                  onClick={() => dim(n)}
                >
                  {name}
                </button>
              ))
            : metrics.map(([m], i) => (
                <button
                  key={m}
                  aria-pressed={i === metric}
                  onClick={() => set(i)}
                >
                  {m}
                </button>
              ))}
        </div>
      </section>
      <section className="sky-light">
        <div className="sky-label">
          <span>
            <Sun />
            Scene brightness
          </span>
          {light}%
        </div>
        <input
          aria-label="Scene brightness"
          type="range"
          value={light}
          onChange={(e) => dim(+e.target.value)}
        />
      </section>
      <Link className="sky-tile sky-mint" to="?view=queue">
        <span>
          <ClipboardList />
          All grievances
        </span>
        <ArrowUpRight />
        <b>{stats.data?.total_grievances ?? rows?.length ?? "—"}</b>
      </Link>
      <Link className="sky-tile" to="?view=queue">
        <span>
          <Flag />
          In progress
        </span>
        <ArrowUpRight />
        <b>{metrics[2][1] ?? "—"}</b>
      </Link>
      <Link className="sky-team" to="?view=departments">
        <span>
          <Building2 />
          Manage departments
        </span>
        <ChevronRight />
      </Link>
      <section className="sky-recent">
        <div className="sky-label">
          <h2>Recent reports</h2>
          <Link to="?view=queue">View all ↗</Link>
        </div>
        <State
          source={source}
          label="Staff records"
          empty={!recent.length && "No reports yet."}
        />
        {!source.ready && (
          <>
            <Link to="?view=officers">
              Officer directory <ChevronRight />
            </Link>
            <Link to="?view=workers">
              Field workers <ChevronRight />
            </Link>
          </>
        )}
        {recent.map((x) => (
          <Link key={x.id} to={"?view=queue&case=" + encodeURIComponent(x.id)}>
            <div>
              <strong>{x.title}</strong>
              <small>
                {x.area} · {date(x.created)}
              </small>
            </div>
            <span>{x.status}</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
