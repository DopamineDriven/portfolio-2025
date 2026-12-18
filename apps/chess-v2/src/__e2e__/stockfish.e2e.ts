import { expect, test } from "@playwright/test";

test("local hints and analysis stay independent of opponent difficulty across games", async ({
  page
}) => {
  test.setTimeout(60000);
  const levels: number[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    const match = /^setoption name Skill Level value (\d+)$/.exec(
      message.text()
    );
    if (match) levels.push(Number(match[1]));
  });
  // Observe the actual UCI commands while both real WASM workers play.
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      override postMessage(
        message: unknown,
        options?: Transferable[] | StructuredSerializeOptions
      ) {
        if (
          typeof message === "string" &&
          message.startsWith("setoption name Skill Level")
        ) {
          console.debug(message);
        }
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });

  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const hint = button("Show move suggestion");
  const start = async (difficulty: string, color: string) => {
    await page.getByRole("button", { name: new RegExp(difficulty) }).click();
    await button("Next").click();
    await button("Play as " + color).click();
    await button("Play").click();
    await expect(hint).toBeEnabled({ timeout: 30000 });
  };

  await page.goto("/");
  await start("Expert", "white");
  await expect(page.getByText("Level 12", { exact: true })).toBeVisible();
  await hint.click();
  await expect(page.locator("cg-board square.hint-from")).toBeVisible();
  await expect(page.locator("cg-board square.hint-to")).toBeVisible();
  const board = page.locator("cg-board");
  const { width, height } = await board.evaluate(
    el => el.getBoundingClientRect().toJSON() as DOMRect
  );
  for (const rank of [2, 4]) {
    await board.click({
      position: { x: (width * 4.5) / 8, y: (height * (8.5 - rank)) / 8 }
    });
  }

  await expect(button("Previous position")).toBeEnabled();
  await expect(hint).toBeEnabled();
  await expect(page.locator("cg-board square.hint-from")).toHaveCount(0);
  expect(levels).toContain(12);
  expect(levels).toContain(20);
  expect(levels).not.toContain(1);
  await button("Previous position").click();
  await expect(button("Next position")).toBeEnabled();
  await button("Open move history").click();
  await button("Analysis").click();
  await expect(page.getByText(/Depth 12/)).toBeVisible();
  await expect(page.getByText(/Suggested continuation/)).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Position evaluation [+-]?\d+\.\d\d/ })
  ).toBeVisible();
  await button("Next position").click();

  await button("Restart game").click();
  levels.length = 0;
  await start("Beginner", "black");
  await expect(page.getByText("Level 1", { exact: true })).toBeVisible();
  await expect(button("Previous position")).toBeEnabled();
  expect(levels).toContain(1);
  expect(levels).toContain(20);
  expect(levels).not.toContain(12);
  await hint.click();
  await expect(page.locator("cg-board square.hint-to")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile hints recover from a failed Stockfish download", async ({
  page
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/workers/stockfish/*.wasm*", route => route.abort(), {
    times: 1
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Intermediate/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Play as black" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();

  const hint = page.getByRole("button", { name: "Show move suggestion" });
  await expect(hint).toBeDisabled();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(hint).toBeEnabled({ timeout: 30000 });
  await expect(page.getByText("Level 6", { exact: true })).toBeVisible();
  await expect(page.getByText(/Depth 12/)).toBeVisible();
  await hint.click();
  await expect(page.locator("cg-board square.hint-from")).toBeVisible();
  await expect(page.locator("cg-board square.hint-to")).toBeVisible();
  await page.getByRole("button", { name: "Hide move suggestion" }).click();
  await expect(page.locator("cg-board square.hint-to")).toHaveCount(0);
});
