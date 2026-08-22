import type {
  AssistantMessage,
  ChatCompletionOptions,
  Provider,
  StreamChunk,
  ToolCall,
  ToolDefinition,
} from '../types/index.js';
import { ProviderError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/**
 * OpenAI-compatible chat completion provider.
 * Works with any OpenAI-compatible API endpoint (OpenAI, Ollama, LM Studio, etc.)
 * Supports streaming and tool/function calling.
 */

interface OpenAIMessage {
  role: string;
  content: string;
  tool_call_id?: string;
  name?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: {
      name: string;
      arguments: string;
    };
  }>;
}

interface OpenAITool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, unknown>;
      required: string[];
    };
  };
}

interface OpenAIResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
    finish_reason?: string;
  }>;
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

export class OpenAIProvider implements Provider {
  readonly name = 'openai';

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  async complete(options: ChatCompletionOptions): Promise<AssistantMessage> {
    const body = this.buildBody(options, false);
    const response = await this.fetchCompletion(body);

    let data: OpenAIResponse;
    try {
      data = (await response.json()) as OpenAIResponse;
    } catch {
      throw new ProviderError('Failed to parse provider response as JSON');
    }

    const choice = data.choices?.[0];
    if (!choice) {
      throw new ProviderError('No choices returned from provider');
    }

    const message = choice.message;
    const content = message?.content ?? '';

    const toolCalls: ToolCall[] | undefined = message?.tool_calls?.map(
      (tc: { id: string; function: { name: string; arguments: string } }) => ({
        id: tc.id,
        name: tc.function.name as ToolCall['name'],
        arguments: this.parseArguments(tc.function.arguments),
      }),
    );

    return {
      content,
      ...(toolCalls && toolCalls.length > 0 ? { toolCalls } : {}),
    };
  }

  async *stream(options: ChatCompletionOptions): AsyncIterable<StreamChunk> {
    const body = this.buildBody(options, true);
    const response = await this.fetchCompletion(body, true);

    if (!response.body) {
      throw new ProviderError('No response body from provider');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    const toolCalls: ToolCall[] = [];

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;

          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') continue;

          try {
            const json = JSON.parse(data) as OpenAIResponse;
            const delta = json.choices?.[0]?.message?.content ?? '';
            const deltaToolCalls = json.choices?.[0]?.message?.tool_calls;

            if (delta) {
              content += delta;
              yield {
                content,
                delta,
                done: false,
              };
            }

            if (deltaToolCalls) {
              for (const tc of deltaToolCalls) {
                const existing = toolCalls.find((t) => t.id === tc.id);
                if (existing) {
                  // Accumulate partial arguments
                  existing.arguments = {
                    ...existing.arguments,
                    ...this.parseArguments(tc.function.arguments),
                  };
                } else {
                  toolCalls.push({
                    id: tc.id,
                    name: tc.function.name as ToolCall['name'],
                    arguments: this.parseArguments(tc.function.arguments),
                  });
                }
              }
            }
          } catch {
            // Skip malformed JSON lines
            logger.debug(`Skipping malformed SSE line: ${data.slice(0, 100)}`);
          }
        }
      }

      yield {
        content,
        delta: '',
        ...(toolCalls.length > 0 ? { toolCalls } : {}),
        done: true,
      };
    } finally {
      reader.releaseLock();
    }
  }

  private buildBody(options: ChatCompletionOptions, stream: boolean): Record<string, unknown> {
    const messages: OpenAIMessage[] = options.messages.map((m) => {
      const base: OpenAIMessage = {
        role: m.role,
        content: m.content,
      };
      if (m.toolCallId) base.tool_call_id = m.toolCallId;
      if (m.name) base.name = m.name;
      return base;
    });

    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      stream,
    };

    if (options.temperature !== undefined) {
      body.temperature = options.temperature;
    }
    if (options.maxTokens !== undefined) {
      body.max_tokens = options.maxTokens;
    }
    if (options.tools && options.tools.length > 0) {
      body.tools = this.formatTools(options.tools);
    }

    return body;
  }

  private formatTools(tools: ToolDefinition[]): OpenAITool[] {
    return tools.map((tool) => ({
      type: 'function' as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: {
          type: 'object' as const,
          properties: Object.fromEntries(
            tool.parameters.map((p) => [
              p.name,
              {
                type: p.type,
                description: p.description,
                ...(p.enum ? { enum: p.enum } : {}),
              },
            ]),
          ),
          required: tool.parameters.filter((p) => p.required).map((p) => p.name),
        },
      },
    }));
  }

  private parseArguments(args: string): Record<string, unknown> {
    try {
      return JSON.parse(args) as Record<string, unknown>;
    } catch {
      logger.warn(`Failed to parse tool arguments: ${args.slice(0, 200)}`);
      return {};
    }
  }

  private async fetchCompletion(
    body: Record<string, unknown>,
    stream = false,
  ): Promise<Response> {
    const url = `${this.baseUrl.replace(/\/$/, '')}/chat/completions`;

    logger.debug(`POST ${url} (stream=${stream})`);

console.log("URL:", url);
console.log("BODY:", JSON.stringify(body, null, 2));

let response: Response;
    try {
      response = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(body),
});
    } catch (error) {
      throw new ProviderError(
        `Network error calling provider: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    if (!response.ok) {
      let errorMessage = `Provider returned ${response.status}`;
      try {
        const data = (await response.json()) as OpenAIResponse;
        if (data.error?.message) {
          errorMessage = data.error.message;
        }
      } catch {
        // Ignore JSON parse errors
      }
      throw new ProviderError(errorMessage, response.status);
    }

    return response;
  }
}