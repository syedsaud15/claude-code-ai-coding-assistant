import type { LogLevel } from '../types/index.js';

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const LEVEL_COLORS: Record<LogLevel, (msg: string) => string> = {
  debug: (msg) => `\x1b[90m${msg}\x1b[0m`, // gray
  info: (msg) => `\x1b[36m${msg}\x1b[0m`, // cyan
  warn: (msg) => `\x1b[33m${msg}\x1b[0m`, // yellow
  error: (msg) => `\x1b[31m${msg}\x1b[0m`, // red
};

/**
 * Simple leveled logger with ANSI color support.
 * Writes to stderr so stdout stays clean for programmatic output.
 */
export class Logger {
  private level: LogLevel;

  constructor(level: LogLevel = 'info') {
    this.level = level;
  }

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  private log(level: LogLevel, message: string): void {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[this.level]) {
      return;
    }
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    const colored = LEVEL_COLORS[level](`${prefix} ${message}`);
    process.stderr.write(colored + '\n');
  }

  debug(message: string): void {
    this.log('debug', message);
  }

  info(message: string): void {
    this.log('info', message);
  }

  warn(message: string): void {
    this.log('warn', message);
  }

  error(message: string): void {
    this.log('error', message);
  }
}

/** Default logger instance */
export const logger = new Logger();