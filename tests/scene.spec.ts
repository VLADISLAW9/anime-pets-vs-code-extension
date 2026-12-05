import type { Page } from "@playwright/test";

import { expect, test } from "@playwright/test";

import type { State } from "../src/shared/protocol";

import catalog from "../assets/catalog.json" with { type: "json" };

function sceneState(count = 1, background = "japanese-room"): State {
  const species = catalog.characters.map((character) => character.id);
  const names = catalog.characters.map((character) => character.name);
  return {
    version: 1,
    settings: { background },
    pets: Array.from({ length: count }, (_, index) => ({
      id: `pet-${index}`,
      species: species[index % species.length],
      name: names[index % species.length],
      x: (index + 1) / (count + 1),
    })),
  };
}
async function openScene(page: Page, state: State) {
  await page.addInitScript((state) => {
    if (!localStorage.getItem("anime-pets-preview"))
      localStorage.setItem("anime-pets-preview", JSON.stringify(state));
  }, state);
  await page.goto("/");
  await expect(page.locator(".pet")).toHaveCount(state.pets.length);
}

test("scene preserves drag positions and renders without custom controls", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await openScene(page, sceneState(catalog.characters.length, "night-tokyo"));
  await expect(
    page.locator("header, nav, .controls, .catalog, input, select"),
  ).toHaveCount(0);
  const chainsaw = page.locator('.pet[data-species="chainsaw-man"]');
  await expect(chainsaw).toHaveAttribute("aria-label", /^Chainsaw Man:/);
  await chainsaw.click();
  await expect(chainsaw).toHaveAttribute("data-state", "happy");
  await expect(chainsaw.locator(".sprite")).toHaveCSS(
    "background-image",
    /characters\/chainsaw-man\/happy\.png/,
  );
  const makima = page.locator('.pet[data-species="makima"]');
  await expect(makima).toHaveAttribute("aria-label", /^Makima:/);
  await makima.click();
  await expect(makima).toHaveAttribute("data-state", "happy");
  await expect(makima.locator(".sprite")).toHaveCSS(
    "background-image",
    /characters\/makima\/happy\.png/,
  );
  const yuji = page.locator('.pet[data-species="yuji-itadori"]');
  await expect(yuji).toHaveAttribute("aria-label", /^Yuji Itadori:/);
  await yuji.click();
  await expect(yuji).toHaveAttribute("data-state", "happy");
  await expect(yuji.locator(".sprite")).toHaveCSS(
    "background-image",
    /characters\/yuji-itadori\/happy\.png/,
  );
  const pet = page.locator(".pet").first();
  await pet.click();
  await expect(pet).toHaveAttribute("data-state", "happy");
  const box = (await pet.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(900, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (JSON.parse(localStorage.getItem("anime-pets-preview")!) as State)
            .pets[0].x,
      ),
    )
    .toBeGreaterThan(0.7);
  await page.reload();
  await expect(page.locator(".pet")).toHaveCount(catalog.characters.length);
  await expect(
    page.locator('.pet[data-species="yuji-itadori"]'),
  ).toHaveAttribute("aria-label", /^Yuji Itadori:/);
  await expect(
    page.locator('.pet[data-species="chainsaw-man"]'),
  ).toHaveAttribute("aria-label", /^Chainsaw Man:/);
  await expect(page.locator('.pet[data-species="makima"]')).toHaveAttribute(
    "aria-label",
    /^Makima:/,
  );
  await expect(page.locator(".background")).toHaveAttribute(
    "src",
    /night-tokyo/,
  );
  expect(errors).toEqual([]);
});

test("all backgrounds fill resized scenes without scrolling or empty space below", async ({
  page,
}) => {
  await openScene(page, sceneState(3));
  let revision = 0;
  for (const background of [
    ...catalog.backgrounds.map((item) => item.id),
    "none",
  ]) {
    await page.evaluate(
      ({ state, revision }) =>
        window.postMessage({ type: "state", state, revision }, "*"),
      { state: sceneState(3, background), revision: ++revision },
    );
    if (background === "none")
      await expect(page.locator(".background")).toHaveCount(0);
    else
      await expect(page.locator(".background")).toHaveAttribute(
        "src",
        new RegExp(background),
      );
    for (const [width, height] of [
      [1100, 800],
      [320, 700],
      [320, 120],
      [900, 240],
    ]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          page.locator(".scene").evaluate((node) => {
            const rect = node.getBoundingClientRect();
            return {
              width: rect.width,
              height: rect.height,
              left: rect.left,
              top: rect.top,
            };
          }),
        )
        .toEqual({ width, height, left: 0, top: 0 });
      expect(
        await page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
        })),
      ).toEqual({ width, height });
    }
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.screenshot({ path: "test-results/scene-full-height.png" });
});

