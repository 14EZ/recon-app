// Phase 2/3 flows: schedule, contacts, documents, map, photos (annotate/portfolio/before-after), notifications.
import { expect, test } from "@playwright/test";
import path from "node:path";

/** Opens a project from /projects. On wide screens a row click shows the side panel; "Open project" goes to the page. */
async function openProject(page: import("@playwright/test").Page, name: string) {
  await page.getByText(name, { exact: true }).first().click();
  const open = page.getByRole("link", { name: "Open project" });
  if (await open.isVisible()) await open.click();
}

const img = path.join(__dirname, "site.png");

test("navigation matches the mockup", async ({ page }, info) => {
  await page.goto("/");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "Open menu" }).click();
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  const settingsItems = info.project.name === "mobile" ? ["Company Settings", "Notifications", "Data & Backup", "Settings"] : ["Settings"];
  for (const label of ["Dashboard", "My Stuff", "Projects", "Daily Logs", "Tasks", "Photos", "Schedule", "Map", "Customers", "Contacts",
    "Documents", "Portfolio", "Before & After", ...settingsItems]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
});

test("schedule: views, overlap warning, create event", async ({ page }) => {
  await page.goto("/schedule/");
  await expect(page.getByText(/overlapping events coming up/)).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "New event" }).click();
  const dlg = page.getByRole("dialog", { name: "Schedule event" });
  await dlg.getByLabel("Title *").fill("Drywall delivery");
  await dlg.getByLabel("Type").selectOption("delivery");
  await dlg.getByLabel("Time (PT)").fill("07:30");
  await dlg.getByRole("button", { name: "Schedule" }).click();
  await expect(page.getByRole("button", { name: /Drywall delivery/ })).toBeVisible();
  for (const v of ["day", "month", "Timeline"]) await page.getByRole("button", { name: v, exact: true }).click();
  await expect(page.getByText("Project / phase")).toBeVisible();
  await expect(page.getByRole("link", { name: "[Sample] Lopez master bathroom remodel" })).toBeVisible();
});

test("contacts and documents on a project", async ({ page }) => {
  await page.goto("/contacts/");
  await page.getByRole("main").getByRole("button", { name: /^New( contact)?$/ }).click();
  const c = page.getByRole("dialog", { name: "New contact" });
  await c.getByLabel("Company").fill("Acme Tile");
  await c.getByLabel("Trade").fill("Tile");
  await c.getByLabel("Phone").fill("503-555-0000");
  await c.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Acme Tile").first()).toBeVisible();

  await page.goto("/projects/");
  await openProject(page, "[Sample] Lopez master bathroom remodel");
  await page.getByRole("combobox", { name: "Link a contact" }).selectOption({ label: "Acme Tile (Tile)" });
  await expect(page.getByRole("button", { name: /Acme Tile/ })).toBeVisible();

  await page.getByRole("tab", { name: /^Documents/ }).click();
  await page.getByRole("main").getByRole("button", { name: "Add documents" }).click();
  const d = page.getByRole("dialog", { name: "Add documents" });
  await d.locator("input[type=file]").setInputFiles({ name: "permit-1234.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await d.getByLabel("Category").selectOption("Permit");
  await d.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("permit-1234.pdf")).toBeVisible();
  await page.getByText("permit-1234.pdf").click();
  await expect(page.getByRole("dialog", { name: "permit-1234.pdf" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto("/documents/");
  await page.getByPlaceholder(/Search file name/).fill("permit");
  await expect(page.getByText("permit-1234.pdf")).toBeVisible();
});

test("map: job pins and route builder", async ({ page }) => {
  await page.goto("/map/");
  await expect(page.getByRole("application", { name: "Project map" })).toBeVisible();
  await page.getByRole("button", { name: "All open" }).click();
  await page.getByRole("button", { name: "Add to route" }).nth(0).click();
  await page.getByRole("button", { name: "Add to route" }).nth(0).click();
  const link = page.getByRole("link", { name: "Open route in Google Maps" });
  await expect(link).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1.*destination=.*waypoints=/);
  await page.reload();
  await expect(page.getByRole("link", { name: "Open route in Google Maps" })).toBeVisible(); // route remembered
  await expect(page.getByRole("button", { name: "Nearby jobs" })).toHaveCount(0);
});

test("photos: annotate, portfolio, before & after", async ({ page }) => {
  await page.goto("/projects/");
  await openProject(page, "[Sample] Chen kitchen remodel");
  await page.getByRole("tab", { name: /^Photos/ }).click();
  for (const cat of ["Before", "After"]) {
    await page.getByRole("button", { name: "Upload", exact: true }).click();
    await page.locator('input[type=file][accept="image/*"]').last().setInputFiles(img);
    const d = page.getByRole("dialog", { name: "Add photos" });
    await d.getByLabel("Category").selectOption(cat);
    await d.getByRole("button", { name: /Save 1 photo/ }).click();
    await expect(page.getByText("1 photo saved")).toBeVisible();
  }
  await page.locator("button img[alt='Before']").first().click();
  await page.getByRole("button", { name: "Annotate" }).click();
  const svg = page.locator("svg[viewBox='0 0 1000 1000']");
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect(svg.locator("polyline")).toHaveCount(1);
  await page.getByRole("button", { name: "Finish annotating" }).click();
  await page.getByRole("button", { name: "Add to portfolio" }).click();
  await expect(page.getByRole("button", { name: "Remove from portfolio" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto("/portfolio/");
  await expect(page.getByRole("heading", { name: "[Sample] Chen kitchen remodel" })).toBeVisible();
  await page.goto("/before-after/");
  await expect(page.getByText("BEFORE", { exact: true })).toBeVisible();
  await expect(page.getByText("AFTER", { exact: true })).toBeVisible();
});

test("notifications settings persist", async ({ page }) => {
  await page.goto("/notifications/");
  await page.getByLabel(/Scheduled events/).selectOption("30");
  await page.reload();
  await expect(page.getByLabel(/Scheduled events/)).toHaveValue("30");
  await expect(page.getByText("Next 7 days")).toBeVisible();
});
