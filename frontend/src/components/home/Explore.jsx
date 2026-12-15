import { useState, useMemo, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { town, issues, categories, statuses } from "../../data/demo";
import { Field, Surface } from "../common/Civic";
import IssuePanel from "./IssuePanel";
import "../../styles/issue-map.css";
const MapView = lazy(() => import("./MapView"));
export default function Explore() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const reference = params.get("issue");
  const query = params.get("area") || "";
  const cat = categories.find((c) => c === params.get("category")) || "";
  const status = statuses.find((s) => s === params.get("status")) || "";
  const [preview, highlight] = useState(null);
  const matches = useMemo(() => {
    const results = issues.filter(
      (i) =>
        (i.area + " " + town.name)
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (!cat || cat === i.category) &&
        (!status || status === i.status),
    );
    return results;
  }, [cat, query, status]);
  const selected = matches.find((issue) => issue.id === reference) ?? null;

  function update(changes, replace = false) {
    const next = new URLSearchParams(location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    highlight(null);
    navigate(
      { search: next.toString(), hash: "#explore" },
      {
        replace,
        state: { mapUpdate: true },
      },
    );
  }
  function pick(issue) {
    if ((issue?.id ?? null) !== reference) update({ issue: issue?.id });
  }
  function setFilter(key, value) {
    update(
      { issue: null, [key]: value },
      !reference && location.state?.mapUpdate && key === "area" && !!query,
    );
  }
  function clear() {
    update({ issue: null, area: null, category: null, status: null });
  }
  return (
    <section className="atlas" id="explore" tabIndex={-1}>
      <div className="wrap section">
        <p className="eyebrow">Explore sample reports</p>
        <h2>
          Explore the <em>issue map</em>
        </h2>
        <div className="filters">
          <Field label="Search by area">
            <input
              type="search"
              placeholder="Try Main Road"
              value={query}
              onChange={(e) => setFilter("area", e.target.value)}
            />
          </Field>
          {[
            [cat, "category", categories, "Category", "categories"],
            [status, "status", statuses, "Status", "statuses"],
          ].map(([value, key, options, label, name]) => (
            <Field label={label} key={name}>
              <select
                aria-label={"Filter by " + name}
                value={value}
                onChange={(e) => setFilter(key, e.target.value)}
              >
                <option value="">All {name}</option>
                {options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Field>
          ))}
          <button type="button" className="inline-link" onClick={clear}>
            Clear filters
          </button>
        </div>
        <p className="count" role="status">
          {reference !== null &&
            !selected &&
            "Reference not found in these results. "}
          {matches.length} sample {matches.length === 1 ? "issue" : "issues"}{" "}
          &middot; Demo location: {town.name}
        </p>
        <Surface className="explorer">
          <Suspense fallback={<p>Loading map…</p>}>
            <MapView
              matches={matches}
              selected={selected}
              pick={pick}
              preview={preview}
            />
          </Suspense>
          <IssuePanel
            matches={matches}
            selected={selected}
            pick={pick}
            highlight={highlight}
          />
        </Surface>
      </div>
    </section>
  );
}
