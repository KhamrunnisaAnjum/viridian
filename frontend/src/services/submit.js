import { operation, IssueError } from "./grievances";
import { drafts } from "./drafts";
import { encodeReport } from "./contracts";

// Coalesce concurrent submissions across tabs where Web Locks are supported.
// Keep a digest only, never the citizen's report or credentials in localStorage.
export async function createOnce(session, payload) {
  const error = () =>
    Object.assign(
      new IssueError(
        "This report was recently submitted or is awaiting confirmation. Check My complaints before trying again.",
      ),
      { status: 409 },
    );
  if (!crypto.subtle) return operation(session, "create", payload);
  const bytes = new TextEncoder().encode(
    JSON.stringify([session.id, encodeReport(payload)]),
  );
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  ).join("-");
  const key = "viridian.lastSubmission." + session.id;
  async function send() {
    let recent;
    try {
      recent = JSON.parse(localStorage.getItem(key));
    } catch {
      /* Storage is optional */
    }
    if (recent?.digest === digest && Date.now() - recent.time < 120000)
      throw error();
    if (payload.draft) {
      const draft = await drafts(session, "get", payload);
      if (!draft || draft.version !== payload.version) throw error();
    }
    const remember = () => {
      try {
        localStorage.setItem(key, JSON.stringify({ digest, time: Date.now() }));
      } catch {
        /* optional */
      }
    };
    try {
      const item = await operation(session, "create", payload);
      remember();
      return item;
    } catch (e) {
      if (!e.status || e.status >= 500) remember();
      throw e;
    }
  }
  return navigator.locks ? navigator.locks.request(key, send) : send();
}
