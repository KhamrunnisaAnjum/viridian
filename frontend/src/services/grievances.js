import { available, request } from "./extensions";
import { api, fieldsOf } from "./api";
import { encodeReport, decodeReport, pages, liveRef } from "./contracts";
import { issues } from "../data/demo";
export const demoAvailable = false;
export const isDemo = () => false;
export const statuses = [
  "Submitted",
  "Acknowledged",
  "Assigned",
  "In Progress",
  "Resolution Pending Verification",
  "Resolved",
  "Closed",
  "Reopened",
  "Rejected",
];
export const verification = statuses[4];
export function date(value) {
  return value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
}
function positive(value, fallback) {
  return Number.isSafeInteger(Number(value)) && Number(value) > 0
    ? Number(value)
    : fallback;
}
export const limits = {
  count: positive(import.meta.env.VITE_EVIDENCE_MAX_FILES, 5),
  mb: positive(import.meta.env.VITE_EVIDENCE_MAX_MB, 10),
};
export const validRef = (value) => /^[A-Z0-9][A-Z0-9-]{2,79}$/.test(value);
export class IssueError extends Error {}
export const message = (error) =>
  error instanceof IssueError
    ? error.message
    : "Couldn’t save or retrieve the information. Check your connection and browser storage, then try again.";

// No AI or public lookup routes are mounted in this backend revision.
export const connected = (op) =>
  [
    "create",
    "edit",
    "get",
    "delete",
    "list",
    "upload",
    "categories",
    "download",
    "remove",
  ].includes(op);
async function remote(op, input = {}, options = {}) {
  const { signal, progress } = options;
  const root = "grievances/";
  const id = Number(input.id);
  const item = root + id + "/";
  const attachment = item + "attachments/" + Number(input.remoteId) + "/";
  try {
    if (["confirm", "reopen", "feedback"].includes(op)) {
      if (!available(op))
        throw new IssueError("Service unavailable. No changes were sent.");
      return decodeReport(await request(op, input, options));
    }
    if (op === "page") {
      const data = (
        await api.get(root, {
          params: { page: input.page, page_size: 10, search:input.query, category:input.category, status:input.status?.toUpperCase().replaceAll(" ","_"), ordering:input.sort === "old" ? "created_at" : "-created_at" },
          signal,
        })
      ).data;
      return { count: data.count, results: data.results.map(decodeReport) };
    }
    if (op === "categories")
      return (await api.get(root + "categories/", { signal })).data;
    if (op === "list")
      return (
        await pages(
          async (page) =>
            (await api.get(root, { params: { page, page_size: 50 }, signal }))
              .data,
        )
      ).map(decodeReport);
    if (op === "create")
      return decodeReport(
        (await api.post(root, encodeReport(input), { signal })).data,
      );
    if (!Number.isSafeInteger(id) || id < 1)
      throw new IssueError("Invalid complaint identifier.");
    if (op === "edit")
      return decodeReport(
        (await api.patch(item, encodeReport(input), { signal })).data,
      );
    if (op === "get")
      return decodeReport((await api.get(item, { signal })).data);
    if (op === "delete") {
      await api.delete(item, { signal });
      return true;
    }
    if (op === "upload") {
      const form = new FormData();
      form.append("file", input.file);
      return (
        await api.post(item + "attachments/", form, {
          signal,
          onUploadProgress: (e) => {
            if (e.total) progress?.(Math.round((e.loaded * 100) / e.total));
          },
        })
      ).data;
    }
    if (op === "download")
      return (
        await api.get(attachment + "file/", { signal, responseType: "blob" })
      ).data;
    if (op === "remove") {
      await api.delete(attachment, { signal });
      return true;
    }
    throw new IssueError(
      "This action is unavailable with the current service.",
    );
  } catch (e) {
    if (e instanceof IssueError) throw e;
    const status = e.response?.status;
    const fields = fieldsOf(e);
    const err = new IssueError(
      {
        401: "Sign in again to continue.",
        403: "You do not have permission for this action.",
        404: "Complaint or attachment unavailable.",
        409:
          fields.detail ||
          "This complaint has changed. Refresh before continuing.",
      }[status] ||
        (status === 400
          ? Object.values(fields).join(" ")
          : op === "create"
            ? "Submission could not be confirmed. Check My complaints before trying again."
            : "Could not complete the request. Check your connection and try again."),
    );
    err.status = status === 200 || status === 201 ? undefined : status;
    err.fields = fields;
    throw err;
  }
}
export async function operation(session, op, input = {}, options) {
  if (session?.demo) throw new IssueError("Demo reporting is unavailable.");
  if (session?.role !== "citizen")
    throw new IssueError("Sign in as a citizen to continue.");
  return remote(op, input, options);
}
// Live references resolve only against the backend’s ownership-filtered list.
// Public sample results below do not expose private complaint details.
export async function track(reference, session) {
  if (liveRef.test(reference)) {
    if (session?.role !== "citizen" || session.demo)
      throw new IssueError(
        "Sign in with the citizen account that submitted this complaint.",
      );
    const item = (await operation(session, "page", {page:1, query:reference})).results.find(
      (r) => r.reference === reference,
    );
    if (!item) return null;
    const {
      id,
      title,
      reference: ref,
      category,
      status,
      created,
      updated,
    } = item;
    return {
      id,
      title,
      reference: ref,
      category,
      status,
      created,
      updated,
      history: item.history,
      expected: item.expected,
      own: true,
    };
  }
  const sample = issues.find((i) => i.id === reference);
  if (sample)
    return {
      reference,
      category: sample.category,
      status:
        sample.status === "Reported"
          ? "Submitted"
          : sample.status === "In progress"
            ? "In Progress"
            : sample.status,
      sample: true,
      title: sample.title,
      area: sample.area,
    };
  let record;
  if (connected("track")) record = await remote("track", { reference });
  if (!record) return null;
  const {
    category,
    status,
    created,
    department,
    priority,
    expected,
    publicUpdates,
    publicResolution,
    publicEvidence,
  } = record;
  return {
    reference,
    category,
    status,
    created,
    department,
    priority,
    expected,
    demo: reference.startsWith("VIR-DEMO-"),
    history: publicUpdates?.map(({ status, at, note }) => ({
      status,
      at,
      note,
    })),
    resolution: publicResolution,
    comparison: publicEvidence,
  };
}
const placeCache = new Map();
let lastSearch = 0;
export async function geocode(query, signal) {
  const url = import.meta.env.VITE_GEOCODER_URL;
  if (!url)
    throw new IssueError(
      "Address search is not connected. Enter the address below or select a point on the map.",
    );
  const provider = new URL(url);
  if (provider.protocol !== "https:" && provider.hostname !== "localhost")
    throw new IssueError("Search requires a secure provider.");
  provider.searchParams.set("format", "jsonv2");
  provider.searchParams.set("q", query);
  provider.searchParams.set("addressdetails", "1");
  provider.searchParams.set("limit", "5");
  const key = provider.href;
  const cached = placeCache.get(key);
  if (cached) return cached;
  const now = Date.now();
  if (now - lastSearch < 1100) throw new IssueError("Wait a moment before another search.");
  lastSearch = now;
  const res = await fetch(provider, {
    signal,
    referrerPolicy: "origin",
    credentials: "omit",
  });
  if (!res.ok)
    throw new IssueError("Search failed. Enter the address manually.");
  const result = await res.json();
  if (placeCache.size >= 30) placeCache.delete(placeCache.keys().next().value);
  placeCache.set(key, result);
  return result;
}
