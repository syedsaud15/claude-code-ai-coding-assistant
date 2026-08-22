import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');
const cliPath = path.join(projectRoot, 'dist', 'index.js');

/**
 * Spawn the CLI with the mock provider and capture output.
 */
function runCli(args: string[], env: Record<string, string> = {}): Promise<{
  stdout: string;
  stderr: string;
  exitCode: number | null;
}> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, ...args], {
      cwd: projectRoot,
      env: {
        ...process.env,
        AICA_PROVIDER: 'mock',
        ...env,
      },
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf-8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });

    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ stdout, stderr, exitCode: code });
    });
  });
}

test('CLI: runs with mock provider and returns response', async () => {
  const { stdout, exitCode } = await runCli(['Hello there']);
  assert.equal(exitCode, 0);
  assert.ok(stdout.includes('Hello there'));
  assert.ok(stdout.includes('mock'));
});

test('CLI: shows version with --version flag', async () => {
  const { stdout, exitCode } = await runCli(['--version']);
  assert.equal(exitCode, 0);
  assert.ok(stdout.includes('1.0.0'));
});

test('CLI: rejects invalid provider', async () => {
  const { stderr, exitCode } = await runCli(['-p', 'invalid', 'Hello']);
  assert.equal(exitCode, 1);
  assert.ok(stderr.includes('Invalid provider'));
});

test('CLI: works with --provider mock flag', async () => {
  const { stdout, exitCode } = await runCli(['-p', 'mock', 'Test prompt']);
  assert.equal(exitCode, 0);
  assert.ok(stdout.includes('Test prompt'));
});

test('CLI: works with --model override', async () => {
  const { stdout, exitCode } = await runCli(['-m', 'custom-model', 'Test']);
  assert.equal(exitCode, 0);
  assert.ok(stdout.includes('Test'));
});

test('CLI: works with --cwd flag', async () => {
  const { stdout, exitCode } = await runCli(['-c', projectRoot, 'Test cwd']);
  assert.equal(exitCode, 0);
  assert.ok(stdout.includes('Test cwd'));
});