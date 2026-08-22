import type { Config, ToolHandler, ToolName } from '../types/index.js';
import { TOOL_DEFINITIONS } from './definitions.js';
import {
  createListFilesTool,
  createReadFileTool,
  createSearchFilesTool,
  createWriteFileTool,
} from './fileTools.js';
import { createShellTool } from './shellTool.js';

/**
 * Tool registry: creates and registers all available tools.
 * Returns a Map of tool name -> handler function.
 */

export interface ToolRegistryOptions {
  cwd: string;
  config: Config;
}

export function createToolRegistry(options: ToolRegistryOptions): Map<ToolName, ToolHandler> {
  const { cwd, config } = options;

  const tools = new Map<ToolName, ToolHandler>();

  tools.set('read_file', createReadFileTool(cwd));
  tools.set('write_file', createWriteFileTool(cwd));
  tools.set('list_files', createListFilesTool(cwd));
  tools.set('search_files', createSearchFilesTool(cwd));
  tools.set(
    'run_command',
    createShellTool({
      cwd,
      ...(config.allowedCommands ? { allowedCommands: config.allowedCommands } : {}),
      maxOutput: config.maxToolOutput,
    }),
  );

  return tools;
}

export { TOOL_DEFINITIONS };