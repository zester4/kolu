import { expect, test } from "@playwright/test";

test.describe("Chat path", () => {
  test("chat page shows the input and send button", async ({ page }) => {
    await page.goto("/chat");
    await expect(page.getByTestId("multimodal-input")).toBeVisible();
    await expect(page.getByTestId("send-button")).toBeVisible();
  });

  test("owner can type a message", async ({ page }) => {
    await page.goto("/chat");
    const input = page.getByTestId("multimodal-input");
    await input.fill("What is on the calendar today?");
    await expect(input).toHaveValue("What is on the calendar today?");
  });
});
