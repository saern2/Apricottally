// The acceptance checks from the plan, done the way a person would do them. Run `npm run build` first.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { createServer, type Server } from "node:http";
import sharp from "sharp";
import { code, password, person, secret } from "./helpers.mjs";

type Who = { id: string; email: string; name: string };
let owner: Who, editor: Who;
let admin: Page, editing: Page;
const base = "http://localhost:3000";

const enterCode = (page: Page, key: string) => typeCode(page, code(key));
async function firstSignIn(page: Page, who: Who) {
  await signInWith(page, who.email);
  await typeCode(page, await emailed(who.email));
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
}
async function typeCode(page: Page, digits: string) {
  await page.getByLabel("6-digit code").filter({ visible: true }).fill(digits); // The router keeps the last page, hidden.
  await page.getByRole("button", { name: "Continue" }).click();
}
/** The newest thing emailed to someone: a sign-in code or a link. Each is read once. */
async function emailed(to: string) {
  await expect.poll(() => sent.some((m) => m.to[0] === to)).toBe(true);
  const newest = sent.findLast((m) => m.to[0] === to)!;
  for (let i = sent.length - 1; i >= 0; i--) if (sent[i].to[0] === to) sent.splice(i, 1);
  return newest.text.match(/https?:\S+|\b\d{6}\b/)![0];
}
async function addApp(page: Page) {
  await page.getByRole("button", { name: "I have one" }).click();
  await page.getByText("Can’t scan it?").click();
  const key = (await page.locator("code").textContent())!;
  await enterCode(page, key);
  return key;
}
const signInWith = async (page: Page, email: string, at = base) => {
  await page.goto(at + "/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/mfa/);
};
const visitor = async (browser: Browser, path = "/") => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(base + path);
  return page;
};
const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
};
/** Stands in for the email service, so no real email is ever sent. */
const sent: { to: string[]; subject: string; text: string }[] = [];
let mailWorks = true, mailServer: Server;
const booking = (kind: string, payload: object, secretWord = process.env.CAL_WEBHOOK_SECRET!) => {
  const body = JSON.stringify({ triggerEvent: kind, payload });
  return fetch(base + "/api/booking", { method: "POST", body, headers: { "x-cal-signature-256": createHmac("sha256", secretWord).update(body).digest("hex") } });
};
const publicPages = ["/", "/property-management-bookkeeping", "/back-books-rescue", "/pricing", "/how-it-works", "/security", "/team", "/our-work", "/book"];
const legal = ["/privacy", "/terms", "/cookies", "/accessibility"];

test.describe.configure({ mode: "serial" });
test.afterAll(() => { mailServer.close(); });
test.beforeAll(async ({ browser }) => {
  mailServer = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => { if (mailWorks) sent.push(JSON.parse(body)); res.writeHead(mailWorks ? 200 : 500).end("{}"); });
  }).listen(4010, "127.0.0.1");
  await secret().from("rate_limits").delete().neq("key", "");
  [owner, editor] = await Promise.all([person("owner", "Olive Owner"), person("editor", "Eddie Editor")]);
  admin = await (await browser.newContext()).newPage();
  editing = await (await browser.newContext()).newPage();
});

test("a new site shows no prices, team, quotes or form until they are ready", async ({ browser }) => {
  const page = await visitor(browser);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Know whose money");
  await expect(page.locator("#pricing, #team, #clients, .stage, form")).toHaveCount(0);
  await expect(page.locator("header").getByRole("link", { name: "Pricing" })).toHaveCount(0);
  await expect(page.getByText("Booking opens soon")).toBeVisible();
  for (const path of [...legal, "/resources", "/resources/month-end-checklist", "/nothing-here"]) expect((await page.request.get(base + path)).status(), path).toBe(404);
  expect(await page.content()).not.toMatch(/placeholder|goes here|\$750 minimum/i);
});

test("no admin page opens before the second step", async () => {
  await admin.goto(base + "/admin/leads");
  await expect(admin).toHaveURL(/\/admin\/login/);
  await admin.getByLabel("Email").fill(owner.email);
  await admin.getByLabel("Password").fill(password);
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin).toHaveURL(/\/admin\/mfa/);
  for (const path of ["/admin", "/admin/leads", "/admin/settings", "/admin/content/team", "/admin/leads-export", "/admin/file?kind=pdf&path=x"]) {
    await admin.goto(base + path);
    await expect(admin, path).toHaveURL(/\/admin\/mfa/);
  }
  await admin.context().clearCookies();
  await firstSignIn(admin, owner);
  await firstSignIn(editing, editor);
});

