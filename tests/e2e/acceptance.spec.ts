// End-to-end acceptance checks from the spec, run on phone and desktop sizes.
import { expect, test } from "@playwright/test";
import path from "node:path";

/** Opens a project from /projects. On wide screens a row click shows the side panel; "Open project" goes to the page. */
async function openProject(page: import("@playwright/test").Page, name: string) {
  await page.getByText(name, { exact: true }).first().click();
  const open = page.getByRole("link", { name: "Open project" });
  if (await open.isVisible()) await open.click();
}

const shot = (name: string, p: import("@playwright/test").Page, info: import("@playwright/test").TestInfo) =>
  p.screenshot({ path: `test-results/shots/${info.project.name}-${name}.png`, fullPage: info.project.name !== "mobile" });

test("create job → update → photo → task → search → reload keeps data", async ({ page }, info) => {
  const mobile = info.project.name === "mobile";
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await expect(page.getByText("[Sample] Lopez master bathroom remodel").first()).toBeVisible();
  await expect(page.getByText("Missing today's update")).toBeVisible();
  await shot("dashboard", page, info);

  // Create a customer + job (Quick add on phones, page buttons on desktop).
  if (mobile) {
    await page.getByRole("button", { name: "Quick add" }).click();
    await page.getByRole("button", { name: /Customer Directory entry/ }).click();
  } else {
    await page.goto("/customers/");
    await page.getByRole("main").getByRole("button", { name: "New" }).click();
  }
  await page.getByLabel("Full name *").fill("Test Customer");
  await page.getByLabel("Property address").fill("500 Pine St, Bend, OR 97701");
  await page.getByRole("button", { name: "Save" }).click();

  if (mobile) {
    await page.getByRole("button", { name: "Quick add" }).click();
    await page.getByRole("button", { name: /Project New job/ }).click();
  } else {
    await page.getByRole("button", { name: "New project" }).click();
  }
  const job = page.getByRole("dialog", { name: "New job" });
  await expect(job.getByLabel("Job address")).toBeVisible();
  await expect(job.getByText("Email")).toHaveCount(0); // minimal form
  await job.getByLabel("Job address").fill("500 Pine St, Bend, OR 97701");
  await job.getByLabel("Nickname (optional)").fill("Pine St shower rebuild");
  await job.getByLabel("Customer").selectOption({ label: "Test Customer" });
  await job.getByLabel("Salesman").selectOption("__add__");
  await job.getByLabel("New salesman").fill("Alex");
  await job.getByRole("button", { name: "Add", exact: true }).click();
  await job.getByLabel("Notes (optional)").fill("Gate code 1234");
  await job.getByRole("button", { name: "Add job" }).click();

  await expect(page.getByRole("heading", { name: "Pine St shower rebuild" })).toBeVisible();
  await expect(page.getByText("500 Pine St, Bend, OR 97701").first()).toBeVisible();
  await expect(page.getByText("Alex")).toBeVisible();
  await page.getByRole("main").getByLabel("Status").selectOption("In Progress");
  await expect(page.getByText("No update today")).toBeVisible();

  // Add a phase from the library and mark it done.
  await page.getByRole("button", { name: "Add phase" }).click();
  await page.getByRole("button", { name: "+ Site preparation" }).click();
  await page.getByRole("button", { name: /Site preparation: Not started/ }).click();
  await page.getByRole("button", { name: /Site preparation: In progress/ }).click();
  await shot("project", page, info);

  // Quick update with a photo + status/progress change.
  await page.getByRole("main").getByRole("button", { name: "Update", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Quick update" });
  await sheet.getByPlaceholder(/Tile set/).fill("Demo complete, debris hauled");
  await sheet.locator('input[type=file]').setInputFiles(path.join(__dirname, "site.png"));
  await sheet.getByLabel("Status").selectOption("Punch List");
  await sheet.getByRole("button", { name: "Save update" }).click();
  await expect(page.getByText("Update saved")).toBeVisible();
  await expect(page.getByText("No update today")).toHaveCount(0);
  await expect(page.getByRole("main").getByLabel("Status")).toHaveValue("Punch List");

  // Overdue task.
  await page.getByRole("main").getByRole("button", { name: "Task", exact: true }).click();
  const tdlg = page.getByRole("dialog", { name: "New task" });
  await tdlg.getByLabel("Title *").fill("Order replacement valve");
  await tdlg.getByLabel("Due date").fill("2020-01-01");
  await tdlg.getByRole("button", { name: "Add task" }).click();

  await page.getByRole("tab", { name: /^Photos/ }).click();
  await expect(page.locator("img[alt='During']").first()).toBeVisible();
  await page.getByRole("tab", { name: /^Daily Logs/ }).click();
  await expect(page.getByText("Demo complete, debris hauled")).toBeVisible();
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(page.getByText("Status: In Progress → Punch List")).toBeVisible();

  // Search by customer, address.
  const openSearch = () => (mobile ? page.getByRole("button", { name: "Search" }).click() : page.keyboard.press("/"));
  await openSearch();
  const s = page.getByRole("dialog", { name: "Search" });
  await s.getByRole("textbox").fill("bend pine");
  await expect(s.getByText("Pine St shower rebuild")).toBeVisible();
  await s.getByRole("textbox").fill("Test Customer");
  await expect(s.getByText("Pine St shower rebuild")).toBeVisible();
  await page.keyboard.press("Escape");

  // Overdue on dashboard, survives reload.
  await page.goto("/");
  await page.reload();
  await expect(page.getByText("Order replacement valve").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /Overdue/ })).toBeVisible();
  await expect(page.getByText("Jan 1", { exact: true }).first()).toBeVisible(); // overdue date shown in red
  await page.goto("/tasks/");
  await page.getByRole("button", { name: "Board" }).click();
  await expect(page.getByText("Order replacement valve")).toBeVisible();
  await shot("tasks-board", page, info);
  await page.goto("/logs/");
  await shot("logs", page, info);
  if (mobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("link", { name: "Customers" })).toBeVisible();
    await shot("menu", page, info);
  }
});

