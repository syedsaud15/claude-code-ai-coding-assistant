import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MockProvider } from '../../src/providers/mock.js';
import { OpenAIProvider } from '../../src/providers/openai.js';
import type { Message, ToolCall } from '../../src/types/index.js';

const messages: Message[] = [
  { role: 'system', content: 'You are a test assistant' },
  { role: 'user', content: 'Hello' },
];

test('MockProvider: returns canned response', async () => {
  const provider = new MockProvider({ response: 'Test response' });
  const result = await provider.complete({ messages });
  assert.equal(result.content, 'Test response');
  assert.equal(result.toolCalls, undefined);
});

test('MockProvider: generates default response', async () => {
  const provider = new MockProvider();
  const result = await provider.complete({ messages });
  assert.ok(result.content.includes('Hello'));
  assert.ok(result.content.includes('mock'));
});

test('MockProvider: emits tool calls when configured', async () => {
  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'read_file',
      arguments: { path: 'test.txt' },
    },
  ];
  const provider = new MockProvider({ toolCalls, toolRounds: 1 });
  const result = await provider.complete({ messages });
  assert.equal(result.content, '');
  assert.deepEqual(result.toolCalls, toolCalls);
});

test('MockProvider: stops emitting tool calls after rounds', async () => {
  const toolCalls: ToolCall[] = [
    {
      id: 'call_1',
      name: 'read_file',
      arguments: { path: 'test.txt' },
    },
  ];
  const provider = new MockProvider({ toolCalls, toolRounds: 1, response: 'Final' });

  // First call returns tool calls
  const first = await provider.complete({ messages });
  assert.ok(first.toolCalls);

  // Second call returns the text response
  const second = await provider.complete({ messages });
  assert.equal(second.content, 'Final');
  assert.equal(second.toolCalls, undefined);
});

test('MockProvider: streams content', async () => {
  const provider = new MockProvider({ response: 'Hello' });
  const chunks: string[] = [];
  for await (const chunk of provider.stream({ messages })) {
    chunks.push(chunk.delta);
    if (chunk.done) {
      assert.equal(chunk.content, 'Hello');
    }
  }
  assert.equal(chunks.join(''), 'Hello');
});

test('OpenAIProvider: constructor stores config', () => {
  const provider = new OpenAIProvider('key', 'https://api.openai.com/v1', 'gpt-4o');
  assert.equal(provider.name, 'openai');
});

test('OpenAIProvider: complete throws on network error', async () => {
  const provider = new OpenAIProvider('key', 'http://localhost:1', 'gpt-4o');
  await assert.rejects(
    () => provider.complete({ messages }),
    /Network error/,
  );
});