import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AssistantEngine } from '../../src/engine/index.js';
import { MockProvider } from '../../src/providers/mock.js';
import type { Config, ToolHandler, ToolName } from '../../src/types/index.js';
import { EngineError } from '../../src/utils/errors.js';

const config: Config = {
  provider: 'mock',
  openai: {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  maxToolIterations: 5,
  maxHistoryMessages: 20,
  maxToolOutput: 20000,
  logLevel: 'error',
};

function createEngine(
  provider: MockProvider,
  tools: Map<ToolName, ToolHandler> = new Map(),
): AssistantEngine {
  return new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt: 'You are a test assistant',
    cwd: process.cwd(),
  });
}

test('AssistantEngine: returns text response without tool calls', async () => {
  const provider = new MockProvider({ response: 'Hello there!' });
  const engine = createEngine(provider);

  const result = await engine.runTurn('Hi');
  assert.equal(result.response, 'Hello there!');
  assert.equal(result.iterations, 1);
  assert.deepEqual(result.toolCalls, []);
});

test('AssistantEngine: executes tool calls and continues', async () => {
  const toolCalls = [
    {
      id: 'call_1',
      name: 'read_file' as const,
      arguments: { path: 'test.txt' },
    },
  ];
  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'I read the file',
  });

  const tools = new Map<ToolName, ToolHandler>();
  tools.set('read_file', async () => ({
    success: true,
    output: 'file contents here',
  }));

  const engine = createEngine(provider, tools);
  const result = await engine.runTurn('Read the file');

  assert.equal(result.response, 'I read the file');
  assert.equal(result.iterations, 2);
  assert.equal(result.toolCalls.length, 1);
  assert.equal(result.toolCalls[0]?.name, 'read_file');
});

test('AssistantEngine: handles unknown tool gracefully', async () => {
  const toolCalls = [
    {
      id: 'call_1',
      name: 'nonexistent_tool' as ToolName,
      arguments: {},
    },
  ];
  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'Done',
  });

  const engine = createEngine(provider);
  const result = await engine.runTurn('Do something');

  assert.equal(result.response, 'Done');
  assert.equal(result.iterations, 2);
});

test('AssistantEngine: handles tool errors gracefully', async () => {
  const toolCalls = [
    {
      id: 'call_1',
      name: 'read_file' as const,
      arguments: { path: 'missing.txt' },
    },
  ];
  const provider = new MockProvider({
    toolCalls,
    toolRounds: 1,
    response: 'File not found',
  });

  const tools = new Map<ToolName, ToolHandler>();
  tools.set('read_file', async () => {
    throw new Error('File does not exist');
  });

  const engine = createEngine(provider, tools);
  const result = await engine.runTurn('Read missing file');

  assert.equal(result.response, 'File not found');
  assert.equal(result.iterations, 2);
});

test('AssistantEngine: throws when max iterations reached', async () => {
  const toolCalls = [
    {
      id: 'call_1',
      name: 'read_file' as const,
      arguments: { path: 'test.txt' },
    },
  ];
  // Always returns tool calls, never a text response
  const provider = new MockProvider({ toolCalls, toolRounds: 100 });

  const tools = new Map<ToolName, ToolHandler>();
  tools.set('read_file', async () => ({
    success: true,
    output: 'content',
  }));

  const engine = createEngine(provider, tools);
  await assert.rejects(
    () => engine.runTurn('Loop forever'),
    EngineError,
  );
});

test('AssistantEngine: maintains conversation history', async () => {
  const provider = new MockProvider({ response: 'Response' });
  const engine = createEngine(provider);

  await engine.runTurn('First question');
  await engine.runTurn('Second question');

  const messages = engine.getConversationMessages();
  assert.equal(messages.length, 5); // system + 2 user + 2 assistant
  assert.equal(messages[1]?.content, 'First question');
  assert.equal(messages[3]?.content, 'Second question');
});

test('AssistantEngine: clearConversation resets history', async () => {
  const provider = new MockProvider({ response: 'Response' });
  const engine = createEngine(provider);

  await engine.runTurn('Question');
  engine.clearConversation();

  const messages = engine.getConversationMessages();
  assert.equal(messages.length, 1); // system only
});