import { useRef } from "react";
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "motion/react";
import { ArrowLeft, ChevronRight, ChevronLeft, MapPin } from "lucide-react";
import { categories } from "../../data/demo";
import { Status, Notice } from "../common/Civic";

const photos = import.meta.glob("../../assets/images/topic-*.webp", {
  eager: true,
  import: "default",
});

export default function IssuePanel({ matches, selected, pick, highlight }) {
  const reduced = useReducedMotion();
  const list = useRef(null);
  const back = useRef(null);
  const index = matches.indexOf(selected);
  const total = matches.length;
  function close() {
    pick(null);
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll("button");
      buttons?.[index]?.focus({ preventScroll: true });
    });
  }
  function move(step) {
    pick(matches[(index + step + total) % total]);
  }
  return (
    <div
      className="issue-pane"
      onKeyDown={(e) => {
        if (selected && e.key === "Escape") close();
      }}
    >
      <ul ref={list} aria-label="Issue list" inert={!!selected}>
        {!total && (
          <li>
            <Notice>
              No issues found. Try another area or clear the filters.
            </Notice>
          </li>
        )}
        {matches.map((issue, i) => (
          <li key={issue.id}>
            <button
              onPointerEnter={() => highlight(issue)}
              onPointerLeave={() => highlight(null)}
              onFocus={() => highlight(issue)}
              onBlur={() => highlight(null)}
              onClick={() => {
                highlight(null);
                pick(issue);
                requestAnimationFrame(() =>
                  back.current?.focus({ preventScroll: true }),
                );
              }}
            >
              <span className="issue-index">{i + 1}</span>
              <span className="issue-summary">
                <strong>{issue.title}</strong>
                <span>
                  {issue.area} · {issue.id}
                </span>
              </span>
              <Status value={issue.status} />
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {selected && (
          <Motion.section
            className="issue-sheet"
            key="sheet"
            aria-label="Issue details"
            initial={reduced ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: reduced ? 0 : "100%" }}
            transition={{
              duration: reduced ? 0 : 0.42,
              ease: [0.22, 0.8, 0.2, 1],
            }}
          >
            <div className="sheet-bar">
              <button ref={back} onClick={close}>
                <ArrowLeft size={17} />
                All results
              </button>
              <div>
                <span>
                  {index + 1} / {total}
                </span>
                <button
                  aria-label="Previous report"
                  disabled={total < 2}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft size={19} />
                </button>
                <button
                  aria-label="Next report"
                  disabled={total < 2}
                  onClick={() => move(1)}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>
            <div aria-live="polite" className="sheet-body">
              <Motion.div
                key={selected.id}
                initial={reduced ? false : { opacity: 0.25, x: 22 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.33, ease: "easeOut" }}
              >
                <figure>
                  <img
                    src={
                      photos[
                        "../../assets/images/topic-" +
                          categories.indexOf(selected.category) +
                          ".webp"
                      ]
                    }
                    alt=""
                  />
                  <figcaption>Category illustration</figcaption>
                </figure>
                <div className="sheet-meta">
                  <span>{selected.id}</span>
                  <Status value={selected.status} />
                </div>
                <h3>{selected.title}</h3>
                <p>
                  <MapPin size={16} />
                  {selected.area}
                </p>
                <dl>
                  <div>
                    <dt>Category</dt>
                    <dd>{selected.category}</dd>
                  </div>
                  <div>
                    <dt>Coordinates</dt>
                    <dd>
                      {selected.position[0].toFixed(3)}° N,{" "}
                      {selected.position[1].toFixed(3)}° E
                    </dd>
                  </div>
                  {selected.days && (
                    <div>
                      <dt>Resolved in</dt>
                      <dd>
                        {selected.days} {selected.days === 1 ? "day" : "days"}
                      </dd>
                    </div>
                  )}
                </dl>
              </Motion.div>
            </div>
          </Motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
