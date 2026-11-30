/**
 * DevOps Workspace Browser Tests
 *
 * Each test drives the built application in a real browser and compares the
 * visible result with hand-written expected .env text and Git command strings.
 * No DevOps engine is imported and no generated command is executed.
 */

import { before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import {
  openWorkspace,
  startWorkspaceBrowser,
  verifyWorkspaceLayouts,
} from './browser.mjs';

const browserName = process.env.DEVFORGE_TEST_BROWSER || 'chromium';
let session;

before(async (t) => {
  session = await startWorkspaceBrowser(t, browserName, {
    origin: process.env.DEVFORGE_WORKSPACE_ORIGIN,
  });
});

const envFixture = [
  '# DevForge fixture',
  'APP_NAME=DevForge',
  'APP_PORT=3000',
  'EMPTY_VALUE=',
  'LEADING_ZERO=00123',
  'BOOLEAN_TEXT=false',
  'QUOTED_VALUE="hello world"',
  "SINGLE_QUOTED='hello world'",
  'EQUALS_VALUE=a=b=c',
  'UNICODE_VALUE="नमस्ते 🌍"',
  'INLINE=value # note',
  'HASH_VALUE=abc#def',
  'API_KEY=demo_test_value_123',
  'DB_PASSWORD=example_not_a_real_password',
  '# trailing comment',
].join('\n');

async function expectDownload(page, trigger, filename, expected) {
  const pending = page.waitForEvent('download');
  await trigger.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(filename);
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(normalize(await readFile(await download.path(), 'utf8'))).toBe(
    normalize(expected),
  );
}

async function expectClipboard(context, page, trigger, expected, status) {
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await trigger.click();
  await expect(status).toHaveText('Copied to clipboard.');
  const normalize = (value) => value.replace(/\r\n/g, '\n');
  expect(
    normalize(await page.evaluate(() => navigator.clipboard.readText())),
  ).toBe(normalize(expected));
}

function watchRequests(page) {
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  return requests;
}

async function expectLocalOnly(page, requests) {
  const resources = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((url) => !url.startsWith(location.origin)),
  );
  const external = [...requests, ...resources].filter(
    (url) =>
      !url.startsWith(session.origin) &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:'),
  );
  expect(external).toEqual([]);
}

async function expectNoSensitiveStorage(page, secrets) {
  const stored = await page.evaluate(async () => {
    const values = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      values.push(key, localStorage.getItem(key));
    }
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      values.push(key, sessionStorage.getItem(key));
    }
    const databases =
      typeof indexedDB.databases === 'function'
        ? (await indexedDB.databases()).map((database) => database.name)
        : [];
    return {
      values: values.join('\n'),
      databases,
      href: location.href,
    };
  });
  expect(stored.databases).toEqual([]);
  for (const secret of secrets) {
    expect(stored.values).not.toContain(secret);
    expect(stored.href).not.toContain(secret);
  }
}

async function runEnv(page, source, operation = 'Format & Detect Duplicates') {
  await page.locator('#env-source').fill(source);
  await page.locator('#env-operation').selectOption(operation);
  await page.locator('#env-run').click();
  await expect(page.locator('#env-status')).toContainText(/Completed|Error:/, {
    timeout: 15000,
  });
  return page.locator('#env-output').inputValue();
}

async function runGit(page) {
  await page.locator('#git-run').click();
  await expect(page.locator('#git-status')).toContainText(/generated|Error:/, {
    timeout: 15000,
  });
  return page.locator('#git-output').inputValue();
}

