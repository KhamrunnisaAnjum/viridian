import { useState, useEffect, useRef, useCallback } from "react";
import { available, request } from "../../services/extensions";
import { date } from "../../services/grievances";
export function useResource(name, input = {}) {
  const params = JSON.stringify(input);
  const [version, set] = useState(0);
  const key = name + params + version;
  const [state, put] = useState({});
  const ready = available(name);
  useEffect(() => {
    if (!ready) return;
    const c = new AbortController();
    request(name, JSON.parse(params), { signal: c.signal })
      .then((data) => {
        if (data == null) throw Error();
        if (!c.signal.aborted) put({ key, data });
      })
      .catch(() => {
        if (!c.signal.aborted) put({ key, error: true });
      });
    return () => c.abort();
  }, [ready, name, params, key]);
  const reload = useCallback(() => set((v) => v + 1), []);
  return {
    ...(state.key === key ? state : {}),
    loading: ready && state.key !== key,
    ready,
    reload,
  };
}
export function State({ source, label, empty }) {
  if (!source.ready)
    return (
      <p className="ds-notice" role="status">
        {label} unavailable. The service is not connected.
      </p>
    );
  if (source.loading)
    return (
      <p className="ds-wait" role="status">
        Loading {label.toLowerCase()}…
      </p>
    );
  if (source.error)
    return (
      <p role="alert">
        Couldn’t load {label.toLowerCase()}.{" "}
        <button onClick={source.reload}>Retry</button>
      </p>
    );
  return empty ? (
    <p role="status" className="ds-notice">
      {empty}
    </p>
  ) : null;
}
export function Deadline({ item }) {
  if (!item.dueAt || !Number.isFinite(Date.parse(item.dueAt))) return null;
  const overdue =
    Date.parse(item.dueAt) < Date.now() &&
    !["Resolved", "Rejected", "Complete", "Closed"].includes(item.status);
  return (
    <span className={overdue ? "ds-late" : ""}>
      {overdue ? "Overdue" : "Due"} · {date(item.dueAt)}
    </span>
  );
}
export function Pages({ page, total, change, size = 10 }) {
  const count = Math.ceil(total / size);
  return count > 1 ? (
    <nav aria-label="Pages" className="ds-pages">
      <button disabled={page <= 1} onClick={() => change(page - 1)}>
        Previous
      </button>{" "}
      Page {page} of {count}{" "}
      <button disabled={page >= count} onClick={() => change(page + 1)}>
        Next
      </button>
    </nav>
  ) : null;
}
export function History({ events = [] }) {
  return events.length ? (
    <ol className="ds-history">
      {events.map((event, i) => (
        <li key={event.id ?? i}>
          <strong>{event.action || event.status}</strong> {event.reference} ·{" "}
          {date(event.at)} {event.actor}
          <p>{event.note}</p>
          {event.from && (
            <small>
              {event.from} → {event.to}
            </small>
          )}
        </li>
      ))}
    </ol>
  ) : (
    <p>No recorded events available.</p>
  );
}
export function Action({
  op,
  title,
  record,
  fields = [],
  done,
  children,
  blocked,
  initial = {},
  confirm = true,
}) {
  const [pending, set] = useState(null),
    [busy, lock] = useState(false),
    [msg, note] = useState("");
  const dialog = useRef(),
    form = useRef(),
    saving = useRef(false);
  const enabled = available(op);
  async function submit(values) {
    if (saving.current) return;
    saving.current = true;
    lock(true);
    note("");
    try {
      const result = await request(op, {
        ...values,
        id: record?.id,
        version: record?.version,
      });
      note("Saved.");
      form.current?.reset();
      done?.(result);
    } catch (e) {
      note(
        e.status === 409
          ? "The record changed. Refresh before trying again."
          : "Unable to save. Review your entries and retry.",
      );
    } finally {
      lock(false);
      saving.current = false;
      set(null);
      dialog.current?.close();
    }
  }
  function review(e) {
    e.preventDefault();
    note("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    for (const [key, value] of Object.entries(values)) {
      const field = e.currentTarget.elements.namedItem(key);
      if (field.type !== "password") values[key] = value.trim();
      if (field.required && !values[key]) {
        note("Complete all required fields.");
        field.focus();
        return;
      }
    }
    if ("confirm" in values) {
      if (values.password !== values.confirm) {
        note("The passwords must match.");
        return;
      }
      if (values.password === values.current) {
        note("Choose a different password.");
        return;
      }
      delete values.confirm;
    }
    if (!enabled || blocked) {
      note(blocked || "Service unavailable. No changes were sent.");
      return;
    }
    if (!confirm) return submit(values);
    set(values);
    dialog.current.showModal();
  }
  return (
    <form
      className="ds-form"
      ref={form}
      onSubmit={review}
      onChange={() => note("")}
    >
      <fieldset disabled={busy}>
        <legend>{title}</legend>
        {children}
        {fields.map(([name, label, type = "text", optional = false]) => {
          const attrs = {
            name,
            required: !optional,
            defaultValue: initial[name] ?? "",
            maxLength: type === "area" ? 2000 : 150,
          };
          return (
            <label key={name}>
              {label}
              {optional ? " (optional)" : ""}
              {Array.isArray(type) ? (
                <select {...attrs}>
                  <option value="">Select…</option>
                  {type.map((o) => (
                    <option key={o.id ?? o} value={o.id ?? o}>
                      {o.name ?? o}
                    </option>
                  ))}
                </select>
              ) : type === "area" ? (
                <textarea rows={3} {...attrs} />
              ) : (
                <input
                  {...attrs}
                  type={type}
                  autoComplete={
                    type === "password"
                      ? name === "current"
                        ? "current-password"
                        : "new-password"
                      : "off"
                  }
                  minLength={type === "password" && name !== "current" ? 8 : 1}
                />
              )}
            </label>
          );
        })}
        {(!enabled || blocked) && (
          <small>
            {blocked ||
              "Service unavailable. You can review these fields, but changes cannot be saved."}
          </small>
        )}
        <button className="ds-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : title}
        </button>
      </fieldset>
      {msg && <p role="status">{msg}</p>}
      <dialog
        ref={dialog}
        aria-label={title}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else set(null);
        }}
      >
        <h3>{title}?</h3>
        <p>
          {record?.reference ||
            record?.name ||
            pending?.name ||
            "Review your changes before confirming."}
        </p>
        <div className="ds-row">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              dialog.current.close();
              set(null);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="ds-primary"
            disabled={busy || !pending}
            onClick={() => submit(pending)}
          >
            Confirm
          </button>
        </div>
      </dialog>
    </form>
  );
}
