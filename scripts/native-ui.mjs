import { chromium, expect } from "@playwright/test";
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";

import catalog from "../assets/catalog.json" with { type: "json" };

await build({
  entryPoints: ["scripts/native-ui-host.ts"],
  outfile: "dist/native-ui-host.cjs",
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["vscode"],
});
const profile = await mkdtemp(join(tmpdir(), "anime-pets-native-ui-"));
const signal = join(profile, "done");
const server = createServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
await new Promise((resolve) => server.close(resolve));
const executable =
  process.env.VSCODE_EXECUTABLE ??
  "/Applications/Visual Studio Code.app/Contents/MacOS/Code";
const child = spawn(
  executable,
  [
    `--extensionDevelopmentPath=${resolve(".")}`,
    `--extensionTestsPath=${resolve("dist/native-ui-host.cjs")}`,
    `--user-data-dir=${profile}`,
    `--extensions-dir=${join(profile, "extensions")}`,
    `--remote-debugging-port=${port}`,
    "--skip-welcome",
    "--skip-release-notes",
    "--disable-updates",
    "--disable-workspace-trust",
    "--disable-telemetry",
    "--no-sandbox",
  ],
  {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "",
      ANIME_PETS_UI_SIGNAL: signal,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Native UI host timed out: ${logs.slice(-2000)}`)),
      30000,
    );
    const collect = (chunk) => {
      logs += String(chunk);
      if (logs.includes("ANIME_PETS_NATIVE_UI_READY")) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(
        new Error(`Native host exited early: ${code}\n${logs.slice(-2000)}`),
      );
    });
  });
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const page = browser
    .contexts()
    .flatMap((context) => context.pages())
    .find((page) => page.url().includes("workbench.html"));
  expect(page).toBeTruthy();
  const header = page.locator(".pane-header").filter({ hasText: "Anime Pets" });
  await expect(header).toBeVisible();
  await expect(header).toHaveText("Anime Pets");
  // Move both pointer and focus outside the sidebar: title actions must remain visible.
  await page.mouse.click(800, 200);
  await page.mouse.move(900, 300);
  await expect(header).toHaveClass(/actions-always-visible/);
  const add = header.getByRole("button", {
    name: "Add Character",
    exact: true,
  });
  const environment = header.getByRole("button", {
    name: "Background",
    exact: true,
  });
  await expect(add).toBeVisible();
  await expect(environment).toBeVisible();
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/native-sidebar-buttons.png" });
  let scene;
  await expect
    .poll(async () => {
      for (const frame of page.frames())
        if (await frame.locator(".scene").count()) {
          scene = frame;
          return true;
        }
      return false;
    })
    .toBe(true);
  const assertFit = async () => {
    expect(
      await scene.evaluate(() => {
        const rect = document.querySelector(".scene").getBoundingClientRect();
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          viewportWidth: innerWidth,
          viewportHeight: innerHeight,
        };
      }),
    ).toEqual(expect.objectContaining({ x: 0, y: 0 }));
    expect(
      await scene.evaluate(() => {
        const rect = document.querySelector(".scene").getBoundingClientRect();
        return (
          rect.width === innerWidth &&
          rect.height === innerHeight &&
          document.documentElement.scrollHeight === innerHeight &&
          document.documentElement.scrollWidth === innerWidth
        );
      }),
    ).toBe(true);
    expect(
      await scene.evaluate(() => {
        const image = document.querySelector(".background");
        if (!image) return true;
        const sceneRect = document
          .querySelector(".scene")
          .getBoundingClientRect();
        const imageRect = image.getBoundingClientRect();
        return (
          imageRect.left <= sceneRect.left + 1 &&
          imageRect.top <= sceneRect.top + 1 &&
          imageRect.right >= sceneRect.right - 1 &&
          imageRect.bottom >= sceneRect.bottom - 1
        );
      }),
    ).toBe(true);
    await expect(
      scene.locator(".controls, .catalog, input, select"),
    ).toHaveCount(0);
  };
  await assertFit();
  const picker = page.locator(".quick-input-widget");
  const choose = async (label, closes = true) => {
    await picker.locator("input").fill(label);
    await picker.locator("input").press("Enter");
    if (closes) await expect(picker).toBeHidden();
  };
  await add.click();
  await expect(picker).toBeVisible();
  await expect(
    picker.locator(".quick-input-list .monaco-list-row"),
  ).toHaveCount(catalog.characters.length);
  await page.screenshot({ path: "test-results/native-character-picker.png" });
  await page.keyboard.press("Escape");
  await expect(scene.locator(".pet")).toHaveCount(1);
  await add.click();
  await choose("Gojo");
  await expect(scene.locator(".pet")).toHaveCount(2);
  await environment.click();
  await expect(picker).toBeVisible();
  await expect(
    picker.locator(".quick-input-list .monaco-list-row"),
  ).toHaveCount(catalog.backgrounds.length + 1);
  await page.screenshot({ path: "test-results/native-background-picker.png" });
  await page.keyboard.press("Escape");
  await expect(scene.locator(".background")).toHaveAttribute(
    "src",
    /japanese-room/,
  );
  for (const [label, id] of [
    ["Sakura Park", "sakura-park"],
    ["Night Tokyo", "night-tokyo"],
    ["No Background", "none"],
    ["Japanese Room", "japanese-room"],
  ]) {
    await environment.click();
    await choose(label);
    await expect(scene.locator(".scene")).toHaveAttribute(
      "data-background",
      id,
    );
    await assertFit();
  }
  const remove = header.getByRole("button", {
    name: "Remove Character",
    exact: true,
  });
  await remove.click();
  await choose("Gojo");
  await expect(scene.locator(".pet")).toHaveCount(1);
  await add.click();
  await choose("Luffy");
  await expect(scene.locator(".pet")).toHaveCount(2);
  // Renaming uses the native Command Palette, Quick Pick and input box.
  await page.keyboard.press(
    process.platform === "darwin" ? "Meta+Shift+P" : "Control+Shift+P",
  );
  await choose(">Anime Pets: Rename Character", false);
  await expect(picker).toBeVisible();
  await choose("Luffy", false);
  await expect(picker.locator(".quick-input-title")).toHaveText(
    "Character Name",
  );
  await choose("Captain");
  await expect(scene.locator('.pet[aria-label^="Captain:"]')).toHaveCount(1);
  await page.mouse.click(800, 200);
  await page.mouse.move(900, 300);
  await expect(add).toBeVisible();
  await assertFit();
  const random = header.getByRole("button", {
    name: "Add Random Character",
    exact: true,
  });
  const clear = header.getByRole("button", {
    name: "Remove All Characters",
    exact: true,
  });
  await expect(random).toBeVisible();
  await expect(clear).toBeVisible();
  await expect(random).toHaveClass(/codicon-question/);
  expect(
    await random.evaluate((node) => getComputedStyle(node, "::before").content),
  ).not.toBe("none");
  await random.click();
  await expect(scene.locator(".pet")).toHaveCount(3);
  await expect(picker).toBeHidden();
  const species = await scene
    .locator(".pet")
    .last()
    .getAttribute("data-species");
  expect(catalog.characters.map((character) => character.id)).toContain(
    species,
  );
  await clear.click();
  await expect(scene.locator(".pet")).toHaveCount(0);
  await expect(scene.locator(".empty-scene")).toHaveCount(0);
  await expect(scene.locator(".scene")).toHaveAttribute(
    "data-background",
    "japanese-room",
  );
  await random.click();
  await expect(scene.locator(".pet")).toHaveCount(1);
  await page.screenshot({ path: "test-results/native-sidebar-full-scene.png" });
  process.stdout.write("ANIME_PETS_NATIVE_UI_PASSED\n");
} finally {
  await writeFile(signal, "done");
  await writeFile(join(profile, "native-ui.log"), logs);
  await browser?.close();
  child.kill();
}
