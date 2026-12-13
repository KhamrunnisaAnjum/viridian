import { useState, useMemo, lazy, Suspense } from "react";
import { town, issues, categories, statuses } from "../../data/demo";
import { Field, Surface } from "../common/Civic";
import IssuePanel from "./IssuePanel";
import "../../styles/issue-map.css";
const MapView = lazy(() => import("./MapView"));
export default function Explore({ reference }) {
  const featured = issues.find((issue) => issue.id === reference);

  const [query, search] = useState(""),
    [cat, filter] = useState(""),
    [status, change] = useState(""),
    [selected, pick] = useState(featured ?? null);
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
    return featured && results.includes(featured)
      ? [featured, ...results.filter((i) => i !== featured)]
      : results;
  }, [cat, query, status, featured]);
  function clear() {
    pick(null);
    search("");
    filter("");
    change("");
  }
  return (
    <section className="atlas" id="explore" tabIndex={-1}>
      <div className="wrap section">
        <p className="eyebrow">Explore sample reports</p>
        <h2>
          Explore the <em>issue map</em>
        </h2>
        <div className="filters" onChange={() => pick(null)}>
          <Field label="Search by area">
            <input
              type="search"
              placeholder="Try Main Road"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </Field>
          {[
            [cat, filter, categories, "Category", "categories"],
            [status, change, statuses, "Status", "statuses"],
          ].map(([value, set, options, label, name]) => (
            <Field label={label} key={name}>
              <select
                aria-label={"Filter by " + name}
                value={value}
                onChange={(e) => set(e.target.value)}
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
