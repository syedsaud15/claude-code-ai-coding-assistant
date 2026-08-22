import { config as loadEnv } from 'dotenv';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Config, LogLevel, ProviderName } from '../types/index.js';
import { ConfigError } from '../utils/errors.js';

/**
 * Loads and validates configuration from environment variables.
 * Uses dotenv to load .env files, then applies defaults and validation.
 */

const DEFAULTS = {
  provider: 'openai' as ProviderName,
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  maxToolIterations: 10,
  maxHistoryMessages: 20,
  maxToolOutput: 20000,
  logLevel: 'info' as LogLevel,
};

/**
 * Load configuration from environment.
 * @param env - Environment object (defaults to process.env)
 * @param envFile - Optional path to a .env file to load
 */
export async function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  envFile?: string,
): Promise<Config> {
  // Load .env file if provided
  if (envFile) {
    const result = loadEnv({ path: envFile, quiet: true });
    if (result.error) {
      throw new ConfigError(`Failed to load env file "${envFile}": ${result.error.message}`);
    }
  } else {
    // Load .env from cwd by default
    loadEnv({ quiet: true });
  }

  const provider = parseProvider(env.AICA_PROVIDER);
  const logLevel = parseLogLevel(env.AICA_LOG_LEVEL);

  const config: Config = {
    provider,
    openai: {
      apiKey: env.AICA_OPENAI_API_KEY ?? '',
      baseUrl: env.AICA_OPENAI_BASE_URL ?? DEFAULTS.openaiBaseUrl,
      model: env.AICA_OPENAI_MODEL ?? DEFAULTS.openaiModel,
    },
    maxToolIterations: parsePositiveInt(
      env.AICA_MAX_TOOL_ITERATIONS,
      DEFAULTS.maxToolIterations,
      'AICA_MAX_TOOL_ITERATIONS',
    ),
    maxHistoryMessages: parsePositiveInt(
      env.AICA_MAX_HISTORY_MESSAGES,
      DEFAULTS.maxHistoryMessages,
      'AICA_MAX_HISTORY_MESSAGES',
    ),
    maxToolOutput: parsePositiveInt(
      env.AICA_MAX_TOOL_OUTPUT,
      DEFAULTS.maxToolOutput,
      'AICA_MAX_TOOL_OUTPUT',
    ),
    logLevel,
  };

  // Optional system prompt file
  if (env.AICA_SYSTEM_PROMPT_FILE) {
    const promptPath = path.resolve(env.AICA_SYSTEM_PROMPT_FILE);
    try {
      await fs.access(promptPath);
      config.systemPromptFile = promptPath;
    } catch {
      throw new ConfigError(
        `System prompt file not found: "${env.AICA_SYSTEM_PROMPT_FILE}"`,
      );
    }
  }

  // Optional allowed commands
  if (env.AICA_ALLOWED_COMMANDS) {
    config.allowedCommands = env.AICA_ALLOWED_COMMANDS
      .split(',')
      .map((cmd) => cmd.trim())
      .filter((cmd) => cmd.length > 0);
  }

  // Validate provider-specific requirements
  if (provider === 'openai' && !config.openai.apiKey) {
    throw new ConfigError(
      'AICA_OPENAI_API_KEY is required when using the "openai" provider. ' +
        'Set it in your .env file or environment, or use AICA_PROVIDER=mock for offline testing.',
    );
  }

  return config;
}

function parseProvider(value: string | undefined): ProviderName {
  if (!value) return DEFAULTS.provider;
  const normalized = value.toLowerCase();
  if (
    normalized === 'openai' ||
    normalized === 'mock' ||
    normalized === 'ollama'
) {
    return normalized;
}
  throw new ConfigError(
    `Invalid AICA_PROVIDER "${value}". Must be "openai", "mock", or "ollama".`,
);
}

function parseLogLevel(value: string | undefined): LogLevel {
  if (!value) return DEFAULTS.logLevel;
  const normalized = value.toLowerCase();
  if (normalized === 'debug' || normalized === 'info' || normalized === 'warn' || normalized === 'error') {
    return normalized;
  }
  throw new ConfigError(
    `Invalid AICA_LOG_LEVEL "${value}". Must be "debug", "info", "warn", or "error".`,
  );
}

function parsePositiveInt(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new ConfigError(`Invalid ${name} "${value}". Must be a positive integer.`);
  }
  return parsed;
}