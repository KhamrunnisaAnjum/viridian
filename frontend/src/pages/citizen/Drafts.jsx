import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { drafts } from "../../services/drafts";
import { useLoad } from "./Fields";
import { date, message } from "../../services/grievances";
export default function Drafts({ session }) {
  const load = useCallback(() => drafts(session, "list"), [session]);
  const { loading, error, data = [], reload } = useLoad(load);
  const [problem, set] = useState("");
  return (
    <section className="ch-panel ch-drafts">
      <h2>Saved drafts</h2>
      <p>
        Stored only in this browser for your account. Avoid saving on a shared
        device.
      </p>
      {loading ? (
        "Loading drafts…"
      ) : error ? (
        <button onClick={reload}>Retry loading drafts</button>
      ) : !data.length ? (
        "No saved drafts."
      ) : (
        data.map((x) => (
          <div className="ch-row" key={x.id}>
            <Link to={"/report?draft=" + x.id}>
              {x.title || "Untitled draft"} · {date(x.updated)}
            </Link>
            <button
              onClick={async () => {
                if (
                  window.confirm("Delete this local draft and its attachments?")
                ) {
                  try {
                    await drafts(session, "delete", x);
                    reload();
                  } catch (e) {
                    set(message(e));
                  }
                }
              }}
            >
              Delete draft
            </button>
          </div>
        ))
      )}
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
