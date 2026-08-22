import type { Config, Provider } from '../types/index.js';
import { ConfigError } from '../utils/errors.js';
import { MockProvider, type MockProviderOptions } from './mock.js';
import { OpenAIProvider } from './openai.js';

/**
 * Factory for creating AI providers from configuration.
 */

export interface CreateProviderOptions {
  /** Override the provider name from config */
  providerOverride?: Config['provider'];

  /** Override the model from config */
  modelOverride?: string;

  /** Mock provider options (only used when provider is "mock") */
  mockOptions?: MockProviderOptions;
}

export function createProvider(
  config: Config,
  options: CreateProviderOptions = {},
): Provider {

  const providerName = options.providerOverride ?? config.provider;

  switch (providerName) {

    case 'openai': {
      const apiKey = config.openai.apiKey;

      if (!apiKey) {
        throw new ConfigError(
          'AICA_OPENAI_API_KEY is required when using the "openai" provider',
        );
      }

      return new OpenAIProvider(
        apiKey,
        config.openai.baseUrl,
        options.modelOverride ?? config.openai.model,
      );
    }

    case 'ollama': {
      return new OpenAIProvider(
        'ollama',
        process.env.AICA_OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
        options.modelOverride ??
          process.env.AICA_OLLAMA_MODEL ??
          'qwen2.5-coder:7b',
      );
    }

    case 'mock':
      return new MockProvider(options.mockOptions);

    default:
      throw new ConfigError(`Unknown provider: "${providerName}"`);
  }
}

export { MockProvider, OpenAIProvider };