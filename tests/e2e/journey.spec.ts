import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import hero from "../../src/product/hero.json" with { type: "json" };
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, quietLink, signIn, signUp } from "./helpers";

const pic = (n: string) => path.join("src/product/sample", `${n}.jpg`);
// The browser here has the same time zone as the test, and the app takes its day from the browser.
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return new Intl.DateTimeFormat("en-CA").format(d); };
const errorsOn = (page: Page) => { const all: string[] = []; page.on("pageerror", (e) => all.push(e.message)); page.on("console", (m) => { if (m.type() === "error") all.push(m.text()); }); return all; };
async function addHome(page: Page, state = "Pennsylvania") {
  await page.goto("/app/moveouts/new");
  await page.getByLabel("Address of the rental").fill("5 Example Pine Road");
  await page.getByLabel("State").selectOption({ label: state });
  await page.getByLabel("Tenant's name").fill("Sam Example");
  await page.getByLabel("Mailing address they gave").fill("9 Example Road, Sampleton");
  await page.getByLabel("Day they gave it").fill(day(-5));
  await page.getByLabel("Lease or tenancy ended").fill(day(-5));
  await page.getByLabel("Keys back, home empty").fill(day(-5));
  await page.getByLabel("Deposit you hold").fill("1,000");
  await page.getByLabel("Day it was paid").fill(day(-400));
}

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

