// The acceptance checks from the plan, done the way a person would do them. Run `npm run build` first.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { code, password, person, secret } from "./helpers.mjs";

type Who = { id: string; email: string; name: string };
let owner: Who, editor: Who;
let admin: Page, editing: Page;
const base = "http://localhost:3000";
const secrets: Record<string, string> = {};

async function enterCode(page: Page, key: string) {
  await page.getByLabel("6-digit code").fill(code(key));
  await page.getByRole("button", { name: "Continue" }).click();
}
async function firstSignIn(page: Page, who: Who) {
  await page.goto(base + "/admin");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "I have one" }).click();
  await page.getByText("Can’t scan it?").click();
  secrets[who.email] = (await page.locator("code").textContent())!;
  await enterCode(page, secrets[who.email]);
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
}
const visitor = async (browser: Browser, path = "/") => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(base + path);
  return page;
};
const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
};
async function mail(to: string) {
  for (let i = 0; i < 30; i++) {
    const { messages } = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    if (messages.length) {
      const m = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${messages[0].ID}`)).json();
      await fetch("http://127.0.0.1:54324/api/v1/messages", { method: "DELETE", body: JSON.stringify({ IDs: [messages[0].ID] }) });
      return (m.HTML as string).match(/href="([^"]+)"/)![1].replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("No email arrived");
}

test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ browser }) => {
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
  await expect(page.getByRole("link", { name: "Pick a time" })).toHaveAttribute("href", "https://cal.com/example");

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

test("someone can be invited, set a password, add a second step, and reset it later", async ({ browser }) => {
  const email = `new-${Date.now()}@example.test`;
  await admin.goto(base + "/admin/people");
  await admin.getByLabel("Name").fill("Nia New");
  await admin.getByLabel("Email").fill(email);
  await admin.getByRole("button", { name: "Send invite" }).click();
  await expect(admin.getByText(`Invite sent to ${email}`)).toBeVisible();

  const link = await mail(email);
  const page = await visitor(browser, link.replace("http://localhost:3000", ""));
  await page.getByRole("button", { name: "Choose my password" }).click();
  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Same password again").fill("short");
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Same password again").fill(password);
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByRole("button", { name: "I have one" }).click();
  await page.getByText("Can’t scan it?").click();
  const key = (await page.locator("code").textContent())!;
  await enterCode(page, key);
  await expect(page.getByRole("heading", { name: "Hello, Nia" })).toBeVisible();

  const again = await visitor(browser, link.replace("http://localhost:3000", ""));
  await again.getByRole("button", { name: "Choose my password" }).click();
  await expect(again.getByRole("alert").first()).toContainText("expired or was already used");

  await again.goto(base + "/admin/forgot");
  await again.getByLabel("Email").fill(email);
  await again.getByRole("button", { name: "Send me a link" }).click();
  await expect(again.getByRole("status")).toContainText("a link is on its way");
  await again.goto(await mail(email));
  await again.getByRole("button", { name: "Choose my password" }).click();
  // Email alone isn't enough: the authenticator app is still needed.
  await expect(again).toHaveURL(/\/admin\/mfa/);

  await admin.getByRole("button", { name: "Switch off: Nia New" }).click();
  await expect(admin.getByRole("button", { name: "Switch on: Nia New" })).toBeVisible();
  await page.goto(base + "/admin/leads");
  await expect(page.getByText("This account is switched off")).toBeVisible();
});

test("emptying a section removes it and its menu link", async ({ browser }) => {
  await secret().from("faqs").update({ status: "hidden" }).eq("status", "published").neq("question", "Do I have to change software?");
  await editing.goto(base + "/admin/content/questions");
  await editing.getByRole("button", { name: "Hide Do I have to change software?" }).click();
  await expect(editing.getByRole("button", { name: "Publish Do I have to change software?" })).toBeVisible();
  const page = await visitor(browser);
  await expect(page.locator("#questions")).toHaveCount(0);
  await expect(page.locator("header").getByRole("link", { name: "Questions" })).toHaveCount(0);
  await secret().from("faqs").update({ status: "published" }).eq("page", "home");
  await editing.getByRole("button", { name: "Publish Do I have to change software?" }).click();
  await expect(editing.getByRole("button", { name: "Hide Do I have to change software?" })).toBeVisible();
});

test("every screen passes the accessibility scan and fits a small phone", async ({ browser }) => {
  test.setTimeout(90_000);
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
  for (const path of ["/admin", "/admin/leads", `/admin/leads/${lead}`, "/admin/content/team", "/admin/content/team/new", "/admin/content/pricing", "/admin/content/pricing/new", "/admin/settings", "/admin/people", "/admin/history"]) await check(admin, path);
  const page = await visitor(browser);
  for (const path of ["/", "/admin/login", "/admin/forgot"]) await check(page, path);
});
