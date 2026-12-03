import assert from 'node:assert/strict';
import process from 'node:process';
import * as vscode from 'vscode';

export async function run() {
  const extension = vscode.extensions.getExtension('anime-pets-local.anime-pets');
  assert.ok(extension, 'Extension must be discovered');
  await extension.activate();
  assert.ok(extension.isActive, 'Extension must activate');
  const commands = await vscode.commands.getCommands(true);
  assert.ok(commands.includes('animePets.open'));
  assert.ok(commands.includes('animePets.sidebar'));
  await vscode.commands.executeCommand('animePets.open');
  for (
    let attempt = 0;
    attempt < 100 &&
    !vscode.window.tabGroups.all.some((group) =>
      group.tabs.some((tab) => tab.label === 'Anime Pets')
    );
    attempt++
  )
    await new Promise((resolve) => setTimeout(resolve, 50));
  assert.ok(
    vscode.window.tabGroups.all.some((group) =>
      group.tabs.some((tab) => tab.label === 'Anime Pets')
    ),
    'Scene panel must open'
  );
  await vscode.commands.executeCommand('animePets.sidebar');
  const document = await vscode.workspace.openTextDocument({
    content: 'const answer = 42;',
    language: 'typescript'
  });
  await vscode.window.showTextDocument(document);
  const diagnostics = vscode.languages.createDiagnosticCollection('anime-pets-smoke');
  diagnostics.set(document.uri, [
    new vscode.Diagnostic(
      new vscode.Range(0, 0, 0, 5),
      'Smoke error',
      vscode.DiagnosticSeverity.Error
    )
  ]);
  assert.equal(
    vscode.languages.getDiagnostics(document.uri).filter((d) => d.message === 'Smoke error').length,
    1
  );
  diagnostics.clear();
  diagnostics.dispose();
  await vscode.commands.executeCommand('animePets.open');
  await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
  await vscode.commands.executeCommand('animePets.open');
  process.stdout.write('ANIME_PETS_EXTENSION_SMOKE_PASSED\n');
}
