/**
 * Custom error types for the AI Coding Assistant.
 */

/** Base error for all assistant errors */
export class AssistantError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'AssistantError';
  }
}

/** Configuration errors (missing API key, invalid values, etc.) */
export class ConfigError extends AssistantError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ConfigError';
  }
}

/** Errors from the AI provider (network, API, rate limits) */
export class ProviderError extends AssistantError {
  constructor(
    message: string,
    public readonly statusCode?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ProviderError';
  }
}

/** Errors from tool execution */
export class ToolError extends AssistantError {
  constructor(
    message: string,
    public readonly toolName?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ToolError';
  }
}

/** Errors from the assistant engine loop */
export class EngineError extends AssistantError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'EngineError';
  }
}

/**
 * Format an unknown error into a readable message.
 * Handles Error instances, objects with message, and primitives.
 */
export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}