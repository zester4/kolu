import { expect, test } from "@playwright/test";

const pages = [
  { heading: "Terms of Service", path: "/terms" },
  { heading: "Privacy Policy", path: "/privacy" },
  { heading: "Sub-processors", path: "/subprocessors" },
  { heading: "Acceptable Use Policy", path: "/acceptable-use" },
  { heading: "Data Processing Addendum", path: "/dpa" },
  { heading: "Security", path: "/security" },
] as const;

test.describe("Public legal pages", () => {
  for (const pageInfo of pages) {
    test(`${pageInfo.path} is public and renders`, async ({ page }) => {
      const response = await page.goto(pageInfo.path);
      expect(response?.ok()).toBeTruthy();
      expect(page.url()).toContain(pageInfo.path);
      expect(page.url()).not.toContain("/login");
      expect(page.url()).not.toContain("/api/auth/guest");
      await expect(
        page.getByRole("heading", { level: 1, name: pageInfo.heading })
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Legal pages" })
      ).toBeVisible();
    });
  }
});
