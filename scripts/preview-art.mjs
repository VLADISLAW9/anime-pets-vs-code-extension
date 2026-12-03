import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import process from "node:process";

// Capture the real production webview, with a reproducible lineup for art review.
const server = spawn(
  process.execPath,
  ["--import", "tsx", "scripts/preview.ts"],
  {
    stdio: "inherit",
  },
);
let browser;
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode !== null) throw new Error("Preview server stopped");
    try {
      if ((await fetch("http://127.0.0.1:4173/")).ok) break;
    } catch {
      /* Wait for the preview server to bind. */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await mkdir("output/art-redraw", { recursive: true });
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const background of ["japanese-room", "sakura-park", "night-tokyo"]) {
    for (const width of [1100, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("http://127.0.0.1:4173/");
      await page.evaluate((background) => {
        localStorage.setItem(
          "anime-pets-preview",
          JSON.stringify({
            version: 1,
            settings: { background },
            pets: ["naruto", "gojo", "luffy"].map((species, index) => ({
              id: `art-${species}`,
              species,
              name: species,
              x: [0.06, 0.5, 0.94][index],
            })),
          }),
        );
      }, background);
      await page.reload();
      await page.locator(".pet").last().waitFor();
      await page.evaluate(() =>
        window.postMessage({ type: "runtime", active: false }, "*"),
      );
      await page.waitForFunction(
        () => document.querySelector(".scene")?.dataset.paused === "true",
      );
      await page.locator(".background").evaluate((image) => image.decode());
      // Let CSS background images finish decoding before taking the capture.
      await page.evaluate(async () => {
        await Promise.all(
          [...document.querySelectorAll(".sprite")].map(async (sprite) => {
            const url = getComputedStyle(sprite).backgroundImage.match(
              /url\(["']?(.*?)["']?\)/,
            )?.[1];
            const image = new Image();
            image.src = url;
            await image.decode();
          }),
        );
      });
      await page
        .locator(".scene")
        .screenshot({ path: `output/art-redraw/${background}-${width}.png` });
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser?.close();
  server.kill();
}