test("a landlord settles a deposit, and the tenant answers from their link", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const errors = errorsOn(page);
  await signUp(page);
  await expect(page.getByRole("heading", { name: "Add your first move-out" })).toBeVisible();
  await addHome(page);
  await expect(page.getByText("25 days left")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Add this move-out" }).click();
  await expect(page.getByRole("heading", { name: "5 Example Pine Road" })).toBeVisible();
  await expect(page.getByText("The whole deposit goes back", { exact: false })).toBeVisible();

  // Two photos of one wall, compared in the browser.
  await page.getByLabel("Room", { exact: true }).first().fill("Living room");
  await page.getByLabel("Spot, such as").fill("Wall by the lamp");
  await page.getByLabel("Move-in photo").setInputFiles(pic("corner-in"));
  await page.getByLabel("Move-out photo").setInputFiles(pic("corner-out"));
  await page.getByRole("button", { name: "Add this spot" }).click();
  await page.waitForURL("**/spots/**");
  await page.getByRole("button", { name: "Find what changed" }).click();
  await expect(page.getByText(/look different|looks different/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("slider").fill("70");
  await page.getByRole("button", { name: /^Mark 1,/ }).click();
  await checkPage(page);
  await page.getByRole("button", { name: "Write it down" }).click();
  await page.getByRole("radio", { name: "Damage" }).check();
  await page.getByLabel("What you see").fill("Hole in the wall. Patched.");
  await page.getByLabel("Cost of the work").fill("85");
  await page.getByLabel("Receipt or quote").setInputFiles(pic("desk-in"));
  await expect(page.getByText("Comes to $85.00")).toBeVisible();
  await page.getByRole("button", { name: "Add this charge" }).click();
  await expect(page.getByRole("heading", { name: "Hole in the wall. Patched." })).toBeVisible();
  await page.goto(await page.locator(".spots a").first().getAttribute("href").then((x) => x!));
  await expect(page.getByRole("button", { name: "Mark 1, charged" })).toBeVisible();
  await page.getByRole("button", { name: /^Mark 2,/ }).click();
  await page.getByRole("button", { name: "Leave it out" }).click();
  await expect(page.getByText("Mark 2: no charge.")).toBeVisible();
  // Every mark needs an answer before the statement can go out.
  for (let n = await page.getByRole("button", { name: /not decided/ }).count(); n; n--) { await page.getByRole("button", { name: /not decided/ }).first().click(); await page.getByRole("button", { name: "Leave it out" }).click(); await expect(page.getByRole("button", { name: /not decided/ })).toHaveCount(n - 1); }
  await page.locator(".crumb a").click();

  // Rent, approval, the paper, and the locked copy.
  await page.getByText("Add rent, cleaning, a bill or other damage").click();
  const more = page.locator("section[aria-labelledby=ch] > .adder");
  await more.getByLabel("What it is for").fill("Rent for 3 days");
  await more.getByRole("textbox", { name: "Amount, in dollars", exact: true }).fill("120.50");
  await more.getByRole("button", { name: "Add this charge" }).click();
  await expect(page.getByRole("heading", { name: "Rent for 3 days" })).toBeVisible();
  await expect(page.getByText("2 things to settle first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as sent" })).toHaveCount(0);
  await page.getByRole("button", { name: "Approve" }).first().click();
  await expect(page.getByText("1 thing to settle first.")).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByLabel("How you sent it")).toBeVisible();
  await expect(page.locator(".sum .total")).toContainText("$794.50");
  await checkPage(page);
  const paper = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the draft" }).click();
  expect((await paper).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByLabel("How you sent it").selectOption({ label: "Certified mail" });
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByText("Certified mail")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await page.getByRole("button", { name: "Make a link" }).click();
  const url = await page.locator("code").innerText();

  const other = await browser.newContext(), tenant = await other.newPage(), theirs = errorsOn(tenant);
  expect((await tenant.goto(url))!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(tenant.getByRole("heading", { name: "Your deposit for 5 Example Pine Road" })).toBeVisible();
  await expect(tenant.getByRole("img", { name: /at move-out/ })).toBeVisible();
  await checkPage(tenant); await quietLink(tenant.request, url);
  await tenant.getByRole("button", { name: "Agree" }).first().click();
  await expect(tenant.getByText("You agreed.")).toBeVisible();
  await tenant.getByText("I disagree").last().click();
  await tenant.getByLabel("Why you disagree with: Rent for 3 days").fill("I paid that on the 1st.");
  await tenant.getByRole("button", { name: "Send this to the landlord" }).last().click();
  await expect(tenant.getByText("You disputed this.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("I paid that on the 1st.")).toBeVisible();
  await page.goto("/app"); await expect(page.getByText("1 disputed")).toBeVisible();
  await page.getByRole("link", { name: "5 Example Pine Road" }).click();
  await page.getByRole("button", { name: "Reopen to correct" }).click();
  await page.getByRole("button", { name: /^Yes/ }).click();
  await expect(page.getByText("Change the details")).toBeVisible();
  await tenant.goto(url); await expect(tenant.getByRole("heading", { name: "Nothing to show yet" })).toBeVisible(); await checkPage(tenant); await quietLink(tenant.request, url);
  await expect(page.getByRole("heading", { name: "Sent before" })).toBeVisible(); await expect(page.getByText("The tenant disagreed: I paid that on the 1st.")).toBeVisible();
  const again = page.waitForEvent("download"); await page.getByRole("link", { name: /^Download what you sent on/ }).click(); expect((await again).suggestedFilename()).toMatch(/sent \d{4}-\d\d-\d\d\.pdf$/);
  await checkPage(page);
  await tenant.reload(); await expect(tenant.getByRole("heading", { name: "Nothing to show yet" })).toBeVisible();
  await other.close();
  await page.goto("/app/history"); await expect(page.getByText("reopened a statement")).toBeVisible();
  await page.goto("/app"); await page.getByRole("link", { name: "5 Example Pine Road" }).click();
  await page.getByRole("link", { name: "Change the details" }).click();
  await checkPage(page);
  await page.getByRole("button", { name: "Delete", exact: true }).click(); await page.getByRole("button", { name: /^Yes/ }).click();
  await expect(page.getByRole("heading", { name: "Add your first move-out" })).toBeVisible();
  expect(errors).toEqual([]); expect(theirs).toEqual([]);
});

test("a photo that can't be read gives a warning before the statement is sent", async ({ page }) => {
  await signUp(page); await addHome(page);
  await page.getByRole("button", { name: "Add this move-out" }).click();
  await page.getByLabel("Room", { exact: true }).first().fill("Living room"); await page.getByLabel("Spot, such as").fill("Wall by the lamp");
  await page.getByLabel("Move-in photo").setInputFiles(pic("corner-in")); await page.getByLabel("Move-out photo").setInputFiles(pic("corner-out"));
  await page.getByRole("button", { name: "Add this spot" }).click(); await page.waitForURL("**/spots/**");
  await page.locator(".crumb a").click();
  await page.getByText("Add rent, cleaning, a bill or other damage").click();
  const more = page.locator("section[aria-labelledby=ch] > .adder");
  await more.getByLabel("What is it?").selectOption({ label: "Cleaning" }); await more.getByLabel("It is more than normal wear").check(); await more.getByLabel("What it is for").fill("Cleaning the wall"); await more.getByRole("textbox", { name: "Amount, in dollars", exact: true }).fill("40");
  await more.getByRole("button", { name: "Add this charge" }).click();
  await expect(page.getByRole("heading", { name: "Cleaning the wall" })).toBeVisible();
  const id = page.url().split("/").at(-1)!, spot = (await page.locator(".spots a").first().getAttribute("href"))!.split("/").at(-1)!;
  // The form for a charge written by hand has no spot, so this one is set the way the spot page does it.
  const c = (await (await page.request.get(`/api/moveouts/${id}`)).json()).charges[0];
  expect((await page.request.patch(`/api/charges/${c.id}`, { headers: { origin: new URL(page.url()).origin }, data: { kind: c.kind, spotId: spot, room: "Living room", what: c.what, costCents: c.cost_cents, beyond: true } })).status()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByLabel("How you sent it")).toBeVisible();
  await expect(page.getByText("can't be shown in the statement")).toHaveCount(0);
  const file = (await page.locator(".spots img").first().getAttribute("src"))!.split("/").at(-1)!;
  const at = readdirSync(".e2e-data/files", { recursive: true }).map(String).find((x) => x.endsWith(file))!;
  rmSync(`.e2e-data/files/${at}`);
  await page.reload();
  await expect(page.getByText("1 photo can't be shown in the statement.")).toBeVisible();
  await expect(page.getByText("Move-in photo: This photo could not be shown: corner-in.jpg.")).toBeVisible();
  await checkPage(page);
  await page.getByRole("link", { name: "Add it again" }).click();
  await page.waitForURL("**/spots/**");
  await page.getByLabel(/move-in photo/i).first().setInputFiles(pic("corner-in"));
  await expect.poll(async () => (await (await page.request.get(`/api/moveouts/${id}`)).json()).spots[0].before_file).not.toBe(file);
  // The page loads itself again after the save.
  await expect(page.locator(`img[src$="${file}"]`)).toHaveCount(0); await page.waitForLoadState("networkidle");
  await page.goto(`/app/moveouts/${id}`);
  await expect(page.getByText("can't be shown in the statement")).toHaveCount(0);
});

test("every state on the form gives a date and can be saved", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/"); await page.getByRole("button", { name: "Look round a sample" }).click(); await page.waitForURL("**/app");
  await page.goto("/app/moveouts/new");
  const names = (await page.getByLabel("State").locator("option").allInnerTexts()).slice(1);
  expect(names).toHaveLength(9);
  for (const name of names) {
    await addHome(page, name);
    await expect(page.locator(".due-now")).toContainText(/Due \w+ \d+, \d{4}\./);
    const due = /Due (.*?\d{4})/.exec(await page.locator(".due-now").innerText())![1]!;
    if (names.indexOf(name) > 4) continue; // a sample takes five more. Saving in all nine is tested in tests/api
    await page.getByRole("button", { name: "Add this move-out" }).click();
    await expect(page.locator(".count.big")).toContainText(due);
  }
});

test("the home page works with every state and decision", async ({ page }) => {
  const errors = errorsOn(page);
  await page.goto("/");
  const slip = page.locator(".try .slip"), total = slip.locator(".total");
  await expect(total).toContainText("$1,365.00");
  await slip.getByRole("radio", { name: "Damage" }).check(); await expect(total).toContainText("$1,305.00");
  await slip.getByRole("radio", { name: "Normal wear" }).check(); await expect(total).toContainText("$1,365.00");
  await page.getByRole("button", { name: /^Mark 1:/ }).click();
  await slip.getByRole("radio", { name: "There before" }).check(); await expect(total).toContainText("$1,450.00");
  const pick = slip.getByLabel("Home in");
  for (const name of await pick.locator("option").allInnerTexts()) { await pick.selectOption({ label: name }); await expect(slip.locator(".by strong")).toHaveText(/\w+ \d+, \d{4}/); }
  await pick.selectOption({ label: "Minnesota" }); await expect(slip.getByText("Interest you owe")).toBeVisible();
  const item = page.getByLabel("What was ruined");
  for (const name of await item.locator("option").allInnerTexts()) { await item.selectOption({ label: name }); await page.getByLabel(/^Age at move-out/).fill("6"); await expect(page.locator(".wear-sum")).toContainText("$"); }
  await page.goto("/pricing");
  await page.getByLabel(/You rent out/).fill("40"); await expect(page.getByText("Fits you").locator("xpath=ancestor::li")).toContainText("Small");
  await page.getByLabel(/You rent out/).fill("200"); await expect(page.getByText("Fits you").locator("xpath=ancestor::li")).toContainText("Manager");
  expect(errors).toEqual([]);
});

test("the home page shows what the photo check really finds", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Look round a sample" }).click(); await page.waitForURL("**/app");
  await page.getByRole("link", { name: /Maple Street/ }).click(); await page.getByRole("link", { name: /Wall by the lamp/ }).click();
  await page.getByRole("button", { name: "Check again" }).click(); await expect(page.getByText("2 places look different.")).toBeVisible({ timeout: 30_000 });
  for (const [i, b] of hero.boxes.entries()) { const style = await page.getByRole("button", { name: new RegExp(`^Mark ${i + 1},`) }).evaluate((e) => [e.style.left, e.style.top].map((x) => parseFloat(x) / 100)); expect(Math.abs(style[0]! - b.x)).toBeLessThan(0.03); expect(Math.abs(style[1]! - b.y)).toBeLessThan(0.03); }
});

test("a charge follows each kind and each choice", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Look round a sample" }).click(); await page.waitForURL("**/app");
  await page.getByRole("link", { name: /Elm Avenue/ }).click();
  await page.getByText("Add rent, cleaning, a bill or other damage").click();
  const f = page.locator("section[aria-labelledby=ch] > .adder"), kind = f.getByLabel("What is it?");
  for (const name of await kind.locator("option").allInnerTexts()) { await kind.selectOption({ label: name }); await expect(f.getByText("Comes to")).toBeVisible(); }
  await kind.selectOption({ label: "Cleaning" }); await expect(f.getByText("24 hours to do it")).toBeVisible();
  await kind.selectOption({ label: "Damage" }); await f.getByRole("radio", { name: "Damage" }).check(); await f.getByRole("radio", { name: "Replace with new" }).check();
  await f.getByLabel("Item").selectOption({ label: "Carpet" }); await f.getByLabel("Age at move-out").fill("30"); await f.getByLabel("Cost of the work").fill("900");
  await expect(f.getByText("$450.00")).toBeVisible();
  await f.getByLabel("Photos of it").selectOption({ index: 1 }); await f.getByLabel("What you see").fill("Burn in the carpet");
  await checkPage(page);
  await f.getByRole("button", { name: "Add this charge" }).click();
  await expect(page.getByRole("heading", { name: "Burn in the carpet" })).toBeVisible();
  await expect(page.locator(".charges > li")).toContainText("30 of 60 months of use were left");
});

test("what isn't settled is asked about, and what is late stays marked", async ({ page }) => {
  test.setTimeout(240_000); await signUp(page); const shot = (n: string) => page.screenshot({ path: `test-results/fair-${n}-${page.viewportSize()!.width}.png`, fullPage: true }), due = page.locator(".due-now"), save = async () => { await page.getByRole("button", { name: "Add this move-out" }).click(); await page.waitForURL(/\/moveouts\/[0-9a-f-]{36}$/); };
  // Montana: two possible days, the earlier one first.
  await addHome(page, "Montana"); await expect(due).toContainText("10 days from the day"); await expect(due).toContainText("only if you keep something"); await save();
  await expect(page.getByText("Two deadlines are possible.")).toBeVisible();
  // A wrong year in the end of the lease.
  await addHome(page, "Iowa"); await page.getByLabel("Lease or tenancy ended").fill(day(360)); await expect(page.getByText("Is a year or a month wrong?")).toBeVisible(); await expect(due).toContainText("25 days left"); await checkPage(page); await shot("dates"); await save();
  await expect(page.getByText("1 thing to settle first.")).toBeVisible(); await expect(page.locator(".count.big")).toContainText("25");
  await page.getByRole("link", { name: "Change the details" }).click(); await page.getByLabel("I looked again, and these dates are right").check(); await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("How you sent it")).toBeVisible(); await expect(page.getByText("Two deadlines are possible.")).toBeVisible();
  // Pennsylvania after two years, and Maryland with a year that isn't in the table.
  await addHome(page); await page.getByLabel("Day it was paid").fill(day(-1500)); await expect(page.getByText("You held this deposit for more than two years")).toBeVisible(); await checkPage(page); await save(); await expect(page.getByText("You held this deposit for more than two years")).toBeVisible();
  await addHome(page, "Maryland"); for (const [name, n] of [["Lease or tenancy ended", 200], ["Keys back, home empty", 200], ["Day they gave it", 200]] as const) await page.getByLabel(name).fill(day(n));
  await page.getByLabel(/^1-year Treasury rate for 2\d{3}/).first().fill("3.5"); await checkPage(page); await shot("rate");
  // Late: the list says so before and after sending, and email isn't what Arizona names.
  await addHome(page, "Arizona"); for (const name of ["Lease or tenancy ended", "Keys back, home empty", "Day they gave it", "Tenant asked for the deposit"]) await page.getByLabel(name).fill(day(-45)); await expect(due).toContainText("late"); await page.getByLabel("Address of the rental").fill("x".repeat(200)); await save();
  await expect(page.getByLabel("How you sent it")).toBeVisible(); await page.goto("/app"); await expect(page.getByText("Late. Read the notes before you send it")).toBeVisible(); await expect(page.getByText("Ready to send")).toHaveCount(0); await checkPage(page); await shot("list");
  await page.getByRole("link", { name: "xxxx" }).click(); await page.getByLabel("How you sent it").selectOption({ label: "Email" }); await expect(page.getByText("Arizona wants first class mail")).toBeVisible();
  await page.getByLabel("Day you sent it").fill(day(-40)); await expect(page.getByLabel(/It really went out on/)).toBeVisible(); await checkPage(page); await shot("send"); await page.getByLabel("Day you sent it").fill(day(0)); await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.locator(".stamp")).toContainText("days late"); await checkPage(page); await page.goto("/app"); await expect(page.locator(".done .flag")).toContainText("days late"); await checkPage(page);
});

