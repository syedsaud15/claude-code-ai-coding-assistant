import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Conversation } from '../../src/engine/conversation.js';

test('Conversation: starts with system prompt only', () => {
  const conv = new Conversation('You are a test assistant', 20);
  const messages = conv.getMessages();
  assert.equal(messages.length, 1);
  assert.equal(messages[0]?.role, 'system');
  assert.equal(messages[0]?.content, 'You are a test assistant');
});

test('Conversation: adds user and assistant messages', () => {
  const conv = new Conversation('system', 20);
  conv.addUserMessage('Hello');
  conv.addAssistantMessage('Hi there!');
  const messages = conv.getMessages();
  assert.equal(messages.length, 3);
  assert.equal(messages[1]?.role, 'user');
  assert.equal(messages[1]?.content, 'Hello');
  assert.equal(messages[2]?.role, 'assistant');
  assert.equal(messages[2]?.content, 'Hi there!');
});

test('Conversation: adds tool results with metadata', () => {
  const conv = new Conversation('system', 20);
  conv.addUserMessage('Read a file');
  conv.addAssistantMessage('');
  conv.addToolResult('call_123', 'read_file', 'file contents');
  const messages = conv.getMessages();
  const toolMsg = messages[3];
  assert.equal(toolMsg?.role, 'tool');
  assert.equal(toolMsg?.toolCallId, 'call_123');
  assert.equal(toolMsg?.name, 'read_file');
  assert.equal(toolMsg?.content, 'file contents');
});

test('Conversation: trims to max history', () => {
  const conv = new Conversation('system', 5);
  for (let i = 0; i < 10; i++) {
    conv.addUserMessage(`msg ${i}`);
    conv.addAssistantMessage(`reply ${i}`);
  }
  const messages = conv.getMessages();
  // system + 5 history messages
  assert.equal(messages.length, 6);
  // Oldest messages should be trimmed; last 5 kept are reply 7..reply 9
  assert.equal(messages[1]?.content, 'reply 7');
  assert.equal(messages[5]?.content, 'reply 9');
});

test('Conversation: does not split tool result groups when trimming', () => {
  const conv = new Conversation('system', 4);
  conv.addUserMessage('user1');
  conv.addAssistantMessage('assistant1');
  conv.addToolResult('call_1', 'read_file', 'result1');
  conv.addUserMessage('user2');
  conv.addAssistantMessage('assistant2');
  conv.addToolResult('call_2', 'read_file', 'result2');
  conv.addUserMessage('user3');

  const messages = conv.getMessages();
  // Should keep the last 4 messages, but not split tool groups
  const roles = messages.map((m) => m.role);
  // The tool result for call_2 should be kept with its group
  assert.ok(roles.includes('tool'));
});

test('Conversation: clear resets history', () => {
  const conv = new Conversation('system', 20);
  conv.addUserMessage('Hello');
  conv.clear();
  const messages = conv.getMessages();
  assert.equal(messages.length, 1);
  assert.equal(messages[0]?.role, 'system');
});

test('Conversation: length tracks message count', () => {
  const conv = new Conversation('system', 20);
  assert.equal(conv.length, 0);
  conv.addUserMessage('Hello');
  assert.equal(conv.length, 1);
  conv.addAssistantMessage('Hi');
  assert.equal(conv.length, 2);
});