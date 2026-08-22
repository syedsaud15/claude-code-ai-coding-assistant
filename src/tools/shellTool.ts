import { spawn } from 'node:child_process';
import type { ToolHandler, ToolResult } from '../types/index.js';
import { ToolError } from '../utils/errors.js';

/**
 * Shell command execution tool.
 * Runs commands in the workspace directory with timeout and output limits.
 * Optionally restricted to an allowlist of commands.
 */

export interface ShellToolOptions {
  /** Working directory for commands */
  cwd: string;
  /** Optional allowlist of command names (e.g. ["git", "npm", "node"]) */
  allowedCommands?: string[];
  /** Maximum output characters to capture (default: 20000) */
  maxOutput?: number;
  /** Default timeout in ms (default: 30000) */
  defaultTimeoutMs?: number;
  /** Maximum allowed timeout in ms (default: 120000) */
  maxTimeoutMs?: number;
}

const DEFAULT_MAX_OUTPUT = 20000;
const DEFAULT_TIMEOUT = 30000;
const MAX_TIMEOUT = 120000;

export function createShellTool(options: ShellToolOptions): ToolHandler {
  const {
    cwd,
    allowedCommands,
    maxOutput = DEFAULT_MAX_OUTPUT,
    defaultTimeoutMs = DEFAULT_TIMEOUT,
    maxTimeoutMs = MAX_TIMEOUT,
  } = options;

  return async (args: Record<string, unknown>): Promise<ToolResult> => {
    const command = args.command;
    if (typeof command !== 'string' || command.trim().length === 0) {
      throw new ToolError('run_command requires a "command" string argument', 'run_command');
    }

    // Parse timeout
    let timeoutMs = defaultTimeoutMs;
    if (args.timeout_ms !== undefined) {
      if (typeof args.timeout_ms !== 'number' || !Number.isFinite(args.timeout_ms)) {
        throw new ToolError('timeout_ms must be a number', 'run_command');
      }
      timeoutMs = Math.min(Math.max(1, Math.floor(args.timeout_ms)), maxTimeoutMs);
    }

    // Check allowlist
    if (allowedCommands && allowedCommands.length > 0) {
      const commandName = command.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (!allowedCommands.includes(commandName)) {
        throw new ToolError(
          `Command "${commandName}" is not in the allowed commands list: ${allowedCommands.join(', ')}`,
          'run_command',
        );
      }
    }

    return await executeCommand(command, cwd, timeoutMs, maxOutput);
  };
}

async function executeCommand(
  command: string,
  cwd: string,
  timeoutMs: number,
  maxOutput: number,
): Promise<ToolResult> {
  return new Promise<ToolResult>((resolve, reject) => {
    // Use shell based on platform
    const isWindows = process.platform === 'win32';
    const shell = isWindows ? 'cmd.exe' : '/bin/sh';
    const shellArgs = isWindows ? ['/d', '/s', '/c', command] : ['-c', command];

    const child = spawn(shell, shellArgs, {
      cwd,
      env: process.env,
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf-8');
      if (stdout.length > maxOutput) {
        stdout = stdout.slice(0, maxOutput) + '\n...[output truncated]';
        child.stdout.pause();
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
      if (stderr.length > maxOutput) {
        stderr = stderr.slice(0, maxOutput) + '\n...[output truncated]';
        child.stderr.pause();
      }
    });

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(new ToolError(`Failed to spawn command: ${error.message}`, 'run_command'));
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);

      if (timedOut) {
        resolve({
          success: false,
          output: `Command timed out after ${timeoutMs}ms\n${stdout}${stderr ? '\nSTDERR:\n' + stderr : ''}`,
        });
        return;
      }

      const combined = stdout + (stderr ? '\nSTDERR:\n' + stderr : '');
      const exitInfo = `Exit code: ${code ?? 'null'}${signal ? ` (signal: ${signal})` : ''}`;

      resolve({
        success: code === 0,
        output: combined.length > 0 ? `${exitInfo}\n${combined}` : exitInfo,
        data: { exitCode: code, signal: signal ?? undefined },
      });
    });
  });
}