test("a refused receipt doesn't leave a charge behind, and a spot can be settled by eye", async ({ page }) => {
  await signUp(page); await addHome(page); await page.getByRole("button", { name: "Add this move-out" }).click();
  await page.getByLabel("Room", { exact: true }).first().fill("Living room"); await page.getByLabel("Spot, such as").fill("Wall by the lamp"); await page.getByLabel("Move-out photo").setInputFiles(pic("corner-out")); await page.getByRole("button", { name: "Add this spot" }).click(); await page.waitForURL("**/spots/**");
  await page.locator(".crumb a").click(); await expect(page.getByText("Nobody has decided on this spot.")).toBeVisible(); await expect(page.getByText("1 thing to settle first.")).toBeVisible();
  await page.getByText("Add rent, cleaning, a bill or other damage").click(); const more = page.locator("section[aria-labelledby=ch] > .adder");
  await more.getByLabel("What is it?").selectOption({ label: "Something else" }); await more.getByLabel("It is more than normal wear").check(); await more.getByLabel("What it is for").fill("Two keys not given back"); await more.getByRole("textbox", { name: "Amount, in dollars", exact: true }).fill("30");
  const id = page.url().split("/").at(-1)!, count = async () => (await (await page.request.get(`/api/moveouts/${id}`)).json()).charges.length;
  await more.getByLabel("Receipt or quote").setInputFiles({ name: "r.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") }); await more.getByRole("button", { name: "Add this charge" }).click(); await expect(more.getByRole("alert")).toContainText("can't read that kind of file"); await expect.poll(count).toBe(0);
  await more.getByLabel("Receipt or quote").setInputFiles(pic("desk-in")); await more.getByRole("button", { name: "Add this charge" }).click(); await expect(page.getByRole("heading", { name: "Two keys not given back" })).toBeVisible(); expect(await count()).toBe(1); await page.getByRole("button", { name: "Approve" }).click();
  await page.goto(await page.locator(".spots a").first().getAttribute("href").then((x) => x!)); await page.getByRole("button", { name: "I looked, and nothing is new" }).click(); await expect(page.getByText("Saved. You found nothing new here.")).toBeVisible(); await checkPage(page);
  await page.goto("/app"); await expect(page.getByText("Ready to send")).toBeVisible();
});

