import { test, expect } from "@playwright/test";

test("public demo shows live history and a quick check without exposing owner controls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:5175");
  await expect(page.getByRole("link", { name: "Owner sign in" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add website", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Check all", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Private monitor", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Prateek Portfolio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Check history", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Website URL to check").fill("http://127.0.0.1");
  await page
    .getByRole("button", { name: "Check website", exact: true })
    .click();
  await expect(
    page.getByText(
      "Private, local and reserved network addresses cannot be monitored.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});
