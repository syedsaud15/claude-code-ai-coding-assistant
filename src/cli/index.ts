import { createInterface } from 'node:readline';
import type { CliOptions, Config, Provider, ToolHandler, ToolName } from '../types/index.js';
import { AssistantEngine } from '../engine/index.js';
import { buildSystemPrompt } from '../engine/systemPrompt.js';
import { createProvider } from '../providers/index.js';
import { createToolRegistry } from '../tools/index.js';
import { formatError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import {
  printAssistantDone,
  printAssistantStart,
  printBanner,
  printError,
  printExit,
  printHelp,
  printInfo,
  printPrompt,
  printToolCall,
} from './render.js';

/**
 * CLI runner: handles argument parsing, interactive REPL, and single-prompt mode.
 */

export async function runCli(options: CliOptions): Promise<number> {
  const { config, provider, tools, systemPrompt, cwd } = await buildRuntime(options);

  const engine = new AssistantEngine({
    config,
    provider,
    tools,
    systemPrompt,
    cwd,
  });

  if (options.prompt) {
    return await runSinglePrompt(engine, options.prompt);
  }

  return await runInteractive(engine, options);
}

/**
 * Build the runtime components (config, provider, tools, system prompt).
 */
async function buildRuntime(options: CliOptions): Promise<{
  config: Config;
  provider: Provider;
  tools: Map<ToolName, ToolHandler>;
  systemPrompt: string;
  cwd: string;
}> {
  const { loadConfig } = await import('../config/index.js');
  const config = await loadConfig();

  // Apply CLI overrides
  if (options.provider) {
    config.provider = options.provider;
  }
  if (options.model) {
    config.openai.model = options.model;
  }

  logger.setLevel(config.logLevel);

  const cwd = options.cwd ?? process.cwd();
  const provider = createProvider(config, {
    ...(options.provider ? { providerOverride: options.provider } : {}),
    ...(options.model ? { modelOverride: options.model } : {}),
  });
  const tools = createToolRegistry({ cwd, config });
  const systemPrompt = await buildSystemPrompt(config);

  return { config, provider, tools, systemPrompt, cwd };
}

/**
 * Run a single prompt and print the response.
 */
async function runSinglePrompt(engine: AssistantEngine, prompt: string): Promise<number> {
  printPrompt(prompt);
  printAssistantStart();

  try {
    const result = await engine.runTurn(prompt);

    // Print tool calls
    for (const toolCall of result.toolCalls) {
      printToolCall(toolCall);
    }

    // Print final response
    process.stdout.write(result.response);
    printAssistantDone();

    return 0;
  } catch (error) {
    printError(formatError(error));
    return 1;
  }
}

/**
 * Run the interactive REPL loop.
 */
async function runInteractive(engine: AssistantEngine, options: CliOptions): Promise<number> {
  printBanner(options.version);
  printInfo(`Working directory: ${options.cwd ?? process.cwd()}`);
  printInfo(`Provider: ${options.provider ?? 'default'}`);
  printInfo('Type /help for commands, /exit to quit.\n');

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '  \x1b[36m❯\x1b[0m ',
  });

  rl.prompt();

  return new Promise<number>((resolve) => {
    rl.on('line', async (line) => {
      const input = line.trim();

      if (!input) {
        rl.prompt();
        return;
      }

      // Handle slash commands
      if (input.startsWith('/')) {
        handleCommand(input, engine, rl);
        rl.prompt();
        return;
      }

      // Process the prompt
      printPrompt(input);
      printAssistantStart();

      try {
        const result = await engine.runTurn(input);

        // Print tool calls
        for (const toolCall of result.toolCalls) {
          printToolCall(toolCall);
        }

        // Print final response
        process.stdout.write(result.response);
        printAssistantDone();
      } catch (error) {
        printError(formatError(error));
      }

      rl.prompt();
    });

    rl.on('close', () => {
      printExit();
      resolve(0);
    });
  });
}

/**
 * Handle slash commands in interactive mode.
 */
function handleCommand(
  input: string,
  engine: AssistantEngine,
  rl: ReturnType<typeof createInterface>,
): void {
  switch (input.toLowerCase()) {
    case '/help':
      printHelp();
      break;
    case '/clear':
      engine.clearConversation();
      printInfo('Conversation history cleared.');
      break;
    case '/exit':
    case '/quit':
      rl.close();
      break;
    default:
      printError(`Unknown command "${input}". Type /help for available commands.`);
  }
}