test("full daily log autosaves as draft, then publishes", async ({ page }) => {
  await page.goto("/projects/");
  await openProject(page, "[Sample] Okafor full interior renovation");
  await page.getByRole("link", { name: "Full log" }).click();
  await page.getByLabel("Work completed").fill("Measured all rooms for flooring");
  await page.waitForTimeout(1500);
  await expect(page.getByText(/Autosaved/)).toBeVisible();
  await page.goto("/logs/");
  await expect(page.getByText("Drafts")).toBeVisible();
  await page.getByText("Measured all rooms for flooring").click();
  await page.getByLabel("Tomorrow's plan").fill("Order LVP");
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(page.getByText("Daily log saved")).toBeVisible();
  await page.goto("/logs/");
  await expect(page.getByText("Drafts")).toHaveCount(0);
});

test("job without nickname is named by its address; new customer added inline", async ({ page }) => {
  await page.goto("/projects/");
  await page.getByRole("main").getByRole("button", { name: "New", exact: true }).click();
  const job = page.getByRole("dialog", { name: "New job" });
  await job.getByRole("button", { name: "Add job" }).click();
  await expect(job.getByText("Enter the job address")).toBeVisible();
  await job.getByLabel("Job address").fill("77 Elm Ave, Salem, OR 97301");
  await job.getByLabel("Customer").selectOption("__new__");
  await job.getByLabel("Customer name").fill("Jordan Lee");
  await job.getByLabel("Phone (optional)").fill("503-555-0199");
  await job.getByRole("button", { name: "Add job" }).click();
  await expect(page.getByRole("heading", { name: "77 Elm Ave, Salem, OR 97301" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Jordan Lee" })).toBeVisible();
  await page.goto("/customers/");
  await expect(page.getByText("Jordan Lee").first()).toBeVisible();
});

test("app-native viewport: no zoom, no sideways scroll", async ({ page }) => {
  await page.goto("/");
  const vp = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(vp).toContain("maximum-scale=1");
  expect(vp).toContain("user-scalable=no");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
