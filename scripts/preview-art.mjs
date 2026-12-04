import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import process from "node:process";

// Capture the real production webview, with a reproducible lineup for art review.
const server = spawn(
  process.execPath,
  ["--import", "tsx", "scripts/preview.ts"],
  {
    stdio: "inherit",
  },
);
const catalog = JSON.parse(await readFile("assets/catalog.json", "utf8"));
const previewDirectory = "test-results/art-preview";
const character = process.argv[2];
const lineup = character ? ["naruto", character] : ["naruto", "gojo", "luffy"];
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
  await mkdir(previewDirectory, { recursive: true });
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const { id: background } of catalog.backgrounds) {
    for (const width of [1100, 320]) {
      await page.setViewportSize({
        width,
        height: character ? (width === 320 ? 300 : 620) : 800,
      });
      await page.goto("http://127.0.0.1:4173/");
      await page.evaluate(
        ({ background, lineup }) => {
          localStorage.setItem(
            "anime-pets-preview",
            JSON.stringify({
              version: 1,
              settings: { background },
              pets: lineup.map((species, index) => ({
                id: `art-${species}`,
                species,
                name: species,
                x: (index + 1) / (lineup.length + 1),
              })),
            }),
          );
        },
        { background, lineup },
      );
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
      await page.locator(".scene").screenshot({
        path: `${previewDirectory}/${character ? `${character}-` : ""}${background}-${width}.png`,
      });
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser?.close();
  server.kill();
}
