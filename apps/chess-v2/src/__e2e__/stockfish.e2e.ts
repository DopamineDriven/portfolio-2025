import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) =>
  page.locator(`[data-square="${name}"]`);
const start = async (page: Page, id: number) => {
  await page.goto("/");
  await page.getByLabel("Starting position", { exact: true }).fill(String(id));
  await expect(button(page, "Play")).toBeEnabled();
};

test("local hints and analysis stay independent of opponent difficulty across games", async ({
  page
}) => {
  test.setTimeout(75000);
  const commands: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "debug") commands.push(message.text());
  });
  // Observe the actual UCI commands while both real WASM workers play.
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      override postMessage(
        message: unknown,
        options?: Transferable[] | StructuredSerializeOptions
      ) {
        if (typeof message === "string") console.debug(message);
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
    };
  });

  const hint = button(page, "Show move suggestion");
  const levels = () =>
    commands.flatMap(command => {
      const match = /^setoption name Skill Level value (\d+)$/.exec(command);
      return match ? [Number(match[1])] : [];
    });
  await start(page, 518);
  await page.getByRole("button", { name: /Expert/ }).click();
  await button(page, "Play").click();
  await expect(hint).toBeEnabled({ timeout: 30000 });
  await expect(page.getByText("Level 12", { exact: true })).toBeVisible();
  await hint.click();
  await expect(page.locator("[data-hint=from]")).toBeVisible();
  await expect(page.locator("[data-hint=to]")).toBeVisible();
  await expect(page.getByLabel("Suggested continuation")).toHaveText(/\S/);
  await square(page, "e2").dragTo(square(page, "e4"), { steps: 8 });
  await expect(
    page.getByRole("button", { name: "e4", exact: true })
  ).toBeVisible();
  await expect(hint).toBeEnabled({ timeout: 20000 });
  await expect(page.locator("[data-hint=from]")).toHaveCount(0);
  expect(levels()).toContain(12);
  expect(levels()).toContain(20);
  expect(levels()).not.toContain(1);
  expect(
    commands.filter(
      command => command === "setoption name UCI_Chess960 value true"
    )
  ).toHaveLength(2);
  expect(commands.some(command => command.endsWith(" moves e2e4"))).toBe(true);
  await button(page, "Previous position").click();
  await expect(button(page, "Next position")).toBeEnabled();
  await expect(page.getByText(/Depth 12/)).toBeAttached({ timeout: 15000 });
  await expect(
    page.getByRole("img", { name: /Position evaluation [+-]?\d+\.\d\d/ })
  ).toBeVisible();
  await button(page, "Next position").click();
  await button(page, "Undo").click();
  await expect(square(page, "e2")).toHaveAccessibleName("e2 white pawn");
  await button(page, "Redo").click();
  await expect(square(page, "e4")).toHaveAccessibleName("e4 white pawn");

  await button(page, "Restart game").click();
  await button(page, "New game").click();
  await expect(button(page, "Play")).toBeEnabled();
  commands.length = 0;
  await page.getByRole("button", { name: /Beginner/ }).click();
  await button(page, "Play as black").click();
  await button(page, "Play").click();
  await expect(hint).toBeEnabled({ timeout: 30000 });
  await expect(page.getByText("Level 1", { exact: true })).toBeVisible();
  await expect(button(page, "Previous position")).toBeEnabled();
  await expect(page.locator(".cd-board")).toHaveAttribute(
    "data-orientation",
    "black"
  );
  expect(levels()).toContain(1);
  expect(levels()).toContain(20);
  expect(levels()).not.toContain(12);
  await hint.click();
  await expect(page.locator("[data-hint=to]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("castling by exchanging king and rook, history, PGN and replay", async ({
  page
}) => {
  test.setTimeout(60000);
  await start(page, 3);
  await button(page, "Assisted").click();
  await button(page, "Play").click();
  await expect(page.locator("[data-hint=from]")).toBeVisible({
    timeout: 30000
  });
  await square(page, "f1").click();
  await expect(square(page, "g1")).toHaveAttribute("data-target", "ring");
  await square(page, "g1").click();
  await expect(square(page, "f1")).toHaveAccessibleName("f1 white rook");
  await expect(square(page, "g1")).toHaveAccessibleName("g1 white king");
  await expect(button(page, "O-O").first()).toBeVisible();
  await expect(page.getByText("Your turn")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await button(page, "Download PGN").click();
  const file = await downloading;
  const pgn = await readFile(await file.path(), "utf8");
  expect(pgn).toContain('[Variant "Chess960"]');
  expect(pgn).toContain('/BQNNRKRB w GEge - 0 1"]');
  expect(pgn).toContain("1. O-O ");
  await button(page, "First position").click();
  await expect(square(page, "f1")).toHaveAccessibleName("f1 white king");
  await button(page, "Go live").click();
  await expect(square(page, "f1")).toHaveAccessibleName("f1 white rook");
  await button(page, "Restart game").click();
  await button(page, "Replay #3").click();
  await expect(square(page, "f1")).toHaveAccessibleName("f1 white king");
  await expect(button(page, "Previous position")).toBeDisabled();
});