test("sign-in cookies can't be read by scripts", async () => {
  const cookies = (await admin.context().cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((c) => c.httpOnly && c.secure)).toBe(true);
});

test("an editor can't open owner pages, even by address", async () => {
  for (const path of ["/admin/settings", "/admin/people", "/admin/history", "/admin/content/pricing/new"]) {
    await editing.goto(base + path);
    await expect(editing.getByText("could not be found"), path).toBeVisible();
  }
  expect((await editing.request.get(base + "/admin/leads-export")).status()).toBe(404);
  await editing.goto(base + "/admin/content/pricing");
  await expect(editing.getByText("Only owners can change prices.")).toBeVisible();
  await expect(editing.getByRole("button", { name: /Publish/ })).toHaveCount(0);
});

test("repeated wrong passwords are blocked", async ({ browser }) => {
  const page = await visitor(browser, "/admin/login");
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Email").fill("someone@example.test");
    await page.getByLabel("Password").fill("wrong password " + i);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").first()).toContainText(i < 5 ? "don’t match" : "Too many attempts");
    await page.goto(base + "/admin/login");
  }
});

test("a testimonial needs written permission before it can be published", async ({ browser }) => {
  await editing.goto(base + "/admin/content/testimonials/new");
  await editing.getByLabel("Quote").fill("They found it in a week.");
  await editing.getByLabel("Client name").fill("Dana Reed");
  await editing.getByLabel("Published: visible").check();
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editing.getByRole("alert").first()).toContainText("written permission");
  await expect(editing.getByLabel("Quote")).toHaveValue("They found it in a week.");
  await editing.getByLabel("We have this client’s written permission").check();
  await editing.getByLabel("Date permission was given").fill("2026-12-01");
  await editing.getByLabel("Proof of permission").setInputFiles({ name: "ok.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await save(editing);
  const page = await visitor(browser);
  await expect(page.locator("#clients")).toContainText("Dana Reed");
  expect(await page.content()).not.toContain("permission_file");
  await editing.getByRole("link", { name: "Dana Reed" }).click();
  const link = await editing.getByRole("link", { name: "Open current file" }).getAttribute("href");
  expect((await editing.request.get(base + link)).status()).toBe(200);
  expect(new URL((await page.request.get(base + link)).url()).pathname).toBe("/admin/login");
  await editing.goto(base + "/admin/content/testimonials");
  await editing.getByRole("button", { name: "Hide Dana Reed" }).click();
  await expect(editing.getByRole("button", { name: "Publish Dana Reed" })).toBeVisible();
  await page.reload();
  await expect(page.locator("#clients")).toHaveCount(0);
});

test("a 10 MB photo is saved small, and refused without a description", async ({ browser }) => {
  const noise = Buffer.alloc(3000 * 2200 * 3, 0).map(() => Math.random() * 60);
  const big = await sharp(noise, { raw: { width: 3000, height: 2200, channels: 3 } }).withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1" } }).jpeg({ quality: 100, chromaSubsampling: "4:4:4" }).toBuffer();
  expect(big.length).toBeGreaterThan(9_000_000);
  await editing.goto(base + "/admin/content/team/new");
  await editing.getByLabel("Name").fill("Ann First");
  await editing.getByLabel("Role").fill("Bookkeeper");
  await editing.getByLabel("Published: visible").check();
  await editing.getByLabel("Choose a picture").setInputFiles({ name: "p.jpg", mimeType: "image/jpeg", buffer: big });
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editing.getByText("Describe the picture in a few words")).toBeVisible();
  await editing.getByLabel("Describe the picture").fill("Ann at her desk");
  await save(editing);
  const img = (await visitor(browser)).getByAltText("Ann at her desk");
  const file = Buffer.from(await (await fetch((await img.getAttribute("src"))!)).arrayBuffer());
  const meta = await sharp(file).metadata();
  expect(meta.format).toBe("webp");
  expect(Math.max(meta.width!, meta.height!)).toBeLessThanOrEqual(2000);
  expect(meta.exif).toBeUndefined();
  expect(file.length).toBeLessThan(2_500_000);
});

