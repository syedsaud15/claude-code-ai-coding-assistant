import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config/index.js';
import { ConfigError } from '../../src/utils/errors.js';

test('loadConfig: uses defaults when no env vars set', async () => {
  const config = await loadConfig(
    { AICA_OPENAI_API_KEY: 'test-key' },
    undefined,
  );
  assert.equal(config.provider, 'openai');
  assert.equal(config.openai.baseUrl, 'https://api.openai.com/v1');
  assert.equal(config.openai.model, 'gpt-4o-mini');
  assert.equal(config.maxToolIterations, 10);
  assert.equal(config.maxHistoryMessages, 20);
  assert.equal(config.maxToolOutput, 20000);
  assert.equal(config.logLevel, 'info');
});

test('loadConfig: reads provider from env', async () => {
  const config = await loadConfig({ AICA_PROVIDER: 'mock' }, undefined);
  assert.equal(config.provider, 'mock');
});

test('loadConfig: reads openai settings from env', async () => {
  const config = await loadConfig(
    {
      AICA_OPENAI_API_KEY: 'test-key',
      AICA_OPENAI_BASE_URL: 'http://localhost:11434/v1',
      AICA_OPENAI_MODEL: 'llama3',
    },
    undefined,
  );
  assert.equal(config.openai.apiKey, 'test-key');
  assert.equal(config.openai.baseUrl, 'http://localhost:11434/v1');
  assert.equal(config.openai.model, 'llama3');
});

test('loadConfig: throws on invalid provider', async () => {
  await assert.rejects(
    () => loadConfig({ AICA_PROVIDER: 'invalid' }, undefined),
    ConfigError,
  );
});

test('loadConfig: throws on invalid log level', async () => {
  await assert.rejects(
    () => loadConfig({ AICA_LOG_LEVEL: 'verbose' }, undefined),
    ConfigError,
  );
});

test('loadConfig: throws on invalid max tool iterations', async () => {
  await assert.rejects(
    () => loadConfig({ AICA_MAX_TOOL_ITERATIONS: 'abc' }, undefined),
    ConfigError,
  );
});

test('loadConfig: throws when openai provider has no API key', async () => {
  await assert.rejects(
    () => loadConfig({ AICA_PROVIDER: 'openai' }, undefined),
    ConfigError,
  );
});

test('loadConfig: parses allowed commands', async () => {
  const config = await loadConfig(
    { AICA_ALLOWED_COMMANDS: 'git, npm, node', AICA_OPENAI_API_KEY: 'test-key' },
    undefined,
  );
  assert.deepEqual(config.allowedCommands, ['git', 'npm', 'node']);
});

test('loadConfig: mock provider does not require API key', async () => {
  const config = await loadConfig({ AICA_PROVIDER: 'mock' }, undefined);
  assert.equal(config.provider, 'mock');
  assert.equal(config.openai.apiKey, '');
});