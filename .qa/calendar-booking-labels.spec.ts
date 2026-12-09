import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { expect, test, type Locator } from "@playwright/test";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

const durations = [15, 20, 30, 40, 45, 60, 75, 90];
const clientName = "Екатерина Комарова";
const serviceTitle = "Оформление бровей с окрашиванием";
let css: string;
let cards: Record<string, string>;

test.beforeAll(async () => {
  const from = "src/app/globals.css";
  css = (await postcss([tailwindcss("./tailwind.config.js")]).process(readFileSync(from, "utf8"), { from })).css;
  cards = JSON.parse(execFileSync(process.execPath, [
    "--import", "tsx", ".qa/fixtures/calendar-booking-labels.tsx", ...durations.map(String),
  ], { encoding: "utf8" }));
});

// A flex child with overflow:hidden can be shorter than its own text even if
// the card's scrollHeight is fine. Compare each line with its clipping ancestors.
async function expectWholeLines(card: Locator) {
  const clipped = await card.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const result: string[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const bounds = range.getBoundingClientRect();
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (parent === root || getComputedStyle(parent).overflowY === "hidden") {
          const box = parent.getBoundingClientRect();
          if (bounds.top < box.top - 1 || bounds.bottom > box.bottom + 1) {
            result.push(node.textContent);
            break;
          }
        }
        if (parent === root) break;
      }
    }
    return result;
  });
  expect(clipped).toEqual([]);
}

for (const duration of durations) {
  test(`calendar labels fit a ${duration}-minute booking`, async ({ page }) => {
    await page.setViewportSize({ width: duration === 90 ? 1280 : 375, height: 812 });
    await page.setContent(`<!doctype html><html class="${duration === 90 ? "dark" : ""}"><body>${cards[duration]}</body></html>`);
    await page.addStyleTag({ content: css });
    const card = page.locator('[data-focus-id="booking"]');
    await expect(card).toContainText("11:00");
    await expect(card.getByText(clientName, { exact: true })).toBeVisible();
    if (duration >= 60) {
      await expect(card.getByText(serviceTitle, { exact: true })).toBeVisible();
      await expect(card.getByText(/1\s400\s₽/)).toBeVisible();
    }
    await expectWholeLines(card);
    const masterCard = page.getByRole("article");
    await expect(masterCard).toContainText("11:00");
    if (duration >= 45) await expect(masterCard).toContainText(clientName);
    if (duration >= 90) await expect(masterCard).toContainText(serviceTitle);
    await expectWholeLines(masterCard);
    const button = masterCard.getByRole("button");
    const icon = await button.locator("svg").boundingBox();
    const box = await masterCard.boundingBox();
    expect(icon!.y).toBeGreaterThanOrEqual(box!.y);
    expect(icon!.y + icon!.height).toBeLessThanOrEqual(box!.y + box!.height);
  });
}