test('.env File Editor parses, edits, masks and exports exact dotenv text', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'env-editor',
  );
  const requests = watchRequests(page);
  const consoleMessages = [];
  page.on('console', (message) => consoleMessages.push(message.text()));
  const source = page.locator('#env-source');
  const output = page.locator('#env-output');
  const status = page.locator('#env-status');
  const panel = page.locator('#env-var-panel');

  await expect(source).toHaveAttribute('aria-label', '.env source');
  await expect(page.locator('#env-operation')).toHaveValue(
    'Format & Detect Duplicates',
  );
  await expect(page.locator('#env-run')).toBeVisible();
  await expect(page.locator('#env-file')).toHaveCount(1);
  await expect(page.locator('#env-example')).toBeVisible();
  await expect(page.locator('#env-copy')).toBeDisabled();
  await expect(page.locator('#env-download')).toBeDisabled();
  await expect(panel).toBeHidden();
  expect(await source.inputValue()).toContain('APP_NAME=DevForge');

  const formatted = await runEnv(page, envFixture);
  expect(formatted).toBe(envFixture);
  await expect(status).toHaveText(
    'Completed. Output matches the current .env source.',
  );
  await expect(page.locator('#env-badge')).toHaveText('FORMATTED');
  await expect(panel).toBeVisible();
  await expect(page.locator('#env-var-badge')).toContainText('13 variables');
  await expect(page.locator('#env-var-status')).toHaveText(
    'Structured variables match the .env source.',
  );

  await expect(
    page.locator(
      '#env-var-rows input[aria-label="Sensitive value for API_KEY"]',
    ),
  ).toHaveAttribute('type', 'password');
  await expect(
    page.locator(
      '#env-var-rows input[aria-label="Sensitive value for DB_PASSWORD"]',
    ),
  ).toHaveAttribute('type', 'password');
  await expect(
    page.locator('#env-var-rows input[aria-label="Value for APP_NAME"]'),
  ).toHaveAttribute('type', 'text');
  const maskedPreview = await page.locator('#env-masked-preview').textContent();
  expect(maskedPreview).toContain('API_KEY=********');
  expect(maskedPreview).toContain('DB_PASSWORD=********');
  // Independently verify each raw secret value is absent from the masked preview.
  expect(maskedPreview).not.toContain('demo_test_value_123');
  expect(maskedPreview).not.toContain('example_not_a_real_password');
  // Non-secret values remain visible in the masked preview.
  expect(maskedPreview).toContain('APP_NAME=DevForge');

  await page.locator('#env-show-secrets').check();
  await expect(
    page.locator('#env-var-rows input[aria-label="Value for API_KEY"]'),
  ).toHaveAttribute('type', 'text');
  await expect(
    page.locator('#env-var-rows input[aria-label="Value for DB_PASSWORD"]'),
  ).toHaveAttribute('type', 'text');
  await page.locator('#env-show-secrets').uncheck();
  await expect(
    page.locator(
      '#env-var-rows input[aria-label="Sensitive value for API_KEY"]',
    ),
  ).toHaveAttribute('type', 'password');

  // Editing an existing value regenerates the source without losing comments.
  const portRow = page.locator('.devops-var-row').nth(1);
  await expect(portRow.locator('.devops-var-key input')).toHaveValue(
    'APP_PORT',
  );
  await portRow.locator('.devops-var-value input').fill('4000');
  await portRow.locator('.devops-var-value input').dispatchEvent('change');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Variable value updated');
  expect(await source.inputValue()).toContain('APP_PORT=4000');
  expect(await source.inputValue()).toContain('# DevForge fixture');
  expect(await source.inputValue()).toContain('# trailing comment');
  expect(await runEnv(page, await source.inputValue())).toContain(
    'APP_PORT=4000',
  );

  // Adding and removing a variable preserves unrelated entries and comments.
  await page.locator('#env-add-var').click();
  const newRow = page.locator('.devops-var-row').last();
  await expect(newRow.locator('.devops-var-key input')).toHaveValue(
    'NEW_VARIABLE',
  );
  await newRow.locator('.devops-var-key input').fill('EXTRA_VALUE');
  await newRow.locator('.devops-var-key input').dispatchEvent('change');
  await page
    .locator('.devops-var-row')
    .last()
    .locator('.devops-var-value input')
    .fill('42');
  await page
    .locator('.devops-var-row')
    .last()
    .locator('.devops-var-value input')
    .dispatchEvent('change');
  expect(await source.inputValue()).toContain('EXTRA_VALUE=42');
  await page
    .getByRole('button', { name: 'Remove variable EXTRA_VALUE' })
    .click();
  expect(await source.inputValue()).not.toContain('EXTRA_VALUE');
  expect(await source.inputValue()).toContain('APP_NAME=DevForge');
  expect(await source.inputValue()).toContain('# trailing comment');

  // Duplicate and invalid lines are reported, never silently dropped.
  const duplicateSource = [
    'PORT=3000',
    'PORT=8080',
    '1BAD=no',
    'NOTICE=ok',
    '# kept',
  ].join('\n');
  const duplicateOutput = await runEnv(page, duplicateSource);
  expect(duplicateOutput).toBe(
    [
      '# [DevForge Notice: Duplicate keys detected: PORT. All entries are preserved; JSON conversion uses the last value.]',
      '# [DevForge Warning: Invalid .env lines preserved: line 3: Invalid variable name "1BAD"]',
      '',
      'PORT=3000',
      'PORT=8080',
      '1BAD=no',
      'NOTICE=ok',
      '# kept',
    ].join('\n'),
  );
  await expect(status).toContainText('Duplicate keys detected: PORT');
  await expect(page.locator('#env-var-status')).toContainText(
    'Duplicate keys detected: PORT',
  );
  await expect(page.locator('#env-var-badge')).toContainText('duplicate');
  await expect(page.locator('#env-var-badge')).toHaveClass(/is-warn/);

  await page.locator('#env-operation').selectOption('Convert to JSON');
  await page.locator('#env-run').click();
  await expect(status).toContainText('Error:');
  await expect(output).toHaveValue('');
  await expect(panel).toBeHidden();
  await expect(page.locator('#env-badge')).toHaveText('ERROR');

  const jsonSource = [
    'PORT=3000',
    'API_KEY=demo_test_value_123',
    'QUOTED_VALUE="hello world"',
    'EMPTY_VALUE=',
  ].join('\n');
  const jsonOutput = await runEnv(page, jsonSource, 'Convert to JSON');
  expect(jsonOutput).toBe(
    JSON.stringify(
      {
        PORT: '3000',
        API_KEY: 'demo_test_value_123',
        QUOTED_VALUE: 'hello world',
        EMPTY_VALUE: '',
      },
      null,
      2,
    ),
  );
  await expect(page.locator('#env-badge')).toHaveText('JSON');

  const exampleSource = [
    '# sample',
    'APP_NAME=DevForge',
    'API_KEY=demo_test_value_123',
  ].join('\n');
  const exampleOutput = await runEnv(
    page,
    exampleSource,
    'Generate .env.example',
  );
  expect(exampleOutput).toBe(
    [
      '# sample',
      'APP_NAME=your_app_name_here',
      'API_KEY=your_api_key_here',
    ].join('\n'),
  );
  await expect(page.locator('#env-badge')).toHaveText('.env.example');
  expect(exampleOutput).not.toContain('demo_test_value_123');

  // CRLF, UTF-8 BOM, escaped quotes and multiline values.
  const crlf = await runEnv(page, 'A=1\r\nB=2');
  expect(crlf).toBe('A=1\nB=2');
  const bom = await runEnv(page, '\uFEFFA=1');
  expect(bom).toBe('A=1');
  const escaped = await runEnv(page, 'ESCAPED="he said \\"hi\\""');
  expect(escaped).toBe('ESCAPED="he said \\"hi\\""');
  const multiline = await runEnv(page, 'MULTI="line one\nline two"');
  expect(multiline).toBe('MULTI="line one\\nline two"');

  // Empty input fails without preserving a previous success.
  const emptyOutput = await runEnv(page, '');
  expect(emptyOutput).toBe('');
  await expect(status).toContainText('Error:');
  await expect(panel).toBeHidden();

  const fresh = await runEnv(page, envFixture);
  expect(fresh).toBe(envFixture);
  await expectClipboard(
    context,
    page,
    page.locator('#env-copy'),
    envFixture,
    status,
  );
  await expectDownload(
    page,
    page.locator('#env-download'),
    'devforge-env-export.env',
    envFixture,
  );

  // Local file import uses the same parser.
  const importedSource = 'IMPORTED_KEY=imported_value\nEMPTY_IMPORT=';
  await page.locator('#env-file').setInputFiles({
    name: 'sample.env',
    mimeType: 'text/plain',
    buffer: Buffer.from(importedSource, 'utf8'),
  });
  await expect(source).toHaveValue(importedSource);
  await expect(status).toContainText('Imported sample.env');
  expect(await runEnv(page, await source.inputValue())).toBe(importedSource);

  // Stale output protection on source changes.
  await source.fill('CHANGED=value');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Input changed');
  await expect(panel).toBeHidden();

  // Example, Clear and Reset Defaults.
  await page.locator('#env-example').click();
  expect(await source.inputValue()).toContain('UNICODE_VALUE="नमस्ते 🌍"');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Example loaded');

  const rerun = await runEnv(page, await source.inputValue());
  expect(rerun).toContain('UNICODE_VALUE="नमस्ते 🌍"');
  await page.locator('#env-clear').click();
  await expect(source).toHaveValue('');
  await expect(output).toHaveValue('');
  await expect(panel).toBeHidden();
  await expect(status).toHaveText('Cleared.');

  await page.locator('#env-reset').click();
  await expect(source).toHaveValue(/APP_NAME=DevForge/);
  await expect(output).toHaveValue('');
  await expect(page.locator('#env-operation')).toHaveValue(
    'Format & Detect Duplicates',
  );
  await expect(status).toHaveText('Defaults restored.');

  await expectNoSensitiveStorage(page, [
    'demo_test_value_123',
    'example_not_a_real_password',
  ]);
  for (const message of consoleMessages) {
    expect(message).not.toContain('demo_test_value_123');
    expect(message).not.toContain('example_not_a_real_password');
  }

  await verifyWorkspaceLayouts(page, 'env-editor', browserName);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});

