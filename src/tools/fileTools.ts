import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ToolHandler, ToolResult } from '../types/index.js';
import { ToolError } from '../utils/errors.js';
import { listDirectory, readFileSafe, resolvePath, writeFileSafe } from '../utils/fs.js';

/**
 * File system tools: read_file, write_file, list_files, search_files.
 * All paths are resolved relative to the workspace root and sandboxed.
 */

export function createReadFileTool(cwd: string): ToolHandler {
  return async (args: Record<string, unknown>): Promise<ToolResult> => {
    const filePath = args.path;
    if (typeof filePath !== 'string' || filePath.length === 0) {
      throw new ToolError('read_file requires a "path" string argument', 'read_file');
    }

    const resolved = resolvePath(cwd, filePath);
    try {
      const content = await readFileSafe(resolved);
      return {
        success: true,
        output: content,
        data: { path: filePath, size: content.length },
      };
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError(
        `Failed to read file "${filePath}": ${error instanceof Error ? error.message : String(error)}`,
        'read_file',
      );
    }
  };
}

export function createWriteFileTool(cwd: string): ToolHandler {
  return async (args: Record<string, unknown>): Promise<ToolResult> => {
    const filePath = args.path;
    const content = args.content;
    if (typeof filePath !== 'string' || filePath.length === 0) {
      throw new ToolError('write_file requires a "path" string argument', 'write_file');
    }
    if (typeof content !== 'string') {
      throw new ToolError('write_file requires a "content" string argument', 'write_file');
    }

    const resolved = resolvePath(cwd, filePath);
    try {
      await writeFileSafe(resolved, content);
      return {
        success: true,
        output: `Successfully wrote ${content.length} characters to "${filePath}"`,
        data: { path: filePath, bytes: content.length },
      };
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError(
        `Failed to write file "${filePath}": ${error instanceof Error ? error.message : String(error)}`,
        'write_file',
      );
    }
  };
}

export function createListFilesTool(cwd: string): ToolHandler {
  return async (args: Record<string, unknown>): Promise<ToolResult> => {
    const dirPath = typeof args.path === 'string' && args.path.length > 0 ? args.path : '.';
    const recursive = args.recursive === true;

    const resolved = resolvePath(cwd, dirPath);
    try {
      const stat = await fs.stat(resolved);
      if (!stat.isDirectory()) {
        throw new ToolError(`"${dirPath}" is not a directory`, 'list_files');
      }
      const result = await listDirectory(resolved, recursive);
      return {
        success: true,
        output: result.output,
        data: { entries: result.entries },
      };
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError(
        `Failed to list directory "${dirPath}": ${error instanceof Error ? error.message : String(error)}`,
        'list_files',
      );
    }
  };
}

export function createSearchFilesTool(cwd: string): ToolHandler {
  return async (args: Record<string, unknown>): Promise<ToolResult> => {
    const pattern = args.pattern;
    if (typeof pattern !== 'string' || pattern.length === 0) {
      throw new ToolError('search_files requires a "pattern" string argument', 'search_files');
    }

    const dirPath = typeof args.path === 'string' && args.path.length > 0 ? args.path : '.';
    const filePattern = typeof args.file_pattern === 'string' ? args.file_pattern : undefined;

    let regex: RegExp;
    try {
      regex = new RegExp(pattern);
    } catch (error) {
      throw new ToolError(
        `Invalid regex pattern "${pattern}": ${error instanceof Error ? error.message : String(error)}`,
        'search_files',
      );
    }

    const resolved = resolvePath(cwd, dirPath);
    const matches: Array<{ file: string; line: number; text: string }> = [];

    try {
      await walkAndSearch(resolved, regex, filePattern, matches, cwd);
    } catch (error) {
      if (error instanceof ToolError) throw error;
      throw new ToolError(
        `Search failed: ${error instanceof Error ? error.message : String(error)}`,
        'search_files',
      );
    }

    if (matches.length === 0) {
      return {
        success: true,
        output: `No matches found for pattern "${pattern}"`,
        data: { matches: [] },
      };
    }

    const output = matches
      .slice(0, 200)
      .map((m) => `${m.file}:${m.line}: ${m.text.trim()}`)
      .join('\n');

    const truncated = matches.length > 200 ? `\n... and ${matches.length - 200} more matches` : '';

    return {
      success: true,
      output: output + truncated,
      data: { matches: matches.slice(0, 200), total: matches.length },
    };
  };
}

async function walkAndSearch(
  dir: string,
  regex: RegExp,
  filePattern: string | undefined,
  matches: Array<{ file: string; line: number; text: string }>,
  cwd: string,
): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    // Skip node_modules, .git, dist, and other common noise
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      await walkAndSearch(fullPath, regex, filePattern, matches, cwd);
      continue;
    }

    if (!entry.isFile()) continue;

    // Apply file pattern filter
    if (filePattern) {
      const relPath = path.relative(cwd, fullPath).replace(/\\/g, '/');
      if (!simpleGlobMatch(filePattern, relPath) && !simpleGlobMatch(filePattern, entry.name)) {
        continue;
      }
    }

    // Skip binary files by extension
    if (BINARY_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;

    try {
      const stat = await fs.stat(fullPath);
      if (stat.size > 2 * 1024 * 1024) continue; // Skip files > 2MB

      const content = await fs.readFile(fullPath, 'utf-8');
      const lines = content.split('\n');
      const relPath = path.relative(cwd, fullPath).replace(/\\/g, '/');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line && regex.test(line)) {
          matches.push({ file: relPath, line: i + 1, text: line });
          regex.lastIndex = 0; // Reset for global regexes
        }
      }
    } catch {
      // Skip unreadable files
    }
  }
}

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  '.cache',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.idea',
  '.vscode',
]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.webp',
  '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar',
  '.exe', '.dll', '.so', '.dylib', '.bin',
  '.mp3', '.mp4', '.avi', '.mov', '.wav',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.pyc', '.class', '.o', '.obj',
]);

/**
 * Simple glob matching supporting * and ? wildcards.
 */
function simpleGlobMatch(pattern: string, text: string): boolean {
  const regex = new RegExp(
    '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$',
  );
  return regex.test(text);
}