import type {
  AssistantMessage,
  ChatCompletionOptions,
  Provider,
  StreamChunk,
  ToolCall,
} from '../types/index.js';

/**
 * Mock provider for offline testing and development.
 * Simulates an AI provider with deterministic responses.
 * Can be configured to emit tool calls for testing the tool loop.
 */

export interface MockProviderOptions {
  /** Response text to return (default: a canned response) */
  response?: string;
  /** Tool calls to emit on the first turn (for testing tool loop) */
  toolCalls?: ToolCall[];
  /** Number of tool-call rounds before giving a text response */
  toolRounds?: number;
  /** Simulated delay in ms (default: 0) */
  delayMs?: number;
}

export class MockProvider implements Provider {
  readonly name = 'mock';

  private round = 0;

  constructor(private readonly options: MockProviderOptions = {}) {}

  async complete(options: ChatCompletionOptions): Promise<AssistantMessage> {
    await this.simulateDelay();

    // If configured with tool calls and we haven't exhausted rounds, emit them
    if (this.options.toolCalls && this.round < (this.options.toolRounds ?? 1)) {
      this.round++;
      return {
        content: '',
        toolCalls: this.options.toolCalls,
      };
    }

    const lastUserMessage = [...options.messages].reverse().find((m) => m.role === 'user');
    const response =
      this.options.response ??
      `[mock] Received ${options.messages.length} messages. ` +
        `Last user message: "${lastUserMessage?.content ?? '(none)'}". ` +
        `Tools available: ${options.tools?.map((t) => t.name).join(', ') ?? 'none'}.`;

    return { content: response };
  }

  async *stream(options: ChatCompletionOptions): AsyncIterable<StreamChunk> {
    await this.simulateDelay();

    const result = await this.complete(options);
    const content = result.content;

    // Stream character by character for a realistic effect
    let accumulated = '';
    for (const char of content) {
      accumulated += char;
      yield {
        content: accumulated,
        delta: char,
        done: false,
      };
    }

    yield {
      content: accumulated,
      delta: '',
      ...(result.toolCalls && result.toolCalls.length > 0 ? { toolCalls: result.toolCalls } : {}),
      done: true,
    };
  }

  private async simulateDelay(): Promise<void> {
    if (this.options.delayMs && this.options.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.delayMs));
    }
  }
}