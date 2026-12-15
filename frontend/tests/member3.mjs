import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
const folder = "qa-output/member3";
mkdirSync(folder, { recursive: true });
const cases = [
  "Broken pavement by the library",
  "Water leak at Market Street",
  "Overflowing bin at station",
  "Damaged park bench",
  "Blocked street drain",
].map((title, i) => ({
  id: i + 1,
  title,
  reference: "CIV-20261214-" + String(i + 1).padStart(32, "0"),
  area: ["West End", "Old Town", "Central", "East Park", "Market"][i],
  category: ["Roads", "Water", "Sanitation", "Parks", "Drainage"][i],
  status: ["Submitted", "In Progress", "Resolved", "Assigned", "Rejected"][i],
  priority: i === 0 ? "High" : "Normal",
  department: "Public works",
  description:
    "The footpath has a gap beside the entrance. Please inspect the surface and restore safe access.",
  location: { street: "Library Road, West End", lat: 12.97, lng: 77.59 },
  created: "2026-12-13T10:00:00Z",
  transitions: ["Acknowledged", "In Progress"],
  escalated: i === 0,
  escalations: ["Escalate", "Close"],
  permissions: [
    "assignOfficer",
    "assignWorker",
    "review",
    "transition",
    "remark",
    "resolve",
    "escalate",
    "start",
    "complete",
    "progress",
  ],
  files: [{ id: 1, name: "Street photo" }],
}));
const staff = [
  {
    id: 1,
    name: "Taylor Example",
    status: "Active",
    email: "test@example.invalid",
    openCount: 2,
    department: "Public works",
  },
];
const fixtures = {
  queue: cases,
  assigned: cases.slice(1),
  tasks: cases.map((c, i) => ({
    ...c,
    status: [
      "To visit",
      "In progress",
      "Pending verification",
      "Returned",
      "Complete",
    ][i],
  })),
  departments: [{ id: 1, name: "Public works", code: "PW", status: "Active" }],
  users: staff,
  officers: staff,
  workers: staff,
  audit: [
    { id: 1, actor: "Administrator", action: "Assigned", at: cases[0].created },
  ],
  notifications: [
    {
      id: 1,
      title: "Status changed",
      kind: "updates",
      message: "Check your complaint.",
    },
  ],
};
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, open: false, hmr: false },
  plugins: [
    {
      name: "isolated-browser-fixtures",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("services/extensions.js"))
          return (
            "const sample=" +
            JSON.stringify(fixtures) +
            ";" +
            code.replace(
              "Object.freeze(realProviders)",
              `Object.freeze({...Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,async()=>v])),...Object.fromEntries(['read','assignOfficer','assignWorker','remark','resolve','review','transition','departments.save','departments.deactivate','escalate','start','complete','progress'].map(k=>[k,async input=>{if(!input.id&&!input.name)throw Error();return {}}])),workPhoto:async (data,options)=>{options.progress(50);return {id:123}}})`,
            )
          );
        if (id.endsWith("services/authService.js"))
          return code.replace(
            'OFFICER:"officer"',
            'OFFICER:"officer",FIELD_WORKER:"field-worker"',
          );
      },
    },
  ],
});
await server.listen();
const base = server.resolvedUrls.local[0].slice(0, -1);
const b = await chromium.launch({ channel: "msedge" });
let current;
try {
  for (const width of [1440, 390]) {
    const p = (current = await b.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: "reduce",
      hasTouch: width === 390,
    }));
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("Failed to load"))
        console.log(m.text().slice(0, 240));
    });
    p.setDefaultTimeout(7000);
    p.setDefaultNavigationTimeout(30000);
    p.on("pageerror", (e) => {
      console.log("ERROR", e.message);
      errors.push(e);
    });
    let role = "CITIZEN",
      creates = 0,
      uploads = 0;
    const user = () => ({
      id: 23,
      name: "Asha Example",
      role,
      email: "test@example.invalid",
    });
    const row = (c) => ({
      id: c.id,
      reference_number: c.reference,
      title: c.title,
      category: { id: 1, name: c.category },
      description: c.description,
      location: c.location.street,
      created_at: c.created,
      updated_at: c.created,
      status: c.status.replace(" ", "_").toUpperCase(),
      attachments: [],
    });
    await p.route("**/*", async (r) => {
      const u = new URL(r.request().url()),
        path = u.pathname,
        method = r.request().method();
      if (u.origin !== base) return r.abort();
      if (!path.startsWith("/api/")) return r.continue();
      const send = (json, status = 200) => r.fulfill({ json, status });
      if (path.endsWith("/login/"))
        return send({ user: user(), access: "fixture", refresh: "fixture" });
      if (path.endsWith("/me/")) return send(user());
      if (path.endsWith("/categories/"))
        return send([{ id: 1, name: "Roads" }]);
      if (path.endsWith("/grievances/")) {
        if (method === "POST") {
          creates++;
          return send(row(cases[0]), 201);
        }
        return send({
          results: cases.slice(0, 3).map(row),
          count: 3,
          next: null,
        });
      }
      if (path.endsWith("/attachments/")) {
        uploads++;
        return uploads === 1 ? send({}, 503) : send({ id: 1 }, 201);
      }
      if (path.endsWith("/grievances/1/")) return send(row(cases[0]));
      return send({}, 404);
    });
    const l = (s) => p.locator(s),
      btn = (name) => p.getByRole("button", { name, exact: true }).click(),
      show = (s) => l(s).first().waitFor({ state: "visible" }),
      fill = (n, v) => l("#" + n).fill(v);
    const goto = async (path) => {
      await p.goto(base + path);
      await show("h1");
    };
    const check = async (label) => {
      const over = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (over > 1) throw Error("overflow " + label + " " + over);
      assert.equal(errors.length, 0);
    };
    const shot = async (name) => {
      await p.evaluate(() => document.fonts.ready);
      await check(name);
      const img = await p.screenshot({
        path: folder + "/" + name + "-" + width + ".png",
      });
      await sharp(img)
        .resize({ width: Math.min(width, 780) })
        .jpeg()
        .toFile(folder + "/" + name + "-" + width + ".jpg");
    };
    await goto("/admin/dashboard");
    await show("#email");
    assert(!(await l(".demo-roles").count()));
    for (const path of [
      "forgot-password",
      "reset-password",
      "verify-email",
      "resend-verification",
      "register",
    ]) {
      await goto("/" + path);
      await check(path);
      if (path === "forgot-password") {
        await l(".auth-submit").click();
        await show(".auth-error");
        await fill("email", "test@example.invalid");
        await l(".auth-submit").click();
        await show("p.auth-error");
      }
    }
    await goto("/reset-password?token=example");
    await fill("password", "examplepassword");
    await fill("confirm", "different");
    await l(".auth-submit").click();
    await show(".auth-error");
    await goto("/");
    await l('main a[href="/report"]:visible').first().click();
    await show("#category");
    await l("#category").selectOption({ label: "Roads" });
    await fill("title","Damaged crossing");
    await fill("description","Uneven road surface near the crossing.");
    await btn("Sign in to continue");
    await show("#email");
    await l('a[href^="/register"]').first().click();
    await show("#fullName");
    await l('a[href^="/signin"]').first().click();
    await show("#email");
    await fill("email", "test@example.invalid");
    await fill("password", "fixture");
    await l(".auth-submit").click();
    await show(".cw-buttons");
    assert.equal(new URL(p.url()).pathname, "/report");
    await btn("Back");
    await show("#title");
    assert.equal(await l("#title").inputValue(),"Damaged crossing");
    assert.equal(await l("#category").inputValue(),"Roads");
    assert.equal(await l("#description").inputValue(),"Uneven road surface near the crossing.");
    await l('a[href="/citizen/dashboard"]').first().click();
    await btn("Leave");
    await show(".ch-row");
    await p.reload();
    await show(".ch-row");
    await shot("citizen");
    await goto("/officer/dashboard");
    await show(".ch-row");
    await p.goto(base + "/citizen/complaints/999");
    await show(".cw-error");
    await goto("/citizen/complaints");
    await show(".cw-list");
    await l("input[type=search]").fill("zzz");
    await p.getByText(/No matching complaints/).waitFor();
    await goto("/report");
    await show("#category");
    await l("#category").selectOption({ label: "Roads" });
    await fill("title", "Surface damage");
    await fill("description", "A large gap beside the crossing.");
    p.once("dialog", (d) => d.accept());
    await btn("Save draft on this device");
    await show("text=Draft saved in this browser only.");
    await goto("/citizen/dashboard");
    await l(".ch-drafts a").click();
    await show("#category");
    assert.equal(await l("#title").inputValue(), "Surface damage");
    const next = () => l(".cw-buttons [type=submit]").click();
    await next();
    await l("input[type=file]")
      .first()
      .setInputFiles("src/assets/images/damaged.webp");
    await show(".file-list img");
    await next();
    await fill("street", "Library Road");
    await next();
    await show(".cw-error");
    await fill("state", "Karnataka");
    await fill("city", "Mysuru");
    await next();
    await l("input[type=checkbox]").check();
    await next();
    await btn("Retry");
    await show("text=Evidence updated.");
    await show(".slip svg rect");
    await p.waitForTimeout(1600);
    await shot("receipt");
    assert.equal(await l(".slip strong").innerText(), cases[0].reference);
    assert((await p.pdf()).length > 1000);
    assert.equal(creates, 1);
    assert.equal(uploads, 2);
    await l('a[href^="/track?"]').click();
    await show("#outcome a");
    await l("#outcome a").click();
    await show(".cw-controls");
    await l('a[href="/report/success"]').click();
    await show(".slip strong");
    await btn("Replay printing");
    await l('a[href="/citizen/complaints/1"]').click();
    await show(".cw-controls");
    await btn("Delete complaint");
    await btn("Cancel");
    await goto("/report");
    await show("#category");
    await l("#category").selectOption({ label: "Roads" });
    await fill("title", "Surface damage");
    await fill("description", "A large gap beside the crossing.");
    await next();
    await next();
    await fill("street", "Library Road");
    await fill("state", "Karnataka");
    await fill("city", "Mysuru");
    await next();
    await l("input[type=checkbox]").check();
    await next();
    await show(".cw-error");
    assert.equal(creates, 1);
    const visit = async (k) => {
      if (width === 390 && !(await l("#ds-nav").isVisible())) await btn("Menu");
      await l('#ds-nav a[href$="?view=' + k + '"]').click();
      await show("main h1");
      await check(k);
    };
    await goto("/account?view=reports");
    await show(".ds-reports article");
    const download = p.waitForEvent("download");
    await btn("Download CSV");
    assert.equal((await download).suggestedFilename(), "viridian-reports.csv");
    await check("reports");
    assert((await p.pdf({ format: "A4" })).length > 1000);
    await visit("settings");
    await l("[name=current]").fill("exampleCurrent");
    await l("[name=password]").fill("exampleCurrent");
    await l("[name=confirm]").fill("different");
    await btn("Change password");
    await show("text=The passwords must match.");
    await btn("Save preferences");
    await show("text=Preferences saved");
    assert.equal(await l('a[href*="view=assistant"]').count(), 0);
    await visit("notifications");
    await show("article");
    await btn("Mark as read");
    await show("article");
    console.log(width, "citizen PASS");
    for (const [r, path] of [
      ["ADMIN", "admin"],
      ["OFFICER", "officer"],
      ["FIELD_WORKER", "field-worker"],
    ]) {
      role = r;
      await goto("/" + path + "/dashboard");
      if (r === "ADMIN") {
        await show(".sky-recent strong");
        await shot("overview");
        await btn("In progress");
        await l(".sky-recent>a").first().click();
      }
      await show(".ds-line");
      await shot(path);
      await l(".ds-line").first().click();
      if (r === "FIELD_WORKER") await shot("task-detail");
      await l("summary").first().click();
      await show(".leaflet-container");
      assert.match(
        await l('.ds-location a[href*="directions"]').getAttribute("href"),
        /directions/,
      );
      await l("summary").first().click();
      if (r !== "FIELD_WORKER") {
        await l("input[type=search]").fill("none-found");
        await show("text=No complaint selected");
        assert.equal(await l("aside form").count(), 0);
        await btn("Clear filters");
        await l('select[aria-label="Filter by status"]').selectOption(
          "Resolved",
        );
        await show("aside h2");
        assert.match(await l("aside h2").innerText(), /Overflowing/);
        await btn("Clear filters");
        for (const k of r === "ADMIN"
          ? ["Status", "Remarks", "Escalation", "Assignment"]
          : ["Progress", "Remarks", "Evidence", "Resolution", "Assignment"]) {
          await btn(k);
          await check(k);
        }
        await l("[name=assigneeId]").selectOption("1");
        await l(".ds-primary").first().click();
        await show("dialog");
        await btn("Cancel");
        await l(".ds-primary").first().click();
        await btn("Confirm");
        await show(".ds-line");
      }
      if (r === "OFFICER") {
        await btn("Evidence");
        await l("[name=fileId]").selectOption("1");
        await l("[name=decision]").selectOption("Request correction");
        await l("[name=note]").fill("Clearer photo needed");
        await btn("Submit evidence review");
        await btn("Confirm");
        await show(".ds-line");
        await btn("Resolution");
        await l("[name=fileId]").selectOption("1");
        await l("[name=note]").fill("Work reviewed");
        await btn("Submit resolution");
        await btn("Cancel");
      }
      if (r === "ADMIN") {
        await btn("Remarks");
        await l("[name=note]").fill("Check location");
        await btn("Add administrative remark");
        await btn("Confirm");
        await show(".ds-line");
        await btn("Status");
        await l("[name=status]").selectOption("Acknowledged");
        await l("[name=note]").fill("Reviewed");
        await btn("Change status");
        await btn("Cancel");
        await visit("departments");
        await show(".ds-line");
        await l("[name=name]").fill("Water");
        await l("[name=description]").fill("Water services");
        await l(".ds-primary").first().click();
        await btn("Confirm");
        await show(".ds-line");
        for (const k of ["departments", "users", "officers", "workers"]) {
          await visit(k);
          await show(".ds-line");
          await l(".ds-line").first().click();
          await show("aside h2");
          await check(k);
          if (k === "departments") {
            await btn("Deactivate department");
            await btn("Cancel");
          }
          await l("input[type=search]").fill("no-record");
          await show("text=No matching records.");
          await l("input[type=search]").fill("");
          await show(".ds-line");
        }
        for (const k of [
          "escalations",
          "audit",
          "analytics",
          "reports",
          "settings",
        ]) {
          await visit(k);
          if (k === "analytics") {
            await show(".recharts-wrapper");
            await shot("analytics");
          }
          await check(k);
        }
      }
      if (r === "FIELD_WORKER") {
        await btn("Start work");
        await btn("Cancel");
        await l("input[type=file]")
          .first()
          .setInputFiles("src/assets/images/damaged.webp");
        await btn("Upload photo");
        await show("text=Photo uploaded");
        await l("input[type=file]")
          .last()
          .setInputFiles("src/assets/images/damaged.webp");
        await btn("Upload photo");
        await l("textarea[name=note]").first().fill("Working");
        await btn("Save progress");
        await btn("Cancel");
        await l("textarea[name=note]").last().fill("Surface restored");
        await btn("Submit for verification");
        await btn("Confirm");
        await visit("history");
        await show(".ds-line");
      }
      console.log(width, r, "PASS");
    }
    await p.close();
  }
} catch (e) {
  console.log(
    e.message,
    current?.url(),
    await current
      ?.locator("body")
      .innerText()
      .then((s) => s.slice(0, 500)),
  );
  throw e;
} finally {
  await b.close();
  await server.close();
}
