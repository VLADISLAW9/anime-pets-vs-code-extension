import { chromium, expect } from "@playwright/test";
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";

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
  const header = page
    .locator(".pane-header")
    .filter({ hasText: "Anime Pets: Companions" });
  await expect(header).toBeVisible();
  // Move both pointer and focus outside the sidebar: title actions must remain visible.
  await page.mouse.click(800, 200);
  await page.mouse.move(900, 300);
  await expect(header).toHaveClass(/actions-always-visible/);
  const add = header.getByRole("button", {
    name: "Добавить персонажа",
    exact: true,
  });
  const environment = header.getByRole("button", {
    name: "Окружение",
    exact: true,
  });
  await expect(add).toBeVisible();
  await expect(environment).toBeVisible();
  await mkdir("test-results", { recursive: true });
  await page.screenshot({ path: "test-results/native-sidebar-buttons.png" });
  await add.click();
  let scene;
  await expect
    .poll(async () => {
      for (const frame of page.frames()) {
        if ((await frame.locator(".catalog .card").count()) === 3) {
          scene = frame;
          return true;
        }
      }
      return false;
    })
    .toBe(true);
  await scene
    .locator(".catalog .card")
    .nth(1)
    .getByRole("button", { name: "Добавить", exact: true })
    .click();
  await expect(scene.locator(".pet")).toHaveCount(2);
  await environment.click();
  await scene
    .getByRole("button", { name: "Ночной Токио", exact: true })
    .click();
  await expect(scene.locator(".background")).toHaveAttribute(
    "src",
    /night-tokyo/,
  );
  await environment.click();
  await page.mouse.click(800, 200);
  await page.mouse.move(900, 300);
  await expect(add).toBeVisible();
  await page.screenshot({ path: "test-results/native-sidebar-added-pet.png" });
  process.stdout.write("ANIME_PETS_NATIVE_UI_PASSED\n");
} finally {
  await writeFile(signal, "done");
  await writeFile(join(profile, "native-ui.log"), logs);
  await browser?.close();
  child.kill();
}
