export const town = {
  name: "Bhatkal, Karnataka",
  center: [13.981, 74.558],
  zoom: 14,
};
export const categories = [
  "Roads and Potholes",
  "Garbage and Sanitation",
  "Water Leakage",
  "Streetlights",
  "Drainage",
  "Public Infrastructure",
  "Environmental Issues",
  "Other Issues",
];
export const statuses = ["Reported", "In progress", "Resolved"];
export const issues = [
  ["Damaged Road", "Main Road", 0, 1, 13.979, 74.555],
  ["Waste Collection", "Nawayath Colony", 1, 0, 13.989, 74.561],
  ["Streetlight Repair", "Station Road", 3, 2, 13.978, 74.565, 3],
  ["Leaking water main", "Ranginkatta", 2, 1, 13.985, 74.554],
  ["Blocked storm drain", "Sultan Street", 4, 2, 13.975, 74.551, 4],
  ["Broken bus shelter bench", "Bus Stand Road", 5, 0, 13.982, 74.56],
  ["Fallen tree across footpath", "Jali Road", 6, 2, 13.987, 74.548, 1],
  ["Missing street sign", "Azad Nagar", 7, 2, 13.98, 74.548, 6],
  ["Missed bin pickup", "Main Road", 1, 1, 13.983, 74.557],
  ["Pothole near crossing", "Station Road", 0, 2, 13.976, 74.56, 2],
].map(([title, area, category, status, lat, lng, days], i) => ({
  id: "VIR-" + (1001 + i),
  title,
  area,
  category: categories[category],
  status: statuses[status],
  position: [lat, lng],
  days,
}));
