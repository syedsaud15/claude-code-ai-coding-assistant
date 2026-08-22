import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createListFilesTool,
  createReadFileTool,
  createSearchFilesTool,
  createWriteFileTool,
} from '../../src/tools/fileTools.js';
import { createShellTool } from '../../src/tools/shellTool.js';
import { ToolError } from '../../src/utils/errors.js';

// Helper to create a temp workspace
async function createTempWorkspace(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aica-test-'));
  return dir;
}

test('read_file: reads file contents', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'test.txt'), 'hello world', 'utf-8');

  const tool = createReadFileTool(cwd);
  const result = await tool({ path: 'test.txt' });
  assert.equal(result.success, true);
  assert.equal(result.output, 'hello world');
});

test('read_file: throws on missing file', async () => {
  const cwd = await createTempWorkspace();
  const tool = createReadFileTool(cwd);
  await assert.rejects(() => tool({ path: 'missing.txt' }), ToolError);
});

test('read_file: throws on path traversal', async () => {
  const cwd = await createTempWorkspace();
  const tool = createReadFileTool(cwd);
  await assert.rejects(() => tool({ path: '../secret.txt' }), ToolError);
});

test('write_file: creates file with content', async () => {
  const cwd = await createTempWorkspace();
  const tool = createWriteFileTool(cwd);
  const result = await tool({ path: 'new/file.txt', content: 'test content' });
  assert.equal(result.success, true);

  const content = await fs.readFile(path.join(cwd, 'new', 'file.txt'), 'utf-8');
  assert.equal(content, 'test content');
});

test('write_file: overwrites existing file', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'file.txt'), 'old', 'utf-8');

  const tool = createWriteFileTool(cwd);
  await tool({ path: 'file.txt', content: 'new' });

  const content = await fs.readFile(path.join(cwd, 'file.txt'), 'utf-8');
  assert.equal(content, 'new');
});

test('list_files: lists directory contents', async () => {
  const cwd = await createTempWorkspace();
  await fs.mkdir(path.join(cwd, 'src'));
  await fs.writeFile(path.join(cwd, 'src', 'index.ts'), '// code', 'utf-8');
  await fs.writeFile(path.join(cwd, 'README.md'), '# readme', 'utf-8');

  const tool = createListFilesTool(cwd);
  const result = await tool({ path: '.' });
  assert.equal(result.success, true);
  assert.ok(result.output.includes('src'));
  assert.ok(result.output.includes('README.md'));
});

test('list_files: recursive listing', async () => {
  const cwd = await createTempWorkspace();
  await fs.mkdir(path.join(cwd, 'a', 'b'), { recursive: true });
  await fs.writeFile(path.join(cwd, 'a', 'b', 'deep.txt'), 'deep', 'utf-8');

  const tool = createListFilesTool(cwd);
  const result = await tool({ path: '.', recursive: true });
  assert.ok(result.output.includes('deep.txt'));
});

test('search_files: finds matching lines', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(
    path.join(cwd, 'app.ts'),
    'const x = 1;\nfunction hello() {}\nconst y = 2;',
    'utf-8',
  );

  const tool = createSearchFilesTool(cwd);
  const result = await tool({ pattern: 'hello' });
  assert.equal(result.success, true);
  assert.ok(result.output.includes('app.ts:2'));
  assert.ok(result.output.includes('hello'));
});

test('search_files: returns no matches message', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'app.ts'), 'const x = 1;', 'utf-8');

  const tool = createSearchFilesTool(cwd);
  const result = await tool({ pattern: 'nonexistent' });
  assert.equal(result.success, true);
  assert.ok(result.output.includes('No matches'));
});

test('search_files: respects file pattern', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'app.ts'), 'const x = 1;', 'utf-8');
  await fs.writeFile(path.join(cwd, 'app.js'), 'const x = 1;', 'utf-8');

  const tool = createSearchFilesTool(cwd);
  const result = await tool({ pattern: 'const', file_pattern: '*.ts' });
  assert.ok(result.output.includes('app.ts'));
  assert.ok(!result.output.includes('app.js'));
});

test('search_files: throws on invalid regex', async () => {
  const cwd = await createTempWorkspace();
  const tool = createSearchFilesTool(cwd);
  await assert.rejects(() => tool({ pattern: '[' }), ToolError);
});

test('run_command: executes command and captures output', async () => {
  const cwd = await createTempWorkspace();
  const tool = createShellTool({ cwd });
  const result = await tool({ command: 'echo hello' });
  assert.equal(result.success, true);
  assert.ok(result.output.includes('hello'));
});

test('run_command: reports non-zero exit code', async () => {
  const cwd = await createTempWorkspace();
  const tool = createShellTool({ cwd });
  const result = await tool({ command: 'exit 1' });
  assert.equal(result.success, false);
  assert.ok(result.output.includes('Exit code: 1'));
});

test('run_command: enforces allowed commands', async () => {
  const cwd = await createTempWorkspace();
  const tool = createShellTool({ cwd, allowedCommands: ['git'] });
  await assert.rejects(() => tool({ command: 'rm -rf /' }), ToolError);
});

test('run_command: allows allowed commands', async () => {
  const cwd = await createTempWorkspace();
  const tool = createShellTool({ cwd, allowedCommands: ['echo'] });
  const result = await tool({ command: 'echo allowed' });
  assert.equal(result.success, true);
});

test('run_command: times out long commands', async () => {
  const cwd = await createTempWorkspace();
  const tool = createShellTool({ cwd, defaultTimeoutMs: 100 });
  const result = await tool({ command: 'ping -n 10 127.0.0.1' });
  assert.equal(result.success, false);
  assert.ok(result.output.includes('timed out'));
});