test('Git Command Builder generates exact, quoted and safely classified recipes', async (t) => {
  const { page, context, errors } = await openWorkspace(
    t,
    session,
    'git-command-builder',
  );
  const requests = watchRequests(page);
  const output = page.locator('#git-output');
  const status = page.locator('#git-status');
  const workflow = page.locator('#git-workflow');
  const shell = page.locator('#git-shell');

  await expect(page.locator('#git-run')).toBeVisible();
  await expect(page.locator('#git-example')).toBeVisible();
  await expect(page.locator('#git-copy')).toBeDisabled();
  await expect(page.locator('#git-download')).toBeDisabled();
  await expect(workflow).toHaveValue('Create & Push New Feature Branch');
  await expect(shell).toHaveValue('POSIX shell (bash/zsh)');
  await expect(page.locator('#git-branchName')).toHaveValue('feature/new-tool');
  await expect(page.locator('#git-commitMessage')).toHaveValue(
    'feat: implement new developer tool',
  );
  await expect(page.locator('#git-pathspec')).toHaveValue('.');
  await expect(page.locator('#git-remote')).toHaveValue('origin');

  const header =
    [
      '# Git Workflow: Create & Push New Feature Branch',
      '# Classification: Remote modification',
      '# Safe workflow (does not destroy uncommitted history)',
      '# Generated for POSIX shells (bash/zsh). cmd.exe is not supported.',
      '',
    ].join('\n') + '\n';
  const defaultCommands = [
    'git checkout -b feature/new-tool',
    'git add -- .',
    "git commit -m 'feat: implement new developer tool'",
    'git push -u origin feature/new-tool',
  ].join('\n');
  expect(await runGit(page)).toBe(header + defaultCommands);
  await expect(page.locator('#git-badge')).toHaveText('Remote modification');
  await expect(status).toHaveText(
    'Commands generated. Review before running; nothing was executed.',
  );

  // Exact quoting for spaces, Unicode, ampersands and embedded double quotes.
  await page.locator('#git-branchName').fill('feature/pretty-ui');
  await page
    .locator('#git-commitMessage')
    .fill('Update documentation: café & "quotes"');
  await page.locator('#git-pathspec').fill('src/main file.js');
  await page.locator('#git-remote').fill('upstream');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Arguments changed');
  const customCommands = [
    'git checkout -b feature/pretty-ui',
    "git add -- 'src/main file.js'",
    `git commit -m 'Update documentation: café & "quotes"'`,
    'git push -u upstream feature/pretty-ui',
  ].join('\n');
  expect(await runGit(page)).toBe(header + customCommands);

  // Apostrophes use shell-specific escaping.
  await page.locator('#git-branchName').fill('feature/new-tool');
  await page.locator('#git-pathspec').fill('.');
  await page.locator('#git-remote').fill('origin');
  await page.locator('#git-commitMessage').fill("It's done");
  expect(await runGit(page)).toContain("git commit -m 'It'\\''s done'");
  await shell.selectOption('PowerShell');
  await expect(output).toHaveValue('');
  const powershell = await runGit(page);
  expect(powershell).toContain(
    `# Generated for PowerShell single-quote rules.`,
  );
  expect(powershell).toContain("git commit -m 'It''s done'");

  // Shell metacharacters remain inert inside single quotes.
  await shell.selectOption('POSIX shell (bash/zsh)');
  const hostile =
    '$(echo example); rm -rf / | cat & `whoami` > /tmp/x $HOME ${APP_NAME}';
  await page.locator('#git-commitMessage').fill(hostile);
  const inert = await runGit(page);
  expect(inert).toContain(`git commit -m '${hostile}'`);
  expect(inert).not.toContain('undefined');
  expect(await page.locator('#git-output').inputValue()).toBe(inert);

  // Invalid required values fail without leaving stale output.
  await page.locator('#git-branchName').fill('bad branch');
  await page.locator('#git-run').click();
  await expect(status).toContainText('Error:');
  await expect(output).toHaveValue('');
  await expect(page.locator('#git-badge')).toHaveText('ERROR');
  await page.locator('#git-branchName').fill('-main');
  await page.locator('#git-run').click();
  await expect(status).toContainText('not a valid Git branch name');

  // Option injection: a leading-hyphen branch is rejected, never emitted as a flag.
  await page.locator('#git-branchName').fill('--upload-pack=touch /tmp/pwn');
  await page.locator('#git-run').click();
  await expect(status).toContainText('not a valid Git branch name');
  await expect(output).toHaveValue('');
  // Option injection: a leading-hyphen remote is rejected.
  await page.locator('#git-branchName').fill('feature/new-tool');
  await page.locator('#git-remote').fill('--evil');
  await page.locator('#git-run').click();
  await expect(status).toContainText('Remote name is not valid');
  await expect(output).toHaveValue('');
  await page.locator('#git-remote').fill('origin');
  // Option injection: an option-like pathspec is neutralised by the `--` separator
  // and single-quoting, so it is parsed as a path, not a flag.
  await page.locator('#git-pathspec').fill('--all');
  const pathspecInert = await runGit(page);
  expect(pathspecInert).toContain("git add -- '--all'");
  expect(pathspecInert).not.toContain('git add --all\n');
  await page.locator('#git-pathspec').fill('.');

  await page.locator('#git-branchName').fill('feature/new-tool');
  await page.locator('#git-commitMessage').fill('');
  await page.locator('#git-run').click();
  await expect(status).toContainText('Commit message cannot be empty');
  await page
    .locator('#git-commitMessage')
    .fill('feat: implement new developer tool');
  await page.locator('#git-pathspec').fill('');
  await page.locator('#git-run').click();
  await expect(status).toContainText('Files to stage cannot be empty');
  await page.locator('#git-pathspec').fill('.');

  // Destructive recipes are labelled and include a safer alternative.
  await workflow.selectOption('Discard All Local Uncommitted Changes');
  await expect(output).toHaveValue('');
  await expect(page.locator('#git-safety')).toContainText('DANGER');
  await expect(page.locator('#git-safety')).toContainText('Safer alternative');
  const discardOutput = await runGit(page);
  expect(discardOutput).toBe(
    [
      '# Git Workflow: Discard All Local Uncommitted Changes',
      '# Classification: Potentially destructive',
      '# ⚠️ WARNING: DANGER: This permanently discards all unstaged edits and untracked files.',
      '# Safer alternative: Run git stash push -u -m "Work in progress" instead when the changes may still be needed.',
      '# Generated for POSIX shells (bash/zsh). cmd.exe is not supported.',
      '',
      'git restore .',
      'git clean -fd',
    ].join('\n'),
  );
  await expect(page.locator('#git-badge')).toHaveText(
    'POTENTIALLY DESTRUCTIVE',
  );
  await expect(status).toContainText('nothing was executed');

  await workflow.selectOption('Hard Reset to Remote Main');
  await expect(page.locator('#git-safety')).toContainText('DANGER');
  await page.locator('#git-remote').fill('upstream');
  await page.locator('#git-baseBranch').fill('release/1.0');
  const resetOutput = await runGit(page);
  expect(resetOutput).toContain('git fetch upstream');
  expect(resetOutput).toContain('git reset --hard upstream/release/1.0');

  await workflow.selectOption('Stash Work & Pull Latest');
  await page.locator('#git-stashMessage').fill("WIP: it's fine");
  const stashOutput = await runGit(page);
  expect(stashOutput).toContain("git stash save 'WIP: it'\\''s fine'");
  expect(stashOutput).toContain('git pull --rebase origin main');
  expect(stashOutput).toContain('git stash pop');

  await workflow.selectOption(
    'Undo Last Commit (Keep Changes in Working Directory)',
  );
  const undoOutput = await runGit(page);
  expect(undoOutput).toContain('git reset --soft HEAD~1');
  expect(undoOutput).toContain('# Classification: Local history modification');

  // Copy and download contain the current inert command text.
  await workflow.selectOption('Create & Push New Feature Branch');
  await page.locator('#git-branchName').fill('feature/new-tool');
  await page
    .locator('#git-commitMessage')
    .fill('feat: implement new developer tool');
  await page.locator('#git-pathspec').fill('.');
  await page.locator('#git-remote').fill('origin');
  const exported = await runGit(page);
  await expectClipboard(
    context,
    page,
    page.locator('#git-copy'),
    exported,
    status,
  );
  await expectDownload(
    page,
    page.locator('#git-download'),
    'devforge-git-commands.txt',
    exported,
  );

  // Workflow changes and argument changes invalidate old output.
  await page.locator('#git-branchName').fill('feature/other');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Arguments changed');
  await workflow.selectOption('Stash Work & Pull Latest');
  await expect(page.locator('#git-branchName')).toHaveCount(0);
  await expect(page.locator('#git-stashMessage')).toBeVisible();

  await page.locator('#git-clear').click();
  await expect(output).toHaveValue('');
  await expect(status).toHaveText('Cleared.');
  await page.locator('#git-reset').click();
  await expect(workflow).toHaveValue('Create & Push New Feature Branch');
  await expect(shell).toHaveValue('POSIX shell (bash/zsh)');
  await expect(page.locator('#git-branchName')).toHaveValue('feature/new-tool');
  await expect(page.locator('#git-commitMessage')).toHaveValue(
    'feat: implement new developer tool',
  );
  await expect(output).toHaveValue('');
  await expect(status).toHaveText('Defaults restored.');

  await page.locator('#git-example').click();
  await expect(workflow).toHaveValue('Create & Push New Feature Branch');
  await expect(output).toHaveValue('');
  await expect(status).toContainText('Example workflow loaded');
  expect(await runGit(page)).toBe(header + defaultCommands);

  await verifyWorkspaceLayouts(page, 'git-command-builder', browserName);
  await expectLocalOnly(page, requests);
  expect(errors).toEqual([]);
});
