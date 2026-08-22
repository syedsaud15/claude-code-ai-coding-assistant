/**
 * Shared type definitions for the AI Coding Assistant.
 * These types form the contract between all modules.
 */

// ============================================
// Messages
// ============================================

export type Role = 'system' | 'user' | 'assistant' | 'tool';

export interface Message {
  role: Role;
  content: string;
  /** Tool call ID when this message is a tool result */
  toolCallId?: string;
  /** Name of the tool that produced this message */
  name?: string;
}

// ============================================
// Tools
// ============================================

export type ToolName =
  | 'read_file'
  | 'write_file'
  | 'list_files'
  | 'search_files'
  | 'run_command';

export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean';
  description: string;
  required?: boolean;
  enum?: string[];
}

export interface ToolDefinition {
  name: ToolName;
  description: string;
  parameters: ToolParameter[];
}

export interface ToolResult {
  success: boolean;
  output: string;
  /** Structured data for programmatic use (optional) */
  data?: unknown;
}

export type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

// ============================================
// AI Provider
// ============================================

export interface ToolCall {
  id: string;
  name: ToolName;
  arguments: Record<string, unknown>;
}

export interface AssistantMessage {
  content: string;
  toolCalls?: ToolCall[];
}

export interface ChatCompletionOptions {
  messages: Message[];
  tools?: ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
}

export interface StreamChunk {
  /** Accumulated text content so far */
  content: string;
  /** Delta text since last chunk */
  delta: string;
  /** Tool calls detected so far (may be partial) */
  toolCalls?: ToolCall[];
  /** True when the stream is complete */
  done: boolean;
}

export interface Provider {
  readonly name: string;
  /** Send a chat completion and get the full response */
  complete(options: ChatCompletionOptions): Promise<AssistantMessage>;
  /** Stream a chat completion, yielding incremental chunks */
  stream(options: ChatCompletionOptions): AsyncIterable<StreamChunk>;
}

// ============================================
// Configuration
// ============================================

export type ProviderName = 'openai' | 'mock' | 'ollama';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface Config {
  provider: ProviderName;
  openai: {
    apiKey: string;
    baseUrl: string;
    model: string;
  };
  maxToolIterations: number;
  maxHistoryMessages: number;
  systemPromptFile?: string;
  allowedCommands?: string[];
  maxToolOutput: number;
  logLevel: LogLevel;
}

// ============================================
// Engine
// ============================================

export interface EngineOptions {
  config: Config;
  provider: Provider;
  tools: Map<ToolName, ToolHandler>;
  systemPrompt: string;
  cwd: string;
}

export interface TurnResult {
  /** Final assistant text response */
  response: string;
  /** Number of tool iterations used */
  iterations: number;
  /** All tool calls made during this turn */
  toolCalls: ToolCall[];
}

// ============================================
// CLI
// ============================================

export interface CliOptions {
  prompt?: string;
  provider?: ProviderName;
  model?: string;
  cwd?: string;
  interactive: boolean;
  verbose: boolean;
  version: string;
}