test("a file that only pretends to be a picture is refused", async () => {
  await editing.goto(base + "/admin/content/team/new");
  await editing.getByLabel("Name").fill("Fake");
  await editing.getByLabel("Role").fill("Fake");
  await editing.getByLabel("Choose a picture").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await editing.getByLabel("Describe the picture").fill("Not a picture");
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editing.getByText("That file couldn’t be read")).toBeVisible();
});

test("reordering the team shows on the site without a redeploy", async ({ browser }) => {
  await editing.goto(base + "/admin/content/team/new");
  await editing.getByLabel("Name").fill("Bea Second");
  await editing.getByLabel("Role").fill("Senior reviewer");
  await editing.getByLabel("This person reviews").check();
  await editing.getByLabel("Published: visible").check();
  await save(editing);
  // Adding another starts empty, and reopening shows what was saved.
  await editing.getByRole("link", { name: "Add team member" }).click();
  await expect(editing.getByLabel("Name")).toHaveValue("");
  await editing.getByRole("link", { name: "Team" }).first().click();
  await editing.getByRole("link", { name: "Bea Second" }).click();
  await expect(editing.getByLabel("Published: visible")).toBeChecked();
  await expect(editing.getByLabel("This person reviews")).toBeChecked();
  await editing.getByRole("link", { name: "Team" }).first().click();
  const page = await visitor(browser);
  await expect(page.locator("#team h3")).toHaveText(["Ann First", "Bea Second"]);
  await editing.getByRole("button", { name: "Move Bea Second up" }).click();
  await expect(editing.locator("main li").first()).toContainText("Bea Second");
  await page.reload();
  await expect(page.locator("#team h3")).toHaveText(["Bea Second", "Ann First"]);
});

test("two people editing the same thing can't overwrite each other", async () => {
  await editing.goto(base + "/admin/content/team");
  await editing.getByRole("link", { name: "Ann First" }).click();
  await expect(editing.getByLabel("Role")).toBeVisible();
  await admin.goto(editing.url());
  await admin.getByLabel("Role").fill("Lead bookkeeper");
  await save(admin);
  await editing.getByLabel("Role").fill("Old idea");
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editing.getByRole("alert").first()).toContainText("Someone else changed this");
});

test("a price shows only after approval, and changes everywhere at once", async ({ browser }) => {
  await admin.goto(base + "/admin/content/pricing");
  await admin.getByRole("button", { name: "Publish Monthly bookkeeping" }).click();
  await expect(admin.getByText("the team has approved it")).toBeVisible();
  await admin.getByRole("link", { name: "Monthly bookkeeping" }).click();
  await admin.getByLabel("The team has approved").check();
  await admin.getByLabel("Published: visible").check();
  await save(admin);
  const page = await visitor(browser);
  await expect(page.locator(".sum")).toHaveText("$1,260 to $1,800");
  await page.locator("#doors").fill("70");
  await expect(page.locator(".sum")).toHaveText("$750");
  await admin.getByRole("link", { name: "Monthly bookkeeping" }).click();
  await expect(admin.getByLabel("Published: visible")).toBeChecked();
  await admin.getByLabel("Price from").fill("8");
  await expect(admin.getByLabel("The team has approved")).not.toBeChecked();
  await admin.getByLabel("The team has approved").check();
  await save(admin);
  await page.reload();
  await expect(page.locator(".sum")).toHaveText("$1,440 to $1,800");
  await expect(page.locator(".card", { hasText: "Monthly bookkeeping" })).toContainText("From $8 a door, $750 minimum");
});