test("animation pauses without inactivity tracking or editor event reactions", async ({
  page,
}) => {
  await openScene(page, sceneState());
  const pet = page.locator(".pet").first();
  await pet.click();
  await expect(pet).toHaveAttribute("data-state", "happy");
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: true, idle: true }, "*"),
  );
  await expect(pet).toHaveAttribute("data-state", "happy");
  await expect(page.getByText("Quiet time")).toHaveCount(0);
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: false }, "*"),
  );
  await expect(page.locator(".scene")).toHaveAttribute("data-paused", "true");
  const visual = () =>
    pet.evaluate((node) => ({
      transform: getComputedStyle(node).transform,
      frame: getComputedStyle(node.querySelector(".sprite")!)
        .backgroundPositionX,
      body: getComputedStyle(node.querySelector(".pet-art")!).transform,
      shadow: getComputedStyle(node.querySelector(".pet-shadow")!).transform,
    }));
  const before = await visual();
  await page.waitForTimeout(500);
  expect(await visual()).toEqual(before);
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: true }, "*"),
  );
  await expect(page.locator(".scene")).toHaveAttribute("data-paused", "false");
  for (const event of ["welcome", "save", "errors", "fixed"])
    await page.evaluate(
      (event) => window.postMessage({ type: "reaction", event }, "*"),
      event,
    );
  await expect(page.locator(".bubble")).toHaveCount(0);
  await expect(pet).toHaveAttribute("data-state", "happy");
});

test("twenty companions stay local and stop animation work while paused", async ({
  page,
}) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:4173/"))
      externalRequests.push(request.url());
  });
  await openScene(page, sceneState(20));
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const metric = async () => {
    const result = await session.send("Performance.getMetrics");
    return Object.fromEntries(
      result.metrics.map((item) => [item.name, item.value]),
    );
  };
  const before = await metric();
  await page.waitForTimeout(1200);
  const active = await metric();
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: false }, "*"),
  );
  await expect(page.locator(".scene")).toHaveAttribute("data-paused", "true");
  const pausedBefore = await metric();
  await page.waitForTimeout(1200);
  const pausedAfter = await metric();
  const report = {
    pets: 20,
    sampleSeconds: 1.2,
    activeTaskSeconds: active.TaskDuration - before.TaskDuration,
    pausedTaskSeconds: pausedAfter.TaskDuration - pausedBefore.TaskDuration,
    heapMiB: pausedAfter.JSHeapUsedSize / 1024 / 1024,
    externalRequests,
  };
  await test.info().attach("performance.json", {
    body: JSON.stringify(report, null, 2),
    contentType: "application/json",
  });
  expect(externalRequests).toEqual([]);
});

for (const character of catalog.characters)
  test(`${character.name} can be lifted, dropped and caught again`, async ({
    page,
  }) => {
    const state = sceneState();
    state.pets[0].species = character.id;
    state.pets[0].name = character.name;
    await openScene(page, state);
    const pet = page.locator(".pet").first();
    await expect(page.locator(".background")).toHaveCSS("height", "800px");
    const initial = (await pet.boundingBox())!;
    const lift = async (x: number, y: number) => {
      const box = (await pet.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 6 });
      await expect(pet).toHaveAttribute("data-state", "held");
    };
    await lift(
      initial.x + initial.width / 2,
      initial.y + initial.height / 2 - 200,
    );
    expect((await pet.boundingBox())!.y).toBeLessThan(initial.y - 150);
    await expect(pet.locator(".sprite")).toHaveCSS(
      "background-image",
      new RegExp(character.animations.held.spriteSheet.replaceAll(".", "\\.")),
    );
    await page.screenshot({ path: `test-results/${character.id}-held.png` });
    await page.mouse.up();
    await expect(pet).toHaveAttribute("data-state", "fall");
    await expect(pet.locator(".sprite")).toHaveCSS(
      "background-image",
      new RegExp(character.animations.fall.spriteSheet.replaceAll(".", "\\.")),
    );
    const air = (await pet.boundingBox())!;
    await lift(air.x + air.width / 2, air.y + air.height / 2 - 30);
    await page.mouse.up();
    await page.evaluate(() =>
      window.postMessage({ type: "runtime", active: false }, "*"),
    );
    await expect(page.locator(".scene")).toHaveAttribute("data-paused", "true");
    await page.screenshot({ path: `test-results/${character.id}-falling.png` });
    const paused = (await pet.boundingBox())!;
    await page.waitForTimeout(200);
    expect((await pet.boundingBox())!.y).toBe(paused.y);
    await page.evaluate(() =>
      window.postMessage({ type: "runtime", active: true }, "*"),
    );
    await expect(pet).toHaveAttribute("data-state", "idle");
    expect((await pet.boundingBox())!.y).toBeCloseTo(initial.y, 0);
    await pet.click();
    await expect(pet).toHaveAttribute("data-state", "happy");
    await page.setViewportSize({ width: 320, height: 300 });
    await expect(page.locator(".scene")).toHaveCSS("width", "320px");
    await expect(page.locator(".background")).toHaveCSS("height", "300px");
    const narrow = (await pet.boundingBox())!;
    await lift(narrow.x + narrow.width / 2, narrow.y + narrow.height / 2 - 90);
    await page.mouse.up();
    await expect(pet).toHaveAttribute("data-state", "idle");
    expect((await pet.boundingBox())!.y).toBeCloseTo(narrow.y, 0);
    const saved = await page.evaluate(
      () => JSON.parse(localStorage.getItem("anime-pets-preview")!) as State,
    );
    expect(saved.pets[0]).not.toHaveProperty("lift");
  });
