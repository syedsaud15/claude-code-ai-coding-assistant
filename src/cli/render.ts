import chalk from 'chalk';
import type { ToolCall } from '../types/index.js';

/**
 * Terminal rendering utilities for the CLI.
 * All output goes to stdout for user-facing content.
 */

export function printBanner(version: string): void {
  console.log(chalk.bold.cyan('\n  🤖 AI Coding Assistant'));
  console.log(chalk.gray(`  v${version} — Your AI pair programmer\n`));
}

export function printPrompt(prompt: string): void {
  console.log(chalk.bold.blue('\n  You:'));
  console.log(chalk.white(`  ${prompt}\n`));
}

export function printAssistantStart(): void {
  console.log(chalk.bold.green('\n  Assistant:'));
}

export function printAssistantDelta(delta: string): void {
  process.stdout.write(chalk.white(delta));
}

export function printAssistantDone(): void {
  console.log('\n');
}

export function printToolCall(toolCall: ToolCall): void {
  const args = Object.entries(toolCall.arguments)
    .map(([key, value]) => {
      const str = typeof value === 'string' ? value : JSON.stringify(value);
      return `${key}=${str.length > 60 ? str.slice(0, 57) + '...' : str}`;
    })
    .join(', ');

  console.log(chalk.gray(`  ⚙️  ${toolCall.name}(${args})`));
}

export function printToolResult(toolName: string, output: string): void {
  const preview = output.split('\n').slice(0, 3).join('\n');
  const truncated = output.split('\n').length > 3 ? '\n  ...' : '';
  console.log(chalk.gray(`  📄 ${toolName} result:`));
  console.log(chalk.gray(`  ${preview}${truncated}\n`));
}

export function printError(message: string): void {
  console.error(chalk.red(`\n  ❌ Error: ${message}\n`));
}

export function printInfo(message: string): void {
  console.log(chalk.gray(`  ℹ️  ${message}`));
}

export function printHelp(): void {
  console.log(`
  ${chalk.bold('Commands:')}
    ${chalk.cyan('/help')}     Show this help
    ${chalk.cyan('/clear')}    Clear conversation history
    ${chalk.cyan('/exit')}     Exit the assistant
    ${chalk.cyan('/quit')}     Exit the assistant
  `);
}

export function printExit(): void {
  console.log(chalk.gray('\n  👋 Goodbye!\n'));
}