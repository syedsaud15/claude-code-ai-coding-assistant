import type {
  EngineOptions,
  Message,
  ToolCall,
  ToolName,
  TurnResult,
} from '../types/index.js';
import { TOOL_DEFINITIONS } from '../tools/definitions.js';
import { EngineError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { Conversation } from './conversation.js';

/**
 * The core assistant engine.
 * Runs the agent loop: send messages to the provider, execute any tool calls,
 * feed results back, and repeat until the provider returns a text response.
 */

export class AssistantEngine {
  private readonly config: EngineOptions['config'];
  private readonly provider: EngineOptions['provider'];
  private readonly tools: EngineOptions['tools'];
  private readonly conversation: Conversation;

  constructor(options: EngineOptions) {
    this.config = options.config;
    this.provider = options.provider;
    this.tools = options.tools;
    this.conversation = new Conversation(
      options.systemPrompt,
      options.config.maxHistoryMessages,
    );
  }

  /**
   * Run a single turn: process a user prompt and return the assistant's response.
   */
  async runTurn(prompt: string): Promise<TurnResult> {
    this.conversation.addUserMessage(prompt);

    const allToolCalls: ToolCall[] = [];
    let iterations = 0;

    while (iterations < this.config.maxToolIterations) {
      iterations++;

      logger.debug(`Iteration ${iterations}: sending ${this.conversation.length} messages to provider`);

      const messages = this.conversation.getMessages();
      const result = await this.provider.complete({
        messages,
        tools: [...this.tools.keys()].map((name) => this.getToolDefinition(name)),
      });

      // If the provider returned tool calls, execute them
      if (result.toolCalls && result.toolCalls.length > 0) {
        logger.debug(`Provider requested ${result.toolCalls.length} tool call(s)`);

        // Add assistant message with tool calls to conversation
        this.conversation.addAssistantMessage(result.content);

        for (const toolCall of result.toolCalls) {
          allToolCalls.push(toolCall);
          const toolResult = await this.executeTool(toolCall);
          this.conversation.addToolResult(
            toolCall.id,
            toolCall.name,
            toolResult.output,
          );
        }

        // Continue the loop to let the provider respond to tool results
        continue;
      }

      // No tool calls — this is the final response
      this.conversation.addAssistantMessage(result.content);

      return {
        response: result.content,
        iterations,
        toolCalls: allToolCalls,
      };
    }

    // Max iterations reached without a final response
    throw new EngineError(
      `Reached maximum of ${this.config.maxToolIterations} tool iterations without a final response`,
    );
  }

  /**
   * Clear the conversation history.
   */
  clearConversation(): void {
    this.conversation.clear();
  }

  /**
   * Get the current conversation messages (for debugging).
   */
  getConversationMessages(): Message[] {
    return this.conversation.getMessages();
  }

  /**
   * Execute a single tool call and return the result.
   */
  private async executeTool(toolCall: ToolCall): Promise<{ output: string }> {
    const handler = this.tools.get(toolCall.name as ToolName);
    if (!handler) {
      logger.warn(`Unknown tool requested: ${toolCall.name}`);
      return {
        output: `Error: Unknown tool "${toolCall.name}". Available tools: ${[...this.tools.keys()].join(', ')}`,
      };
    }

    logger.debug(`Executing tool ${toolCall.name} with args: ${JSON.stringify(toolCall.arguments)}`);

    try {
      const result = await handler(toolCall.arguments);
      return { output: result.output };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`Tool ${toolCall.name} failed: ${message}`);
      return { output: `Error executing ${toolCall.name}: ${message}` };
    }
  }

  /**
   * Get a tool definition by name (for sending to the provider).
   */
  private getToolDefinition(name: ToolName): import('../types/index.js').ToolDefinition {
    const def = TOOL_DEFINITIONS.find((d) => d.name === name);
    if (!def) {
      throw new EngineError(`Tool definition not found for "${name}"`);
    }
    return def;
  }
}