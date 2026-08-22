import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AssistantEngine } from '../../src/engine/index.js';
import { MockProvider } from '../../src/providers/mock.js';
import { createToolRegistry } from '../../src/tools/index.js';
import type { Config, ToolCall } from '../../src/types/index.js';

const config: Config = {
  provider: 'mock',
  openai: {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  maxToolIterations: 10,
  maxHistoryMessages: 20,
  maxToolOutput: 20000,
  logLevel: 'error',
};

async function createTempWorkspace(): Promise<string> {
  return await fs.mkdtemp(path.join(os.tmpdir(), 'aica-int-'));
}

test('Integration: engine reads a real file via tool', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'hello.txt'), 'Hello from integration test', 'utf-8');

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'read_file',
      arguments: { path: 'hello.txt' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'I read the file successfully.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('Read hello.txt');
  assert.equal(result.response, 'I read the file successfully.');
  assert.equal(result.toolCalls.length, 1);
  assert.equal(result.toolCalls[0]?.name, 'read_file');
});

test('Integration: engine writes a real file via tool', async () => {
  const cwd = await createTempWorkspace();

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'write_file',
      arguments: { path: 'output.txt', content: 'written by engine' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'File written.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('Write output.txt');
  assert.equal(result.response, 'File written.');

  const content = await fs.readFile(path.join(cwd, 'output.txt'), 'utf-8');
  assert.equal(content, 'written by engine');
});

test('Integration: engine lists files via tool', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'a.txt'), 'a', 'utf-8');
  await fs.writeFile(path.join(cwd, 'b.txt'), 'b', 'utf-8');

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'list_files',
      arguments: { path: '.' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'Here are the files.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('List files');
  assert.equal(result.response, 'Here are the files.');
  assert.equal(result.toolCalls.length, 1);
});

test('Integration: engine searches files via tool', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'app.ts'), 'const secret = 42;', 'utf-8');

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'search_files',
      arguments: { pattern: 'secret' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'Found it.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('Find secret');
  assert.equal(result.response, 'Found it.');
  assert.equal(result.toolCalls.length, 1);
});

test('Integration: engine runs a real command via tool', async () => {
  const cwd = await createTempWorkspace();

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'run_command',
      arguments: { command: 'echo integration-test' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'Command executed.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('Run echo');
  assert.equal(result.response, 'Command executed.');
  assert.equal(result.toolCalls.length, 1);
});

test('Integration: engine handles multiple tool calls in one turn', async () => {
  const cwd = await createTempWorkspace();
  await fs.writeFile(path.join(cwd, 'data.txt'), 'important data', 'utf-8');

  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'list_files',
      arguments: { path: '.' },
    },
    {
      id: 'call_2',
      name: 'read_file',
      arguments: { path: 'data.txt' },
    },
  ];

  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'I explored the workspace.',
  });

  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  const result = await engine.runTurn('Explore the workspace');
  assert.equal(result.response, 'I explored the workspace.');
  assert.equal(result.toolCalls.length, 2);
  assert.equal(result.toolCalls[0]?.name, 'list_files');
  assert.equal(result.toolCalls[1]?.name, 'read_file');
});

test('Integration: engine maintains context across multiple turns', async () => {
  const cwd = await createTempWorkspace();
  const provider = new MockProvider({ response: 'OK' });
  const tools = createToolRegistry({ cwd, config });
  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd,
  });

  await engine.runTurn('First task');
  await engine.runTurn('Second task');
  await engine.runTurn('Third task');

  const messages = engine.getConversationMessages();
  // system + 3 user + 3 assistant = 7
  assert.equal(messages.length, 7);
  assert.equal(messages[1]?.content, 'First task');
  assert.equal(messages[3]?.content, 'Second task');
  assert.equal(messages[5]?.content, 'Third task');
});