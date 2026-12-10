import { test, expect } from "@playwright/test";

test("manage a website, investigate an outage, preserve focus, recover and export", async ({
  page,
  request,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your first website starts here" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add your first website" }).click();
  await page.getByLabel("Website name").fill("Example website");
  await page.getByLabel("Website URL").fill("https://example.com");
  await page.getByRole("button", { name: "Start monitoring" }).click();
  await expect(
    page.getByRole("heading", { name: "Example website", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Check now", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "503", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Incidents/ }).click();
  const acknowledge = page.getByRole("button", {
    name: "Acknowledge",
    exact: true,
  });
  await acknowledge.focus();
  await page.waitForResponse((response) =>
    response.url().endsWith("/api/state"),
  );
  await expect(acknowledge).toBeFocused();
  await acknowledge.click();
  await expect(
    page.getByText("Watching for recovery", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Example website", exact: true })
    .click();
  await page.getByRole("button", { name: "Check now", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "200", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const savedMonitor = (await (await request.get("/api/monitors")).json())
    .monitors[0];
  await request.patch(`/api/monitors/${savedMonitor.id}`, {
    data: { active: false },
  });
  await page.getByLabel("Website name").fill("My portfolio");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.screenshot({
    path: "test-results/desktop-dashboard.png",
    fullPage: true,
  });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export history" }).click();
  expect((await download).suggestedFilename()).toBe(
    "website-check-history.csv",
  );
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Keep website" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete website", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your first website starts here" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile navigation excludes hidden links, restores focus and does not overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("button", { name: "Reports", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/mobile-dashboard.png",
    fullPage: true,
  });
});
