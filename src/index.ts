#!/usr/bin/env node

import { Command } from 'commander';
import { runCli } from './cli/index.js';
import { formatError } from './utils/errors.js';
import { logger } from './utils/logger.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * AI Coding Assistant - CLI entry point.
 * Parses arguments and delegates to the CLI runner.
 */

// Read version from package.json
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageJson = JSON.parse(
  readFileSync(path.resolve(__dirname, '../package.json'), 'utf-8'),
) as { version: string };

const program = new Command();

program
  .name('aica')
  .description('AI Coding Assistant - your AI pair programmer for the terminal')
  .version(packageJson.version, '-v, --version', 'output the version number')
  .argument('[prompt]', 'prompt to process in single-shot mode (omit for interactive mode)')
  .option('-p, --provider <provider>', 'AI provider to use (openai or mock)')
  .option('-m, --model <model>', 'model to use with the provider')
  .option('-c, --cwd <path>', 'working directory (default: current directory)')
  .option('--verbose', 'enable verbose debug logging')
  .parse(process.argv);

const options = program.opts<{
  provider?: string;
  model?: string;
  cwd?: string;
  verbose?: boolean;
}>();

const prompt = program.args[0];

// Validate provider option
if (options.provider && !['openai', 'mock', 'ollama'].includes(options.provider)) {
  logger.error(`Invalid provider "${options.provider}". Must be "openai", "mock", or "ollama".`);
  process.exit(1);
}

// Set verbose logging
if (options.verbose) {
  logger.setLevel('debug');
}

const exitCode = await runCli({
  ...(prompt ? { prompt } : {}),
  ...(options.provider ? { provider: options.provider as 'openai' | 'mock' } : {}),
  ...(options.model ? { model: options.model } : {}),
  ...(options.cwd ? { cwd: options.cwd } : {}),
  interactive: !prompt,
  verbose: options.verbose ?? false,
  version: packageJson.version,
}).catch((error) => {
  logger.error(`Fatal error: ${formatError(error)}`);
  return 1;
});

process.exit(exitCode);