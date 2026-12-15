import { IssueError } from "./grievances";
function transaction(owner, op, input) {
  return new Promise((resolve, reject) => {
    const fail = () =>
      reject(
        new IssueError(
          "Draft unavailable. Check browser storage and try again.",
        ),
      );
    const db = indexedDB.open("viridian-personal-drafts", 1);
    db.onupgradeneeded = () =>
      db.result
        .createObjectStore("drafts", { keyPath: ["owner", "id"] })
        .createIndex("owner", "owner");
    db.onerror = fail;
    db.onsuccess = () => {
      const connection = db.result;
      const tx = connection.transaction(
        "drafts",
        op === "get" || op === "list" ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("drafts");
      let result;
      tx.onabort = fail;
      tx.oncomplete = () => resolve(result);
      connection.close();
      if (op === "list") {
        const query = store.index("owner").getAll(owner);
        query.onsuccess = () => {
          result = query.result;
        };
        return;
      }
      const key = [owner, input.id],
        lookup = store.get(key);
      lookup.onsuccess = () => {
        const old = lookup.result;
        if (op === "get") {
          result = old;
          return;
        }
        if (op === "delete") {
          if (old?.version !== input.version) {
            tx.abort();
            return;
          }
          store.delete(key);
          result = true;
          return;
        }
        if (old?.version !== input.version) {
          tx.abort();
          return;
        }
        const { title, description, category, files, location, step } = input;
        result = {
          id: input.id,
          owner,
          title,
          description,
          category,
          files,
          location,
          step,
          updated: new Date().toISOString(),
          draft: true,
          status: "Draft",
          permissions: ["resume", "delete"],
          version: (old?.version || 0) + 1,
        };
        try {
          store.put(result);
        } catch {
          tx.abort();
        }
      };
    };
  });
}
export function drafts(session, op, input = {}) {
  if (!session?.id || session.role !== "citizen")
    throw new IssueError("Sign in to access your drafts.");
  return transaction(session.id, op, input);
}
