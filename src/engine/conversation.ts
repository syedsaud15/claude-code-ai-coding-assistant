import type { Message } from '../types/index.js';

/**
 * Conversation history manager.
 * Maintains the message list, applies the system prompt, and trims
 * history to stay within the configured message limit.
 */

export class Conversation {
  private messages: Message[] = [];
  private readonly systemPrompt: string;
  private readonly maxHistoryMessages: number;

  constructor(systemPrompt: string, maxHistoryMessages: number) {
    this.systemPrompt = systemPrompt;
    this.maxHistoryMessages = maxHistoryMessages;
  }

  /**
   * Get all messages including the system prompt.
   */
  getMessages(): Message[] {
    return [
      { role: 'system', content: this.systemPrompt },
      ...this.messages,
    ];
  }

  /**
   * Add a user message.
   */
  addUserMessage(content: string): void {
    this.messages.push({ role: 'user', content });
    this.trim();
  }

  /**
   * Add an assistant message.
   */
  addAssistantMessage(content: string): void {
    this.messages.push({ role: 'assistant', content });
    this.trim();
  }

  /**
   * Add a tool result message.
   */
  addToolResult(toolCallId: string, name: string, content: string): void {
    this.messages.push({
      role: 'tool',
      content,
      toolCallId,
      name,
    });
    this.trim();
  }

  /**
   * Clear all conversation history (keeps system prompt).
   */
  clear(): void {
    this.messages = [];
  }

  /**
   * Get the number of messages (excluding system prompt).
   */
  get length(): number {
    return this.messages.length;
  }

  /**
   * Trim messages to stay within the max history limit.
   * Always keeps the most recent messages.
   */
  private trim(): void {
    if (this.messages.length <= this.maxHistoryMessages) return;

    // Remove oldest messages, but never split a tool-call group
    let startIndex = this.messages.length - this.maxHistoryMessages;

    // If we're starting in the middle of a tool result group, back up
    while (startIndex > 0) {
      const msg = this.messages[startIndex];
      if (msg && msg.role === 'tool') {
        startIndex--;
      } else {
        break;
      }
    }

    this.messages = this.messages.slice(startIndex);
  }
}