import { useState } from "react";
import { useResource, State } from "../../components/desk/Controls";
import { available } from "../../services/extensions";
const titles = {
  assistant: "Civic assistant",
  verification: "Resolution verification",
  forecast: "Predictive maintenance",
  classify: "Issue classification",
  duplicates: "Similar complaints",
};
export function Intelligence({ mode, input, blocked, apply }) {
  const [query, send] = useState(null);
  const interactive = mode === "assistant" || mode === "forecast";
  const source = useResource(
    blocked || (interactive && !query) ? null : mode,
    interactive ? query : input,
  );
  const result = source.data;
  return (
    <section className="ds-ai">
      <h3>{titles[mode]}</h3>
      {interactive && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = e.target.elements.query.value.trim();
            if (value) {
              send({ query: value });
              source.reload();
            }
          }}
        >
          <label>
            {mode === "assistant"
              ? "Ask about a civic service"
              : "Area or asset"}
            <input name="query" required pattern=".*\S.*" maxLength={500} />
          </label>
          <button disabled={source.loading || !available(mode)}>
            {mode === "assistant" ? "Ask" : "View forecast"}
          </button>
        </form>
      )}
      {blocked ? (
        <small>Before and after photographs are required.</small>
      ) : (
        (!interactive || query || !available(mode)) && (
          <State
            source={source}
            label={titles[mode]}
            empty={Array.isArray(result) && !result.length && "No results."}
          />
        )
      )}
      {result && (
        <div aria-live="polite">
          {mode === "forecast" ? (
            result.map((x) => (
              <div key={x.asset}>
                <strong>{x.asset}</strong>
                <p>
                  {x.period} · {x.risk}% risk
                </p>
                <meter value={x.risk} min="0" max="100" aria-label={x.asset} />
                <p>{x.reason}</p>
              </div>
            ))
          ) : mode === "duplicates" ? (
            result.map((x) => (
              <details key={x.reference}>
                <summary>{x.title}</summary>
                <p>{x.summary}</p>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={"/track?ref=" + encodeURIComponent(x.reference)}
                >
                  View reference
                </a>
              </details>
            ))
          ) : (
            <>
              {[
                "answer",
                "issue",
                "category",
                "severity",
                "priority",
                "department",
                "confidence",
                "assessment",
                "reason",
              ].map(
                (k) =>
                  result[k] != null && (
                    <p key={k}>
                      <strong>{k}</strong> · {result[k]}
                    </p>
                  ),
              )}
              {apply && result.category && (
                <button type="button" onClick={() => apply(result.category)}>
                  Use {result.category}
                </button>
              )}
              <small>Check automated suggestions before acting.</small>
            </>
          )}
        </div>
      )}
    </section>
  );
}
