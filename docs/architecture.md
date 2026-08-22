# Architecture

This document describes the architecture of the AI Coding Assistant.

## Overview

The AI Coding Assistant is a CLI application built with TypeScript (ESM) that connects to AI providers and gives the model tools to interact with the filesystem and shell. The core loop is:

```
User Prompt
    ↓
[AssistantEngine] ──messages──→ [Provider]
    ↑                              ↓
    │                         Tool Calls?
    │                         ┌────┴────┐
    │                         Yes       No
    │                          ↓         ↓
    │                    [Tool System]  Final Response
    │                          ↓
    └────── tool results ──────┘
```

## Module Structure

```
src/
├── index.ts          # Entry point: parses CLI args, calls runCli
├── types/            # Shared TypeScript types (contracts between modules)
├── config/           # Loads & validates config from env vars
├── providers/        # AI provider implementations
│   ├── openai.ts     # OpenAI-compatible provider (streaming + tool calls)
│   ├── mock.ts       # Mock provider for offline testing
│   └── index.ts      # Provider factory
├── tools/            # Tool system
│   ├── definitions.ts # Tool schemas sent to the model
│   ├── fileTools.ts  # read_file, write_file, list_files, search_files
│   ├── shellTool.ts  # run_command (with safety controls)
│   └── index.ts      # Tool registry factory
├── engine/           # Core agent loop
│   ├── index.ts      # AssistantEngine class
│   ├── conversation.ts # Conversation history manager
│   └── systemPrompt.ts # System prompt builder
├── cli/              # CLI layer
│   ├── index.ts      # runCli: interactive REPL + single-shot mode
│   └── render.ts     # Terminal rendering utilities
└── utils/            # Shared utilities
    ├── logger.ts     # Leveled logger (stderr)
    ├── errors.ts     # Custom error types
    └── fs.ts         # Filesystem helpers (safe path resolution, etc.)
```

## Key Design Decisions

### 1. Provider Abstraction

The `Provider` interface defines two methods:

```typescript
interface Provider {
  complete(options: ChatCompletionOptions): Promise<AssistantMessage>;
  stream(options: ChatCompletionOptions): AsyncIterable<StreamChunk>;
}
```

- **`complete`** — used by the engine for the agent loop (needs tool calls)
- **`stream`** — available for future streaming UI support

The `OpenAIProvider` works with any OpenAI-compatible endpoint (OpenAI, Ollama, LM Studio, Azure, etc.) by making the base URL configurable. The `MockProvider` enables offline development and testing.

### 2. Tool System

Tools are registered in a `Map<ToolName, ToolHandler>`:

```typescript
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;
```

Each tool:
- Validates its arguments
- Resolves paths safely (prevents path traversal)
- Returns a `ToolResult` with `success`, `output`, and optional structured `data`

The `run_command` tool has additional safety:
- **Allowlist** — restrict to specific commands via `AICA_ALLOWED_COMMANDS`
- **Timeout** — default 30s, max 120s
- **Output limit** — truncates output to prevent context flooding

### 3. Agent Loop

The `AssistantEngine` runs the agent loop:

1. Add user message to conversation
2. Send messages + tool definitions to provider
3. If provider returns tool calls:
   - Add assistant message with tool calls
   - Execute each tool
   - Add tool results to conversation
   - Repeat from step 2
4. If provider returns text (no tool calls):
   - Add assistant message
   - Return the response

The loop is bounded by `maxToolIterations` (default 10) to prevent infinite loops.

### 4. Conversation Management

The `Conversation` class:
- Maintains the message list (excluding system prompt)
- Applies the system prompt on `getMessages()`
- Trims to `maxHistoryMessages` (default 20)
- Never splits tool-call groups when trimming (a tool result without its preceding assistant tool-call message would confuse the model)

### 5. Safety

- **Path traversal protection** — all file paths are resolved and validated against the workspace root
- **Command allowlist** — optional restriction on shell commands
- **Output limits** — file reads capped at 10MB, tool output capped at 20KB
- **Timeouts** — shell commands have configurable timeouts
- **Binary file detection** — search skips binary files by extension
- **Ignored directories** — search skips `node_modules`, `.git`, `dist`, etc.

### 6. Error Handling

Custom error hierarchy:

```
AssistantError
├── ConfigError     # Configuration problems
├── ProviderError   # AI provider failures (network, API, rate limits)
├── ToolError       # Tool execution failures
└── EngineError     # Agent loop failures (e.g., max iterations)
```

The engine catches tool errors and converts them to tool result messages so the model can see the error and try to recover.

## Data Flow

### Single-shot Mode

```
CLI args → runCli() → buildRuntime() → AssistantEngine.runTurn(prompt)
    → Conversation.addUserMessage()
    → Provider.complete(messages, tools)
    → [tool calls?] → executeTool() → Conversation.addToolResult()
    → [no tool calls] → return response → print to stdout
```

### Interactive Mode

```
REPL loop:
  readline prompt → user input
    → /command? → handleCommand()
    → else → runTurn(input) → print response
```

## Testing Strategy

- **Unit tests** (`tests/unit/`) — test each module in isolation:
  - Config loading and validation
  - Conversation history management
  - Tool behavior (file, search, shell)
  - Provider behavior (mock + OpenAI error handling)
  - Engine agent loop (tool calls, errors, max iterations)
- **Integration tests** (`tests/integration/`) — test the full system:
  - Engine with real tool registry (reads/writes real files, runs real commands)
  - CLI spawned as a subprocess (mock provider, flags, version)

Tests use Node's built-in `node:test` runner with `tsx` for TypeScript support.