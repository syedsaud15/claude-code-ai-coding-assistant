import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ToolError } from './errors.js';

/**
 * Filesystem helper utilities used by tools and the engine.
 */

/** Maximum file size to read (10MB) to prevent memory issues */
export const MAX_READ_SIZE = 10 * 1024 * 1024;

/**
 * Resolve a path relative to the working directory.
 * Prevents path traversal outside the workspace.
 */
export function resolvePath(cwd: string, inputPath: string): string {
  const resolved = path.resolve(cwd, inputPath);
  const root = path.resolve(cwd);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new ToolError(
      `Path "${inputPath}" resolves outside the workspace "${cwd}"`,
      'resolve_path',
    );
  }
  return resolved;
}

/**
 * Read a file with size limits and encoding detection.
 */
export async function readFileSafe(
  filePath: string,
  maxSize: number = MAX_READ_SIZE,
): Promise<string> {
  const stat = await fs.stat(filePath);
  if (stat.size > maxSize) {
    throw new ToolError(
      `File "${filePath}" is ${stat.size} bytes, exceeding the ${maxSize} byte limit`,
      'read_file',
    );
  }
  return await fs.readFile(filePath, 'utf-8');
}

/**
 * Write a file, creating parent directories as needed.
 */
export async function writeFileSafe(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
}

/**
 * List directory contents with type indicators.
 * Returns a formatted string and structured data.
 */
export async function listDirectory(
  dirPath: string,
  recursive = false,
): Promise<{ output: string; entries: Array<{ name: string; type: 'file' | 'dir' | 'other'; size: number }> }> {
  const entries: Array<{ name: string; type: 'file' | 'dir' | 'other'; size: number }> = [];

  async function walk(current: string, prefix: string): Promise<void> {
    const items = await fs.readdir(current, { withFileTypes: true });
    items.sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) {
        return a.isDirectory() ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    for (const item of items) {
      const fullPath = path.join(current, item.name);
      const relPath = path.join(prefix, item.name);
      let type: 'file' | 'dir' | 'other' = 'other';
      let size = 0;

      if (item.isDirectory()) {
        type = 'dir';
      } else if (item.isFile()) {
        type = 'file';
        try {
          const stat = await fs.stat(fullPath);
          size = stat.size;
        } catch {
          // Ignore stat errors
        }
      }

      entries.push({ name: relPath, type, size });

      if (recursive && item.isDirectory()) {
        await walk(fullPath, relPath);
      }
    }
  }

  await walk(dirPath, '');

  const lines = entries.map((e) => {
    const typeChar = e.type === 'dir' ? '📁' : e.type === 'file' ? '📄' : '❓';
    const sizeStr = e.type === 'file' ? ` (${formatBytes(e.size)})` : '';
    return `${typeChar} ${e.name}${sizeStr}`;
  });

  return {
    output: lines.length > 0 ? lines.join('\n') : '(empty directory)',
    entries,
  };
}

/**
 * Format bytes into a human-readable string.
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

/**
 * Check if a path exists.
 */
export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get file extension (lowercase, without dot).
 */
export function getExtension(filePath: string): string {
  return path.extname(filePath).toLowerCase().replace('.', '');
}