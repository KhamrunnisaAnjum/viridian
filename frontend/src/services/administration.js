import { api } from "./api";
import { labels, pages } from "./contracts";

const admin = "administration/";
const root = admin + "grievances/";
const unit = admin + "departments/";
const code = (label) => Object.keys(labels).find(k => labels[k] === label);
const get = async (url, { signal }, params) => (await api.get(url, { signal, params })).data;

function record(row, officer = false) {
  const active = !["RESOLVED", "REJECTED"].includes(row.status);
  const transitions = (officer ? ["IN_PROGRESS"] : Object.keys(labels).filter(k => k !== "SUBMITTED"))
    .filter(k => k !== row.status).map(k => labels[k]);
  return {
    id: row.id, title: row.title, reference: row.reference_number,
    description: row.description, category: row.category_name, created: row.created_at,
    area: row.location, location: { street: row.location, lat: row.latitude, lng: row.longitude },
    department: row.department_name, departmentId: row.department,
    officer: row.officer_name || (row.assigned_officer ? "#" + row.assigned_officer : ""),
    status: labels[row.status], transitions,
    permissions: !active ? [] : officer
      ? [...(transitions.length ? ["transition"] : []), "resolve"]
      : ["assignOfficer", "transition"],
    files: row.attachments.map(a => ({id:a.id, name:a.original_filename})),
  };
}

async function all(_, options) {
  const rows = await pages(page => get(root, options, {page, page_size:50}));
  return rows.map(row => record(row));
}

async function queuePage({page, q, filters, area, group, officer, focus}, options) {
  if (focus && /^\d+$/.test(focus)) {
    const row = await get(root + focus + "/", options);
    return {count:1, rows:[record(row, officer)]};
  }
  const data = await get(root, options, {
    page, page_size:10, search:q.trim(), status:code(filters.status),
    category:filters.category || undefined, area:area.trim(), group
  });
  return { count:data.count, rows:data.results.map(row => record(row, officer)) };
}

function events(rows) {
  return rows.map(h => ({
    id:h.id, reference:h.reference_number, actor:h.updated_by_name, at:h.created_at,
    action:labels[h.new_status], from:labels[h.previous_status], to:labels[h.new_status],
    note:[h.remarks,h.resolution_notes].filter(Boolean).join(" · ")
  }));
}

function update({id, status, note}) {
  const next = code(status);
  return api.patch(root + id + "/update_status/", {
    status:next, ...(next === "RESOLVED" ? {resolution_notes:note} : {remarks:note})
  });
}

export const realProviders = {
  queue:all, queuePage,
  history: async ({id},options) => events(await get(root + id + "/history/", options)),
  audit: async (_,options) => {
    const rows = await pages(page => get(root, options, {page, page_size:50, include_history:1}));
    return rows.flatMap(row => events(row.activity).map(h => ({...h,reference:row.reference_number})))
      .sort((a,b) => Date.parse(b.at)-Date.parse(a.at));
  },
  categories: (_, options) => get("grievances/categories/", options),
  stats: (_, options) => get(admin + "dashboard/stats/", options),
  officers: async (_, options) => (await get(admin+"dashboard/",options)).officers
    .map(person=>({...person,status:"Active"})),
  departments: async (_,options) => (await get(unit,options))
    .map(d=>({...d,status:d.is_active?"Active":"Inactive"})),
  "departments.save": ({id,name,description}) => id
    ? api.patch(unit+id+"/",{name,description}) : api.post(unit,{name,description}),
  "departments.deactivate": ({id}) => api.delete(unit+id+"/"),
  "departments.activate": ({id}) => api.patch(unit+id+"/",{is_active:true}),
  assignOfficer: ({id,assigneeId,departmentId}) => api.patch(root+id+"/assign/",{
    ...(assigneeId ? {assigned_officer:assigneeId} : {}),
    ...(departmentId ? {department:departmentId} : {})
  }),
  transition:update, resolve: input=>update({...input,status:"Resolved"}),
  evidence: async ({id,fileId},{signal}) => (await api.get(
    "grievances/"+id+"/attachments/"+fileId+"/file/", {responseType:"blob",signal}
  )).data,
  notifications: async (_,options) => (await get("notifications/",options)).map(n=>({
    id:n.id,title:"Complaint update",message:n.message,read:n.is_read,
    kind:"updates",grievance:n.grievance
  })),
  read: ({id}) => api.patch("notifications/"+id+"/mark_read/",{}),
};
