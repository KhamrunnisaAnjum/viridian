import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import process from "node:process";
import { mkdir } from "node:fs/promises";

const { QA_RUN:run, QA_PASSWORD:secret } = process.env;
if (!run || !secret || process.env.DJANGO_PROXY_TARGET!=="http://127.0.0.1:8184")
  throw Error("Set isolated QA variables and loopback proxy first.");
const server=await preview({preview:{host:"127.0.0.1",port:4295,strictPort:true,open:false}});
const base="http://127.0.0.1:4295";
const browser=await chromium.launch({channel:"msedge"});
const dir="qa-output/integration";
await mkdir(dir,{recursive:true});
let current;
const pages=[];
const email=role=>role+run+"@example.invalid";
async function open(){
  const p=await browser.newPage({viewport:{width:1440,height:960}});
  pages.push(p);
  p.setDefaultTimeout(11000);
  p.on("pageerror",()=>console.error("Page exception"));
  p.on("response",r=>{if(r.url().includes("/api/v1/")&&r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)});
  return p;
}
const go=async(p,path)=>{current=p;await p.goto(base+path)};
const wait=(p,s)=>p.locator(s).first().waitFor({state:"visible"});
const fill=(p,k,v)=>p.locator("#"+k).fill(v);
const btn=(p,name)=>p.getByRole("button",{name,exact:true}).first().click();
const confirm=async(p,name)=>{await btn(p,name);await btn(p,"Confirm")};
async function sign(p,role){
  await go(p,"/signin");
  await fill(p,"email",email(role));
  await fill(p,"password",secret);
  await p.locator(".auth-submit").click();
  await p.waitForURL("**/"+role+"/dashboard*");
  console.log(role,"signed in");
}
async function shots(p,name){
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:width===390?844:960});
    await p.waitForTimeout(600);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" overflow "+width);
    await p.screenshot({path:dir+"/"+name+"-"+width+".jpg",quality:85,fullPage:true});
  }
  await p.setViewportSize({width:1440,height:960});
}
try{
 const c=await open();
 await go(c,"/register");
 await fill(c,"fullName","Sample Resident");
 await fill(c,"email",email("citizen"));
 await fill(c,"password",secret);
 await fill(c,"confirm",secret);
 await c.locator("[name=agreement]").check();
 await c.locator(".auth-submit").click();
 await c.getByText("Registration accepted.",{exact:false}).waitFor();
 await sign(c,"citizen");
 await go(c,"/report");
 await c.locator("#category").selectOption({label:"Roads"});
 const title="Crossing repair "+run;
 await fill(c,"title",title);
 await fill(c,"description","A large gap in the road next to the library crossing.");
 const next=()=>c.locator(".cw-buttons [type=submit]").click();
 await next();
 await c.locator("input[type=file]").first().setInputFiles("src/assets/images/damaged.webp");
 await wait(c,".file-list img");
 await next();
 for(const [k,v] of Object.entries({street:"Library Road",state:"Karnataka",city:"Mysuru",lat:"12.3052",lng:"76.6552"}))await fill(c,k,v);
 await next();
 await c.locator("input[type=checkbox]").check();
 await next();
 await wait(c,".slip strong");
 const ref=await c.locator(".slip strong").innerText();
 assert.match(ref,/^CIV-\d{8}-[A-F0-9]{32}$/);
 console.log("Receipt",ref);
 await go(c,"/citizen/dashboard");
 await wait(c,".ch-row");
 await c.reload(); await wait(c,".ch-row");
 await shots(c,"citizen");
 const a=await open(); await sign(a,"admin");
 await a.getByText(title,{exact:true}).first().waitFor();
 await shots(a,"admin");
 await go(a,"/admin/dashboard?view=departments");
 await a.locator("[name=name]").fill("Streets "+run);
 await a.locator("[name=description]").fill("Street repairs");
 await a.locator("aside .ds-primary").first().click();await btn(a,"Confirm");
 await a.getByText("Streets "+run,{exact:true}).first().waitFor();
 await go(a,"/admin/dashboard?view=queue");
 await a.locator(".ds-line").filter({hasText:title}).click();
 await a.locator("[name=assigneeId]").selectOption({label:"Officer "+run});
 await a.locator("[name=departmentId]").selectOption({label:"Streets "+run});
 await confirm(a,"Assign officer");
 await a.getByText(/Officer assigned/).first().waitFor();
 console.log("Assigned");
 const o=await open(); await sign(o,"officer");
 await o.locator(".ds-line").filter({hasText:title}).click();
 await o.getByText(ref,{exact:false}).first().waitFor();
 await shots(o,"officer");
 await o.locator("figure button").first().click();
 await o.getByText("Download evidence").waitFor();
 await o.locator("[name=status]").selectOption("In Progress");
 await o.locator("[name=note]").fill("Inspection underway");
 await confirm(o,"Update progress");
 await o.getByText("Inspection underway").first().waitFor();
 await go(c,"/track");
 await fill(c,"refId",ref);await c.locator(".cw-track button[type=submit]").click();
 await c.getByText("In Progress",{exact:false}).first().waitFor();
 console.log("Tracked progress");
 current=o;
 await btn(o,"Resolution");
 await o.locator("[name=note]").fill("Crossing restored");
 await confirm(o,"Submit resolution");
 await o.getByText("Crossing restored",{exact:false}).first().waitFor();
 await go(c,"/account?view=notifications");
 await wait(c,"article .ds-primary");
 await Promise.all([c.waitForResponse(r=>r.url().includes("mark_read")&&r.ok()),btn(c,"Mark as read")]);
 await c.getByText("View complaint").first().click();
 await c.getByText(/Resolution notes.*Crossing restored/).waitFor();
 await c.reload();
 await c.getByText(/Resolution notes.*Crossing restored/).waitFor();
 await shots(c,"resolved");
 await go(a,"/admin/dashboard?view=audit");
 await a.getByText("Crossing restored",{exact:false}).first().waitFor();
 await go(a,"/admin/dashboard?view=reports");
 await wait(a,".leaflet-container");
 await shots(a,"reports");
 await go(a,"/admin/dashboard?view=queue");
 await a.getByLabel("Search complaints").fill(ref);
 await a.locator(".ds-line").filter({hasText:title}).waitFor();
 await a.getByLabel("Filter by status").selectOption("Resolved");
 await a.locator(".ds-line").filter({hasText:title}).waitFor();
 await shots(a,"filtered");
 console.log("PASS real cross-role resolution");
} catch(err){
 if(current) {
   console.log(new URL(current.url()).pathname,(await current.locator("body").innerText()).slice(-600));
   await current.screenshot({path:dir+"/failure.jpg"});
 }
 throw err;
} finally {
 await browser.close();await server.close();
}
