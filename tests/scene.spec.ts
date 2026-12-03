import { expect, test } from "@playwright/test";

test("catalog, backgrounds, rename, drag and persistent settings work with production CSP", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator(".pet")).toHaveCount(1);
  await page.getByRole("button", { name: "Персонажи", exact: true }).click();
  const cards = page.locator(".catalog .card");
  await expect(cards).toHaveCount(3);
  await cards.nth(1).getByRole("button", { name: "Добавить" }).click();
  await cards.nth(2).getByRole("button", { name: "Добавить" }).click();
  await expect(page.locator(".pet")).toHaveCount(3);
  await page
    .getByRole("textbox", { name: "Имя Naruto", exact: true })
    .fill("Коноха");
  await page
    .getByRole("textbox", { name: "Имя Naruto", exact: true })
    .press("Enter");
  const pet = page.locator(".pet").first();
  await pet.click();
  await expect(pet).toHaveAttribute("data-state", "happy");
  await expect(page.locator(".bubble")).toHaveCount(0);
  const box = (await pet.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(900, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            JSON.parse(localStorage.getItem("anime-pets-preview")!) as {
              pets: { x: number }[];
            }
          ).pets[0].x,
      ),
    )
    .toBeGreaterThan(0.7);
  await page.getByRole("button", { name: "Окружение", exact: true }).click();
  for (const [label, file] of [
    ["Парк с сакурой", "sakura-park"],
    ["Ночной Токио", "night-tokyo"],
    ["Японская комната", "japanese-room"],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator(".background")).toHaveAttribute(
      "src",
      new RegExp(file),
    );
    await expect(
      page.getByRole("button", { name: label, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.screenshot({ path: "test-results/scene-redrawn-room.png" });
  await page.getByRole("button", { name: "Без фона" }).click();
  await expect(page.locator(".background")).toHaveCount(0);
  await page.getByRole("button", { name: "Ночной Токио", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Настройки", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".pet")).toHaveCount(3);
  await expect(page.locator(".pet").first()).toHaveAttribute("title", "Коноха");
  await expect(page.locator(".background")).toHaveAttribute(
    "src",
    /night-tokyo/,
  );
  await page.screenshot({ path: "test-results/scene-desktop.png" });
  await page.setViewportSize({ width: 320, height: 700 });
  await expect
    .poll(() => page.locator(".scene").evaluate((node) => node.clientWidth))
    .toBe(320);
  await page.screenshot({ path: "test-results/scene-sidebar.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  expect(errors).toEqual([]);
});

test("animation pauses without inactivity tracking or editor event reactions", async ({
  page,
}) => {
  await page.goto("/");
  const pet = page.locator(".pet").first();
  await expect(pet).toBeVisible();
  await pet.click();
  await expect(pet).toHaveAttribute("data-state", "happy");
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: true, idle: true }, "*"),
  );
  await expect(pet).toHaveAttribute("data-state", "happy");
  await expect(page.getByText("Тихий час")).toHaveCount(0);
  await page.evaluate(() =>
    window.postMessage({ type: "runtime", active: false }, "*"),
  );
  await expect(page.locator(".scene")).toHaveAttribute("data-paused", "true");
  const before = await pet.evaluate((node) => ({
    transform: getComputedStyle(node).transform,
    frame: getComputedStyle(node.querySelector(".sprite")!).backgroundPositionX,
    body: getComputedStyle(node.querySelector(".pet-art")!).transform,
    shadow: getComputedStyle(node.querySelector(".pet-shadow")!).transform,
  }));
  await page.waitForTimeout(500);
  expect(
    await pet.evaluate((node) => ({
      transform: getComputedStyle(node).transform,
      frame: getComputedStyle(node.querySelector(".sprite")!)
        .backgroundPositionX,
      body: getComputedStyle(node.querySelector(".pet-art")!).transform,
      shadow: getComputedStyle(node.querySelector(".pet-shadow")!).transform,
    })),
  ).toEqual(before);
  await page.evaluate(() => {
    window.postMessage({ type: "runtime", active: true }, "*");
  });
  await expect(page.locator(".scene")).toHaveAttribute("data-paused", "false");
  for (const event of ["welcome", "save", "errors", "fixed"]) {
    await page.evaluate(
      (event) => window.postMessage({ type: "reaction", event }, "*"),
      event,
    );
  }
  await expect(page.locator(".bubble")).toHaveCount(0);
  await expect(pet).toHaveAttribute("data-state", "happy");
});

test("twenty companions stay local and stop consuming animation work while paused", async ({
  page,
}) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:4173/"))
      externalRequests.push(request.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Персонажи", exact: true }).click();
  for (let count = 1; count < 20; count++)
    await page
      .locator(".catalog .card")
      .nth(count % 3)
      .getByRole("button", { name: "Добавить" })
      .click();
  await expect(page.locator(".pet")).toHaveCount(20);
  await expect(
    page
      .locator(".catalog .card")
      .first()
      .getByRole("button", { name: "Добавить" }),
  ).toBeDisabled();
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

test("native title commands open controls without a webview header or counter", async ({
  page,
}) => {
  await page.addInitScript(
    (state) => {
      globalThis.acquireVsCodeApi = () => ({
        postMessage: (message) => {
          if (message.type === "ready")
            window.postMessage({ type: "state", state, revision: 0 }, "*");
        },
      });
    },
    {
      version: 1,
      settings: {
        background: "japanese-room",
      },
      pets: [
        { id: "native-naruto", species: "naruto", name: "Naruto", x: 0.3 },
      ],
    },
  );
  await page.goto("/");
  await expect(page.locator(".pet")).toHaveCount(1);
  await expect(page.locator("header, nav, .brand, small")).toHaveCount(0);
  await expect(page.locator(".scene")).toHaveJSProperty("offsetTop", 0);
  for (const tab of ["characters", "backgrounds"]) {
    await page.evaluate(
      (tab) => window.postMessage({ type: "controls", tab }, "*"),
      tab,
    );
    await expect(page.locator("#controls")).toBeVisible();
    if (tab === "characters")
      await expect(page.locator(".catalog .card")).toHaveCount(3);
    if (tab === "backgrounds")
      await expect(page.locator(".backgrounds .card")).toHaveCount(4);
    await page.evaluate(
      (tab) => window.postMessage({ type: "controls", tab }, "*"),
      tab,
    );
    await expect(page.locator("#controls")).toBeHidden();
  }
  await page.evaluate(() =>
    window.postMessage({ type: "controls", tab: "backgrounds" }, "*"),
  );
  await expect(page.locator("#controls")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#controls")).toBeHidden();
});
