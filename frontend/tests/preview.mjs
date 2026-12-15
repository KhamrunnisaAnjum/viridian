import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
const folder = "qa-output/member3";
mkdirSync(folder, { recursive: true });
for (const name of readdirSync("dist/assets").filter((x) =>
  x.endsWith(".js"),
)) {
  const text = readFileSync("dist/assets/" + name, "utf8");
  for (const word of [
    "SAMPLE-2401",
    "Explore demo accounts",
    "Taylor Example",
    "Asha Example",
    "Test profile",
  ])
    assert(!text.includes(word), word);
}
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, open: false },
});
const origin = server.resolvedUrls.local[0].slice(0, -1);
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
      reducedMotion: "reduce",
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 120,
      downloadThroughput: 200000,
      uploadThroughput: 90000,
    });
    await page.addInitScript(() => {
      window.cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (!e.hadRecentInput) window.cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(origin + "/signin");
    await page.waitForSelector("#email");
    await page.evaluate(() => document.fonts.ready);
    console.log(
      "cold signin",
      width,
      "layout shifts",
      await page.evaluate(() => window.cls),
    );
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
    await page.evaluate(() =>
      sessionStorage.setItem("viridian.demoRole", "admin"),
    );
    await page.goto(origin + "/");
    await page.locator('a[href="/report"]:visible').first().click();
    await page.waitForSelector("#category");
    assert.equal(new URL(page.url()).pathname, "/report");
    await page.selectOption("#category", { label:"Roads" });
    await page.fill("#title","Damaged crossing");
    await page.fill("#description","Uneven road surface near the crossing.");
    await page.click(".cw-buttons [type=submit]");
    await page.waitForSelector("#email");
    assert.equal(new URL(page.url()).searchParams.get("next"),"/report");
    await page.goBack();
    await page.waitForSelector("#title");
    assert.equal(await page.inputValue("#title"), "Damaged crossing");
    for (const path of [
      "admin/dashboard",
      "officer/dashboard",
      "field-worker/dashboard",
      "citizen/dashboard",
      "account",
      "report?edit=1",
      "report?draft=1",
      "report/success",
    ]) {
      await page.goto(origin + "/" + path);
      await page.waitForSelector("#email");
      assert.equal(new URL(page.url()).pathname, "/signin");
      assert.equal(await page.locator(".demo-roles").count(), 0);
    }
    for (const path of [
      "forgot-password",
      "reset-password",
      "verify-email",
      "resend-verification",
      "signin",
      "register",
    ]) {
      await page.goto(origin + "/" + path);
      await page.waitForSelector("h1");
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      );
      await page.screenshot({
        path: folder + "/" + path + "-" + width + ".png",
      });
    }
    await page.goto(origin + "/track");
    await page.fill("#refId", "bad");
    await page.click(".cw-track button");
    await page.waitForSelector("#outcome .cw-error");
    await page.fill("#refId", "CIV-20261214-" + "A".repeat(32));
    await page.click(".cw-track button");
    await page.waitForSelector('#outcome a[href*="signin"]');
    await page.fill("#refId", "");
    assert.equal(await page.locator('#outcome a[href*="signin"]').count(), 0);
    assert.deepEqual(errors, []);
    console.log("production guards, recovery and tracking passed", width);
    await page.close();
  }
  for (const path of ["accounts/me/", "grievances/categories/"]) {
    const r = await fetch(origin + "/api/v1/" + path, { redirect: "manual" });
    console.log("anonymous API", path, r.status, r.headers.get("content-type"));
    assert.equal(r.status, 401);
  }
} finally {
  await browser.close();
  await server.close();
}
