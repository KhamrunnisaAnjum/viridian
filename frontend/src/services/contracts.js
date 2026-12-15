export const labels = {
  SUBMITTED: "Submitted",
  ACKNOWLEDGED: "Acknowledged",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  REJECTED: "Rejected",
};
export const liveRef = /^CIV-\d{8}-[0-9A-F]{32}$/;
export function matchCategory(name, options) {
  const alias = {
    "Roads and Potholes": "Roads",
    "Water Leakage": "Water",
    "Garbage and Sanitation": "Sanitation",
    "Other Issues": "Other",
  };
  return (
    options.find((c) => c.name === name) ||
    options.find((c) => c.name === alias[name])
  );
}
export function formatLocation(loc) {
  return (
    [loc.street, loc.landmark, loc.ward, loc.city, loc.state, loc.pin]
      .map((v) => v?.trim())
      .filter(Boolean)
      .join(", ") ||
    (loc.lat && loc.lng ? "Map pin " + loc.lat + ", " + loc.lng : "")
  );
}
export function encodeReport(input) {
  const { title, description, categoryId, location } = input;
  const place = formatLocation(location);
  const coords = [location.lat, location.lng].map((x) =>
    String(x ?? "").trim(),
  );
  if (
    !title.trim() ||
    title.trim().length > 200 ||
    !description.trim() ||
    !Number.isInteger(categoryId) ||
    !place ||
    place.length > 255
  )
    throw Error("Invalid grievance fields");
  if (
    coords.some(Boolean) &&
    !coords.every(
      (x, i) => x && Number.isFinite(+x) && Math.abs(+x) <= (i ? 180 : 90),
    )
  )
    throw Error("Invalid coordinates");
  return {
    title: title.trim(),
    description: description.trim(),
    category_id: categoryId,
    location: place,
    latitude: coords[0] ? Number(coords[0]).toFixed(6) : null,
    longitude: coords[1] ? Number(coords[1]).toFixed(6) : null,
  };
}
export function decodeReport(row) {
  if (
    !Number.isInteger(row.id) ||
    !row.reference_number ||
    !row.category?.name ||
    !row.created_at ||
    !row.status
  )
    throw Error("Invalid grievance response");
  return {
    id: row.id,
    reference: row.reference_number,
    title: row.title,
    description: row.description,
    category: row.category.name,
    categoryId: row.category.id,
    location: {
      street: row.location,
      lat: String(row.latitude ?? ""),
      lng: String(row.longitude ?? ""),
    },
    created: row.created_at,
    updated: row.updated_at,
    status: labels[row.status] || row.status,
    version: row.version,
    history: row.history?.map(h => ({...h, status:labels[h.status] || h.status})),
    resolution: row.resolution,
    feedback: row.feedback,
    department: row.department,
    priority: row.priority,
    expected: row.due_at,
    permissions: [
      ...(row.status === "SUBMITTED" ? ["edit", "delete"] : []),
      ...(row.permissions || []).filter((p) =>
        ["confirm", "reopen", "feedback"].includes(p),
      ),
    ],
    files: row.attachments.map((a) => ({
      id: a.id,
      remoteId: a.id,
      reportId: row.id,
      name: a.original_filename,
      size: a.size_bytes,
      type: a.content_type,
    })),
  };
}
export async function pages(fetchPage) {
  const rows = new Map();
  for (let page = 1; ; page++) {
    const data = await fetchPage(page);
    if (!Array.isArray(data.results) || !Number.isInteger(data.count))
      throw Error("Invalid page");
    for (const item of data.results) rows.set(item.id, item);
    if (!data.next) {
      if (rows.size !== data.count) throw Error("List changed during loading");
      return [...rows.values()];
    }
    if (!data.results.length || page >= data.count)
      throw Error("Invalid next page");
  }
}
