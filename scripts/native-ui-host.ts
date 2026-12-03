import { existsSync } from "node:fs";
import process from "node:process";
import * as vscode from "vscode";

export async function run() {
  await vscode.extensions
    .getExtension("anime-pets-local.anime-pets")!
    .activate();
  await vscode.commands.executeCommand("vscode.moveViews", {
    viewIds: ["animePets.scene"],
    destinationId: "workbench.view.explorer",
  });
  await vscode.commands.executeCommand("animePets.sidebar");
  process.stdout.write("ANIME_PETS_NATIVE_UI_READY\n");
  const signal = process.env.ANIME_PETS_UI_SIGNAL!;
  for (let attempt = 0; attempt < 400 && !existsSync(signal); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