test("the form opens only with a responsible party, then a lead arrives, is worked and exported", async ({ browser }) => {
  await admin.goto(base + "/admin/settings");
  await admin.getByLabel("Accept leads").check();
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("First name who is responsible")).toBeVisible();
  await admin.getByLabel("Who is responsible").fill("Test Company LLC");
  await admin.getByLabel("Send new leads to").fill("leads@example.test");
  await admin.getByLabel("Booking calendar address").fill("https://cal.com/example");
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("First approve the legal pages below")).toBeVisible();
  const draft = await admin.context().newPage();
  await draft.goto(base + "/admin/legal/privacy");
  await expect(draft.getByText("Draft for a lawyer to check")).toBeVisible();
  await expect(draft.getByText("This website is run by")).toBeVisible();
  await admin.getByLabel("The legal pages are checked").check();
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Saved. The site is up to date.")).toBeVisible();

  const page = await visitor(browser);
  expect(await page.content()).not.toContain("leads@example.test");
  await page.getByRole("button", { name: "Request my health check" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByLabel("Your name")).toBeFocused();
  await page.getByLabel("Your name").fill('=HYPERLINK("http://bad","x")');
  await page.getByLabel("Work email").fill("lee@example.test");
  await page.locator("form").getByLabel("Doors you manage").fill("140");
  await page.getByRole("button", { name: "Request my health check" }).click();
  await expect(page.getByText("We have your details")).toBeVisible();
  const time = (await page.getByRole("link", { name: "Pick a time" }).getAttribute("href"))!;
  expect(time).toMatch(/^https:\/\/cal\.com\/example\?name=.*email=lee%40example\.test/);
  const id = new URL(time).searchParams.get("metadata[lead]")!;
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ to: ["leads@example.test"], subject: expect.stringContaining("140 doors") });
  expect(sent[0].text).toContain(`/admin/leads/${id}`);

  // Step two is optional and adds to the same lead.
  await page.getByLabel("How many months behind").fill("lots");
  await page.getByRole("button", { name: "Add these details" }).click();
  await expect(page.getByText("Enter a number, or leave it empty.")).toBeVisible();
  await page.getByLabel("How many months behind").fill("6");
  await page.getByLabel("State").selectOption("Oregon");
  await page.getByLabel("Company").fill("Lee Homes");
  await page.getByRole("button", { name: "Add these details" }).click();
  await expect(page.getByRole("button", { name: "Add these details" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pick a time" })).toBeVisible();
  const { data: saved } = await secret().from("leads").select("company, state, months_behind, step, alert, source_page").eq("id", id).single();
  expect(saved).toMatchObject({ company: "Lee Homes", state: "Oregon", months_behind: 6, step: 2, source_page: "/" });
  await expect.poll(() => sent.length).toBe(2);

  await editing.goto(base + "/admin/leads");
  await editing.getByRole("link", { name: /HYPERLINK/ }).click();
  await editing.getByRole("button", { name: "Mark as Contacted" }).click();
  await expect(editing.getByText("Status changed: new to contacted")).toBeVisible();
  await editing.getByLabel("Add a note").fill("Called, wants a quote");
  await editing.getByRole("button", { name: "Save note" }).click();
  await expect(editing.locator("ol")).toContainText("Called, wants a quote");
  await expect(editing.getByRole("button", { name: "Delete" })).toHaveCount(0);

  const csv = await (await admin.request.get(base + "/admin/leads-export")).text();
  expect(csv).toContain(`"'=HYPERLINK(""http://bad"",""x"")"`);
  expect(csv).toContain('"contacted"');
});

test("a booked, moved and cancelled call lands on the right lead, once each", async () => {
  const lead = async () => (await secret().from("leads").select("id, status, booking_id, booking_at").eq("email", "lee@example.test")).data!;
  const [{ id }] = await lead();
  const at = "2027-01-12T17:00:00.000Z";
  const call = { uid: "one", startTime: at, attendees: [{ email: "other@example.test", name: "Lee" }], metadata: { lead: id } };
  expect((await booking("BOOKING_CREATED", call, "wrong secret")).status).toBe(401);
  expect((await booking("BOOKING_CREATED", call)).status).toBe(200);
  expect((await booking("BOOKING_CREATED", call)).status).toBe(200); // Sent twice by the calendar.
  expect(await lead()).toEqual([{ id, status: "booked", booking_id: "one", booking_at: "2027-01-12T17:00:00+00:00" }]);
  expect(sent.filter((m) => m.subject.startsWith("Call booked"))).toHaveLength(1);
  await editing.goto(`${base}/admin/leads/${id}`);
  await expect(editing.getByText("Call booked for Jan 12, 2027, 12:00 PM ET")).toHaveCount(1);
  await booking("BOOKING_RESCHEDULED", { ...call, uid: "two", rescheduleUid: "one", startTime: "2027-01-13T17:00:00.000Z", metadata: null });
  expect((await lead())[0]).toMatchObject({ booking_id: "two", booking_at: "2027-01-13T17:00:00+00:00" });
  await booking("BOOKING_CANCELLED", { ...call, uid: "one" }); // An old booking can't cancel the new one.
  expect((await lead())[0].booking_at).not.toBeNull();
  await booking("BOOKING_CANCELLED", { ...call, uid: "two" });
  expect((await lead())[0].booking_at).toBeNull();
  await booking("BOOKING_CREATED", { uid: "direct", startTime: at, attendees: [{ email: "new@example.test", name: "Nell" }] });
  expect((await secret().from("leads").select("name, source_page").eq("email", "new@example.test")).data).toEqual([{ name: "Nell", source_page: "calendar" }]);
});

test("a lead survives a failed email, and the team is told", async ({ browser }) => {
  mailWorks = false;
  const page = await visitor(browser, "/book");
  await page.getByLabel("Your name").fill("Mo Quiet");
  await page.getByLabel("Work email").fill("mo@example.test");
  await page.getByLabel("Doors you manage").fill("200");
  await page.getByRole("button", { name: "Request my health check" }).click();
  await expect(page.getByText("We have your details")).toBeVisible();
  await expect.poll(async () => (await secret().from("leads").select("alert").eq("email", "mo@example.test").single()).data!.alert).toBe("failed");
  mailWorks = true;
  await editing.goto(base + "/admin");
  await editing.getByRole("link", { name: "See it" }).click();
  await editing.getByRole("link", { name: "Mo Quiet" }).click();
  await editing.getByRole("button", { name: "I’ve seen it" }).click();
  await expect(editing.getByRole("button", { name: "I’ve seen it" })).toHaveCount(0);
});

test("a bot that fills the hidden field is ignored, and floods are stopped", async ({ browser }) => {
  const count = async () => (await secret().from("leads").select("*", { count: "exact", head: true })).count!;
  const before = await count();
  const page = await visitor(browser, "/book");
  const fill = async (n: number) => {
    await page.goto(base + "/book");
    await page.getByLabel("Your name").fill("Flood " + n);
    await page.getByLabel("Work email").fill("flood@example.test");
    await page.getByLabel("Doors you manage").fill("100");
  };
  await fill(0);
  await page.locator("[name=website]").evaluate((e: HTMLInputElement) => { e.value = "http://spam"; });
  await page.getByRole("button", { name: "Request my health check" }).click();
  await expect(page.getByText("We have your details")).toBeVisible();
  expect(await count()).toBe(before);
  await secret().from("rate_limits").delete().like("key", "lead:%");
  for (let i = 1; i <= 6; i++) {
    await fill(i);
    await page.getByRole("button", { name: "Request my health check" }).click();
    await expect(page.getByText(i < 6 ? "We have your details" : "several requests from you already")).toBeVisible();
  }
  expect(await count()).toBe(before + 5);
});

test("a published guide opens, its PDF downloads, and the download is counted once", async ({ browser }) => {
  await editing.goto(base + "/admin/content/resources");
  await editing.getByRole("link", { name: "Seven checks before you close the month" }).click();
  await editing.getByLabel("PDF download").setInputFiles({ name: "checks.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 checklist") });
  await editing.getByLabel("Published: visible").check();
  await save(editing);
  const page = await visitor(browser, "/resources");
  await page.getByRole("link", { name: "Seven checks" }).click();
  await expect(page.getByRole("heading", { name: "3. Look for owners below zero" })).toBeVisible();
  const href = (await page.getByRole("link", { name: "Download the PDF" }).getAttribute("href"))!;
  for (let i = 0; i < 2; i++) {
    const file = await page.request.get(base + href);
    expect(await file.text()).toContain("checklist");
    expect(file.headers()["content-disposition"]).toContain("attachment");
  }
  const { data } = await secret().from("resources").select("downloads").eq("slug", "month-end-checklist").single();
  expect(data!.downloads).toBe(1);
  expect((await page.request.get(base + "/resources/1099-threshold-2026")).status()).toBe(404); // Still a draft.
});

