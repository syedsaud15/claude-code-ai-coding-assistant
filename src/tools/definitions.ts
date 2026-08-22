import type { ToolDefinition } from '../types/index.js';

/**
 * Tool definitions exposed to the AI provider.
 * These describe the available tools so the model knows when and how to call them.
 */

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'read_file',
    description:
      'Read the contents of a file. Use this to inspect source code, configs, or any text file within the workspace. Returns the file content or an error if the file does not exist or is too large.',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'Path to the file, relative to the workspace root',
        required: true,
      },
    ],
  },
  {
    name: 'write_file',
    description:
      'Create a new file or overwrite an existing file with the given content. Parent directories are created automatically. Use this to create or modify source code, configs, and other files.',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'Path to the file, relative to the workspace root',
        required: true,
      },
      {
        name: 'content',
        type: 'string',
        description: 'The full content to write to the file',
        required: true,
      },
    ],
  },
  {
    name: 'list_files',
    description:
      'List files and directories in the workspace. Use this to explore the project structure before making changes. Directories are shown first, then files, alphabetically.',
    parameters: [
      {
        name: 'path',
        type: 'string',
        description: 'Directory to list, relative to the workspace root (default: ".")',
      },
      {
        name: 'recursive',
        type: 'boolean',
        description: 'List files recursively (default: false)',
      },
    ],
  },
  {
    name: 'search_files',
    description:
      'Search for a regex pattern across files in the workspace. Returns matching lines with file paths and line numbers. Use this to find code, references, or patterns.',
    parameters: [
      {
        name: 'pattern',
        type: 'string',
        description: 'Regular expression pattern to search for',
        required: true,
      },
      {
        name: 'path',
        type: 'string',
        description: 'Directory to search in, relative to the workspace root (default: ".")',
      },
      {
        name: 'file_pattern',
        type: 'string',
        description: 'Glob pattern to filter files, e.g. "*.ts" (default: all files)',
      },
    ],
  },
  {
    name: 'run_command',
    description:
      'Execute a shell command in the workspace directory. Use this to run build tools, tests, git commands, or any CLI utility. The command runs with a timeout and output is captured.',
    parameters: [
      {
        name: 'command',
        type: 'string',
        description: 'The shell command to execute',
        required: true,
      },
      {
        name: 'timeout_ms',
        type: 'number',
        description: 'Timeout in milliseconds (default: 30000, max: 120000)',
      },
    ],
  },
];