test("a member can correct a reopened statement, and only an owner can delete it", async ({ page, browser }) => {
  await signUp(page); await addHome(page);
  await page.getByRole("button", { name: "Add this move-out" }).click();
  await expect(page.getByRole("heading", { name: "5 Example Pine Road" })).toBeVisible();
  const id = page.url().split("/").at(-1)!, headers = { origin: new URL(page.url()).origin }, guest = newEmail("guest");
  const post = async (url: string, data: object, method = "post") => { const r = await page.request.fetch(url, { method, headers, data }); expect([url, r.status()]).toEqual([url, 200]); return r.json(); };
  const { spot } = await post(`/api/moveouts/${id}/spots`, { room: "Living room", name: "Wall by the lamp" });
  const { charge } = await post(`/api/moveouts/${id}/charges`, { kind: "cleaning", room: "Living room", what: "Cleaning the wall", costCents: 4000, spotId: spot.id, beyond: true });
  await post(`/api/charges/${charge.id}`, { approved: true }, "put");
  await post(`/api/moveouts/${id}/send`, { on: day(-1), how: "first" });
  await page.goto("/app/settings"); await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();

  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest))); await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click(); await theirs.waitForURL("**/app");
  await theirs.goto(`/app/moveouts/${id}`);
  await theirs.getByRole("button", { name: "Reopen to correct" }).click(); await theirs.getByRole("button", { name: /^Yes/ }).click();
  await expect(theirs.getByText("This was sent once. Only an owner can delete it. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0); await checkPage(theirs);
  await expect(theirs.getByRole("link", { name: /^Download what you sent on/ })).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete this copy" })).toHaveCount(0);
  await theirs.goto(`/app/moveouts/${id}/spots/${spot.id}`); await expect(theirs.getByText("Only an owner can delete it. Ask Owner.")).toBeVisible(); await checkPage(theirs);
  await theirs.goto(`/app/moveouts/${id}/edit`); await expect(theirs.getByText("Its statement was sent once. Only an owner can delete it. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0); await checkPage(theirs); await other.close();

  await page.goto(`/app/moveouts/${id}`); await page.getByRole("button", { name: "Delete this copy" }).click();
  await expect(page.getByText("It is your proof of what you sent on", { exact: false })).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Yes, delete this copy" }).click(); await expect(page.getByText("Owner deleted this copy on")).toBeVisible();
  await page.goto(`/app/moveouts/${id}/edit`); await expect(page.getByText("these are your proof of what was in it")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Delete", exact: true }).click(); await page.getByRole("button", { name: /^Yes/ }).click();
  await expect(page.getByRole("heading", { name: "Add your first move-out" })).toBeVisible();
});

test("invite, reset, export and delete", async ({ page, browser }) => {
  const errors = errorsOn(page), email = await signUp(page), guest = newEmail("guest");
  await openMenu(page); await page.getByRole("link", { name: "Workspace" }).click();
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "Add your first move-out" })).toBeVisible();
  await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await expect(theirs.getByText("An owner can change it.")).toBeVisible(); await other.close();
  const box = page.getByRole("combobox", { name: "Time zone" });
  await expect(box).toHaveValue(Intl.DateTimeFormat().resolvedOptions().timeZone); // From the browser.
  await box.selectOption({ label: "Hawaii" }); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(box).toHaveValue("Pacific/Honolulu"); await checkPage(page);
  await page.goto("/app/history"); await expect(page.getByText("changed the time zone")).toBeVisible();
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  await page.goto("/app/settings"); const zip = page.waitForEvent("download"); await page.getByRole("link", { name: "Download everything" }).click(); expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome"); await checkPage(page);
  expect(errors).toEqual([]);
});

test("menu, contact form and a wrong password", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Pricing" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    const go = (await page.getByRole("link", { name: "Settle your first deposit free" }).first().boundingBox())!; expect(go.y + go.height).toBeLessThan(740);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/pricing");
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(180_000);
  for (const p of ["/", "/how", "/states", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(p); await checkPage(page); }
  await page.goto("/"); await page.getByRole("button", { name: "Look round a sample" }).click(); await page.waitForURL("**/app"); await checkPage(page);
  const homes = await page.locator(".tickets a, .done a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
  expect(homes).toHaveLength(5);
  for (const p of [...homes, "/app/history", "/app/settings", "/app/moveouts/new"]) { await page.goto(p); await checkPage(page); }
  for (const h of homes) { await page.goto(h); const spots = await page.locator(".spots a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!)); for (const p of spots) { await page.goto(p); await checkPage(page); } }
  await page.context().clearCookies(); await signUp(page);
  for (const p of ["/app", "/app/settings", "/app/account", "/app/history"]) { await page.goto(p); await checkPage(page); }
});