test("every link works, every page is complete, and the sitemap lists only live pages", async ({ browser }) => {
  const page = await visitor(browser);
  const map = await (await page.request.get(base + "/sitemap.xml")).text();
  const listed = [...map.matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname);
  expect(listed.sort()).toEqual([...publicPages, ...legal, "/resources", "/resources/month-end-checklist"].sort());
  const links = new Set<string>(), titles = new Set<string>(), problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  for (const path of listed) {
    await page.goto(base + path);
    const facts = await page.evaluate(() => ({
      h1: document.querySelectorAll("h1").length, title: document.title,
      about: document.querySelector<HTMLMetaElement>("meta[name=description]")?.content ?? "",
      canonical: document.querySelector<HTMLLinkElement>("link[rel=canonical]")?.href ?? "",
      image: document.querySelector<HTMLMetaElement>("meta[property='og:image']")?.content ?? "",
      schema: [...document.querySelectorAll("script[type='application/ld+json']")].map((s) => JSON.parse(s.textContent!)["@type"]),
      links: [...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href),
      text: document.body.innerText,
    }));
    expect(facts.h1, path).toBe(1);
    expect(facts.about.length, path).toBeGreaterThan(40);
    expect(new URL(facts.canonical).pathname, path).toBe(path);
    expect(facts.image, path).toContain("/img/share.jpg");
    expect(facts.schema.length, path).toBeGreaterThan(0);
    expect(facts.text, path).not.toMatch(/\b(US registered|US[- ]based|SOC 2|CPA reviewed|certified|lorem|TBD|undefined|null|NaN)\b/i);
    titles.add(facts.title);
    facts.links.filter((l) => l.startsWith(base)).forEach((l) => links.add(l));
  }
  expect(titles.size).toBe(listed.length);
  for (const l of links) {
    if (l.endsWith("/download")) continue;
    const res = await page.request.get(l);
    expect(res.status(), l).toBe(200);
    const id = new URL(l).hash.slice(1);
    if (id) expect(await res.text(), l).toContain(`id="${id}"`);
  }
  expect(problems).toEqual([]);
});

