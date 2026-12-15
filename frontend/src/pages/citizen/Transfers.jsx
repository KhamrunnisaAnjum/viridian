import { useEffect, useRef, useState } from "react";
import { message, operation } from "../../services/grievances";
import { useAuth } from "../../context/AuthContext";
import Receipt from "./Receipt";
export function Transfers({ item, local, onBusy, blocker }) {
  const { session } = useAuth();
  const [jobs, set] = useState(() => [
    ...item.files
      .filter(
        (f) =>
          !local.some(
            (x) => x.remoteId === f.remoteId || x.replaces === f.remoteId,
          ),
      )
      .map((f) => ({ ...f, op: "remove" })),
    ...local.filter((f) => !f.remoteId).map((f) => ({ ...f, op: "upload" })),
  ]);
  const started = useRef(false),
    lock = useRef(false);
  const [busy, toggle] = useState(true);
  const uploaded = useRef(new Set());
  useEffect(() => {
    if (!busy) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);
  useEffect(() => {
    if (blocker.state === "blocked" && !busy) blocker.reset();
  }, [blocker, busy]);
  async function run(list) {
    if (lock.current) return;
    lock.current = true;
    toggle(true);
    onBusy(true);
    for (const job of list) {
      const update = (patch) =>
        set((all) =>
          all.map((j) => (j.id === job.id ? { ...j, ...patch } : j)),
        );
      update({ error: null, progress: 0 });
      try {
        if (!uploaded.current.has(job.id))
          await operation(
            session,
            job.op,
            { ...job, id: item.id },
            { progress: (value) => update({ progress: value }) },
          );
        if (job.replaces) {
          uploaded.current.add(job.id);
          await operation(session, "remove", {
            id: item.id,
            remoteId: job.replaces,
          });
        }
        update({ done: true });
      } catch (e) {
        update({
          error: uploaded.current.has(job.id)
            ? "Replacement uploaded. Retry removing the original."
            : message(e),
        });
      }
    }
    toggle(false);
    onBusy(false);
    lock.current = false;
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      run(jobs);
    }
  }, []); // initial queue only
  const failed = jobs.some((j) => j.error);
  return (
    <Receipt receipt={item} busy={busy}>
      <p role="status">
        {busy
          ? "Updating evidence…"
          : failed
            ? "Some changes failed. Retry below or review your saved complaint."
            : "Evidence updated."}
      </p>
      <ul>
        {jobs.map((job) => (
          <li key={job.id}>
            {job.op === "remove" ? "Remove" : "Upload"} · {job.name} ·{" "}
            {job.done ? "Done" : job.error || (job.progress || 0) + "%"}{" "}
            {job.error && (
              <button
                className="cw-link"
                disabled={busy}
                onClick={() => run([job])}
              >
                Retry
              </button>
            )}
          </li>
        ))}
      </ul>
    </Receipt>
  );
}