test.describe("mobile", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  test("hints recover from a failed Stockfish download", async ({ page }) => {
    test.setTimeout(60000);
    await page.route("**/workers/stockfish/*.wasm*", route => route.abort(), {
      times: 1
    });
    await start(page, 742);
    await expect(button(page, "Play")).toBeInViewport();
    await page.getByRole("button", { name: /Intermediate/ }).tap();
    await button(page, "Play as black").tap();
    await button(page, "Play").tap();
    const hint = button(page, "Show move suggestion");
    await expect(hint).toBeDisabled();
    await button(page, "Retry").tap();
    await expect(hint).toBeEnabled({ timeout: 30000 });
    await expect(page.getByText("Level 6", { exact: true })).toBeVisible();
    await hint.tap();
    await expect(page.locator("[data-hint=from]")).toBeVisible();
    await expect(page.locator("[data-hint=to]")).toBeVisible();
    await button(page, "Hide move suggestion").tap();
    await expect(page.locator("[data-hint=to]")).toHaveCount(0);
    await square(page, "e7").tap();
    await square(page, "e5").tap();
    await expect(square(page, "e5")).toHaveAccessibleName("e5 black pawn");
  });
  test("setup validates the number, shuffles and keeps challenge mode unassisted", async ({
    page
  }) => {
    await start(page, 0);
    const input = page.getByLabel("Starting position", { exact: true });
    await input.fill("960");
    await expect(button(page, "Play")).toBeDisabled();
    await input.fill("959");
    await expect(button(page, "Play")).toBeEnabled();
    await button(page, "Shuffle").tap();
    await expect(input).not.toHaveValue("959");
    await button(page, "Challenge").tap();
    await button(page, "Play").tap();
    await expect(page.getByText("Your turn")).toBeVisible();
    await expect(button(page, "Show move suggestion")).toHaveCount(0);
    await expect(button(page, "Undo")).toHaveCount(0);
    await expect(page.getByText("Evaluation")).toHaveCount(0);
    await button(page, "Flip board").tap();
    await expect(page.locator(".cd-board")).toHaveAttribute(
      "data-orientation",
      "black"
    );
  });
});

test("ChessDown startup can retry and the board supports keyboard play", async ({
  page
}) => {
  await page.route("**/workers/chessdown/worker.js", route => route.abort(), {
    times: 1
  });
  await page.goto("/");
  await button(page, "Retry").click();
  await page.getByLabel("Starting position", { exact: true }).fill("3");
  await button(page, "Play").click();
  await square(page, "f1").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(button(page, "O-O")).toBeVisible();
});

test("checkmate stops play and leaves the final position available for review", async ({
  page
}) => {
  // Keep the opponent's replies deterministic. ChessDown still adjudicates
  // every ply and decides when the game ends.
  await page.route("**/workers/stockfish/*.wasm*", route =>
    route.fulfill({ body: "" })
  );
  await page.route("**/workers/stockfish/*.js*", route =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
    let position = "";
    onmessage = ({data}) => {
      if (data === "uci") postMessage("uciok");
      if (data === "isready") postMessage("readyok");
      if (data.startsWith("position ")) position = data;
      if (data.startsWith("go ")) {
        const move = position.endsWith("g2g4") ? "d8h4" : "e7e5";
        postMessage("info depth 12 score cp 0 pv " + move);
        postMessage("bestmove " + move);
      }
    };
  `
    })
  );
  await start(page, 518);
  await button(page, "Challenge").click();
  await button(page, "Play").click();
  await square(page, "f2").click();
  await square(page, "f3").click();
  await expect(button(page, "e5")).toBeVisible();
  await square(page, "g2").click();
  await square(page, "g4").click();
  await expect(page.getByText("Stockfish won", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Black wins by checkmate", { exact: true })
  ).toBeVisible();
  await expect(square(page, "e1")).toHaveAttribute("data-check", "true");
  await expect(page.locator("[data-own=true]")).toHaveCount(0);
  await button(page, "Previous position").click();
  await expect(page.getByText("Reviewing moves")).toBeVisible();
  await button(page, "Go live").click();
  await expect(page.getByText("Checkmate", { exact: true })).toBeVisible();
});