test("the booking button stays in reach on a phone until the form shows", async ({ browser }) => {
  const page = await visitor(browser, "/pricing");
  await page.setViewportSize({ width: 390, height: 800 });
  const bar = page.locator(".stick .btn");
  await expect(bar).toBeHidden();
  await page.evaluate(() => scrollTo(0, 900));
  await expect(bar).toBeVisible();
  await bar.click();
  await expect(page.getByLabel("Your name")).toBeInViewport();
  await expect(bar).toBeHidden();
});

test("someone can be invited, set a password, add a second step, and reset it later", async ({ browser }) => {
  const email = `new-${Date.now()}@example.test`;
  await admin.goto(base + "/admin/people");
  await admin.getByLabel("Name").fill("Nia New");
  await admin.getByLabel("Email").fill(email);
  await admin.getByRole("button", { name: "Make invite link" }).click();
  const first = await admin.getByRole("textbox", { name: "Invite link" }).inputValue();
  expect(first).toMatch(/^http:\/\/localhost:3000\/auth\/confirm\?token_hash=[^&]+&type=invite$/);

  // A new link for someone still waiting replaces the first one.
  await admin.reload();
  const row = admin.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText("Hasn’t joined yet");
  await row.getByRole("button", { name: "Get invite link" }).click();
  const link = await row.getByRole("textbox", { name: "Invite link" }).inputValue();
  expect(link).not.toBe(first);
  await admin.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await row.getByRole("button", { name: "Copy link" }).click();
  await expect(row.getByRole("status")).toHaveText("Copied.");
  expect(await admin.evaluate(() => navigator.clipboard.readText())).toBe(link);
  expect((await new AxeBuilder({ page: admin }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
  if (process.env.SHOTS) await admin.screenshot({ path: `${process.env.SHOTS}/people.png`, fullPage: true });
  const old = await visitor(browser, first.replace("http://localhost:3000", ""));
  await old.getByRole("button", { name: "Choose my password" }).click();
  await expect(old.getByRole("alert").first()).toContainText("expired or was already used");

  const page = await visitor(browser, link.replace("http://localhost:3000", ""));
  await page.getByRole("button", { name: "Choose my password" }).click();
  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Same password again").fill("short");
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Same password again").fill(password);
  await page.getByRole("button", { name: "Save password" }).click();
  await typeCode(page, await emailed(email));
  await expect(page.getByRole("heading", { name: "Hello, Nia" })).toBeVisible();
  await admin.reload();
  await expect(admin.getByRole("listitem").filter({ hasText: email })).not.toContainText("Hasn’t joined yet");
  await expect(admin.getByRole("button", { name: "Get invite link: Nia New" })).toHaveCount(0);

  const again = await visitor(browser, link.replace("http://localhost:3000", ""));
  await again.getByRole("button", { name: "Choose my password" }).click();
  await expect(again.getByRole("alert").first()).toContainText("expired or was already used");

  await again.goto(base + "/admin/forgot");
  await again.getByLabel("Email").fill(email);
  await again.getByRole("button", { name: "Send me a link" }).click();
  await expect(again.getByRole("status")).toContainText("a link is on its way");
  await again.goto(await emailed(email));
  await again.getByRole("button", { name: "Choose my password" }).click();
  await again.getByLabel("New password").fill(password + " 2");
  await again.getByLabel("Same password again").fill(password + " 2");
  await again.getByRole("button", { name: "Save password" }).click();
  await typeCode(again, await emailed(email));
  await expect(again.getByRole("heading", { name: "Hello, Nia" })).toBeVisible();

  await admin.getByRole("button", { name: "Switch off: Nia New" }).click();
  await expect(admin.getByRole("button", { name: "Switch on: Nia New" })).toBeVisible();
  await again.goto(base + "/admin/leads");
  await expect(again.getByText("This account is switched off")).toBeVisible();
});

test("the emailed code: wrong, replaced, late and right", async ({ browser }) => {
  const who = await person("editor", "Cody Code");
  const page = await visitor(browser);
  mailWorks = false;
  await signInWith(page, who.email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByRole("alert").first()).toContainText("couldn’t be sent");
  mailWorks = true;
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText("We sent a 6-digit code")).toBeVisible();
  const first = await emailed(who.email);
  await page.getByRole("button", { name: "Send a new code" }).click();
  await expect(page.getByText("Only the newest one works")).toBeVisible();
  const second = await emailed(who.email);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/code.png` });
  await typeCode(page, first === second ? "000000" : first);
  await expect(page.getByText("That code didn’t work")).toBeVisible();
  await page.goto(base + "/admin/leads");
  await expect(page).toHaveURL(/\/admin\/mfa/);
  await typeCode(page, second);
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
});

test("an authenticator app is optional, works as a backup, and guards the password", async ({ browser }) => {
  const who = await person("editor", "Appy App");
  const page = await visitor(browser);
  await firstSignIn(page, who);
  await page.getByRole("link", { name: "Password and sign-in" }).click();
  const key = await addApp(page);
  await expect(page.getByRole("button", { name: "Remove authenticator app" })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/security.png`, fullPage: true });

  // Signing in: the app instead of the email.
  const other = await visitor(browser);
  await signInWith(other, who.email);
  await expect(other.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await other.getByRole("link", { name: "Use your authenticator app instead" }).click();
  await expect(other.getByRole("heading", { name: "Enter your app’s code" })).toBeVisible();
  await enterCode(other, key);
  await expect(other.getByRole("heading", { name: /Hello/ })).toBeVisible();

  // Signing in by email code works too, but changing the password asks for the app.
  const third = await visitor(browser);
  await signInWith(third, who.email);
  await typeCode(third, await emailed(who.email));
  await expect(third.getByRole("heading", { name: /Hello/ })).toBeVisible();
  await third.goto(base + "/admin/new-password");
  await expect(third.getByRole("heading", { name: "Enter your app’s code" })).toBeVisible();

  // A reset link can't get round the app either.
  const reset = await visitor(browser, "/admin/forgot");
  await reset.getByLabel("Email").fill(who.email);
  await reset.getByRole("button", { name: "Send me a link" }).click();
  await reset.goto(await emailed(who.email));
  await reset.getByRole("button", { name: "Choose my password" }).click();
  await expect(reset).toHaveURL(/\/admin\/mfa/);
  for (const path of ["/admin/new-password", "/admin", "/admin/mfa"]) {
    await reset.goto(base + path);
    await expect(reset.getByRole("heading", { name: "Enter your app’s code" }), path).toBeVisible();
    await expect(reset.getByText("Use an email code instead")).toHaveCount(0);
  }

  await page.getByRole("button", { name: "Remove authenticator app" }).click();
  await page.getByRole("button", { name: "Remove it" }).click();
  await expect(page.getByRole("button", { name: "I have one" })).toBeVisible(); // Still signed in, and can add one again.
  expect((await secret().from("approved_apps").select("factor_id").eq("user_id", who.id)).data).toEqual([]);
});

test("without an email service, the authenticator app is the second step and nobody is locked out", async ({ browser }) => {
  const at = "http://localhost:3001";
  const server = spawn("npx", ["next", "start", "-p", "3001"], { env: { ...process.env, RESEND_API_KEY: "" }, detached: true, stdio: "ignore" });
  try {
    await expect.poll(() => fetch(at + "/api/health").then((r) => r.status, () => 0), { timeout: 20_000 }).toBe(200);
    const who = await person("editor", "Olly Offline");
    const page = await visitor(browser);
    await signInWith(page, who.email, at);
    const key = await addApp(page);
    await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
    await page.goto(at + "/admin/security");
    await expect(page.getByText("This starts once the site’s email service is connected")).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove authenticator app" })).toHaveCount(0);
    const back = await visitor(browser);
    await signInWith(back, who.email, at);
    await expect(back.getByText("email code instead")).toHaveCount(0);
    await enterCode(back, key);
    await expect(back.getByRole("heading", { name: /Hello/ })).toBeVisible();
  } finally {
    process.kill(-server.pid!);
  }
});

test("emptying a section removes it and its menu link", async ({ browser }) => {
  await secret().from("faqs").update({ status: "hidden" }).eq("status", "published").neq("question", "Do I have to change software?");
  await editing.goto(base + "/admin/content/questions");
  await editing.getByRole("button", { name: "Hide Do I have to change software?" }).click();
  await expect(editing.getByRole("button", { name: "Publish Do I have to change software?" })).toBeVisible();
  const page = await visitor(browser);
  await expect(page.locator("#questions")).toHaveCount(0);
  await expect(page.locator("header").getByRole("link", { name: "Questions" })).toHaveCount(0);
  await secret().from("faqs").update({ status: "published" }).eq("status", "hidden").neq("question", "Do I have to change software?");
  await editing.getByRole("button", { name: "Publish Do I have to change software?" }).click();
  await expect(editing.getByRole("button", { name: "Hide Do I have to change software?" })).toBeVisible();
});

test("every screen passes the accessibility scan and fits a small phone", async ({ browser }) => {
  test.setTimeout(150_000);
  const check = async (page: Page, path: string) => {
    await page.goto(base + path);
    await page.locator("h1").first().waitFor();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${path}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path + " width").toBeLessThanOrEqual(360);
    await page.setViewportSize({ width: 1280, height: 900 });
  };
  const lead = (await secret().from("leads").select("id").limit(1).single()).data!.id;
  for (const path of ["/admin", "/admin/leads", `/admin/leads/${lead}`, "/admin/content/team", "/admin/content/team/new", "/admin/content/pricing", "/admin/content/pricing/new", "/admin/settings", "/admin/people", "/admin/history", "/admin/security"]) await check(admin, path);
  const page = await visitor(browser);
  for (const path of [...publicPages, ...legal, "/resources", "/resources/month-end-checklist", "/nothing-here", "/admin/login", "/admin/forgot"]) await check(page, path);
  await signInWith(page, editor.email);
  await check(page, "/admin/mfa");
});

test("the opening scene plays, and visitors who can't or don't want to see it get the picture", async ({ browser }) => {
  const art = "/img/scene/";
  const open = async (options: object, before?: (page: Page) => Promise<unknown>) => {
    const page = await (await browser.newContext(options)).newPage(), files: string[] = [];
    page.on("request", (r) => files.push(new URL(r.url()).pathname));
    await before?.(page);
    await page.goto(base, { waitUntil: "load" });
    return { page, files, shown: () => page.locator(".scene img").first().evaluate((i: HTMLImageElement) => new URL(i.currentSrc).pathname) };
  };
  for (const [size, view] of [[{ width: 1280, height: 900 }, "wide"], [{ width: 390, height: 664 }, "tall"]] as const) {
    const { page, files, shown } = await open({ viewport: size });
    expect(await shown()).toBe(`${art}${view}-empty.webp`);
    if (view === "tall") {
      await page.waitForLoadState("networkidle");
      await expect(page.locator(".scene canvas"), "waits until it is on screen").toHaveCSS("opacity", "0");
      await page.mouse.wheel(0, 450);
    }
    await expect(page.locator(".scene canvas")).toHaveCSS("opacity", "1");
    expect(files.filter((f) => f.startsWith(art)).sort()).toEqual([`-empty.webp`, `-ledger.webp`, `-parts.webp`, `.json`].map((f) => art + view + f));
  }
  const calm = await open({ reducedMotion: "reduce" });
  expect(await calm.shown()).toBe("/img/hero-wide.webp");
  expect(calm.files.some((f) => f.startsWith(art))).toBe(false);
  await expect(calm.page.locator(".scene canvas")).toHaveCSS("opacity", "0");
  const broken = await open({}, (page) => page.route("**/*-parts.webp", (r) => r.abort()));
  await expect.poll(broken.shown).toBe("/img/hero-wide.webp");
  const plain = await open({ javaScriptEnabled: false });
  expect(plain.files).toContain("/img/hero-wide.webp");
});
