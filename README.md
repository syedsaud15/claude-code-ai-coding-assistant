# 🤖 AI Coding Assistant

A production-ready AI coding assistant CLI that executes coding tasks using configurable AI providers and a safe tool system. It can read/write files, search code, list directories, and run shell commands — all sandboxed to your workspace.

## Features

- 🛠️ **Tool System** — read/write files, search code, list directories, run shell commands
- 🔌 **Provider Abstraction** — OpenAI-compatible API (works with OpenAI, Ollama, LM Studio, etc.) + built-in mock provider for offline testing
- 🔄 **Agent Loop** — automatically executes tool calls and feeds results back to the model until the task is complete
- 💬 **Interactive REPL** — chat with the assistant in your terminal with slash commands
- ⚡ **Single-shot Mode** — pass a prompt as a CLI argument for one-off tasks
- 🔒 **Safety Controls** — path traversal protection, command allowlists, output limits, timeouts
- 📝 **Conversation History** — maintains context across turns with smart trimming
- 🎨 **Beautiful CLI** — colored output, streaming responses, tool call visualization

## Quick Start

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Run with the mock provider (no API key needed)
node dist/index.js "Hello, what can you do?"

# Run interactively
node dist/index.js
```

## Configuration

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

### Using OpenAI

```bash
# .env
AICA_PROVIDER=openai
AICA_OPENAI_API_KEY=sk-your-key
AICA_OPENAI_MODEL=gpt-4o-mini
```

### Using Ollama (local)

```bash
# .env
AICA_PROVIDER=openai
AICA_OPENAI_API_KEY=ollama  # any value works
AICA_OPENAI_BASE_URL=http://localhost:11434/v1
AICA_OPENAI_MODEL=llama3
```

### Using LM Studio (local)

```bash
# .env
AICA_PROVIDER=openai
AICA_OPENAI_API_KEY=lm-studio  # any value works
AICA_OPENAI_BASE_URL=http://localhost:1234/v1
AICA_OPENAI_MODEL=local-model
```

## CLI Usage

```bash
# Interactive mode
aica

# Single-shot mode
aica "Create a todo app in the current directory"

# Specify provider
aica -p mock "Explain this project"

# Specify model
aica -m gpt-4o "Refactor this code"

# Work in a different directory
aica -c /path/to/project "List the files"

# Verbose logging
aica --verbose "Debug this issue"
```

### Interactive Commands

| Command | Description |
|---------|-------------|
| `/help` | Show available commands |
| `/clear` | Clear conversation history |
| `/exit` | Exit the assistant |
| `/quit` | Exit the assistant |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `AICA_PROVIDER` | `openai` | Provider: `openai` or `mock` |
| `AICA_OPENAI_API_KEY` | — | OpenAI-compatible API key |
| `AICA_OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `AICA_OPENAI_MODEL` | `gpt-4o-mini` | Model to use |
| `AICA_MAX_TOOL_ITERATIONS` | `10` | Max tool-call iterations per turn |
| `AICA_MAX_HISTORY_MESSAGES` | `20` | Max conversation history messages |
| `AICA_SYSTEM_PROMPT_FILE` | — | Custom system prompt file path |
| `AICA_ALLOWED_COMMANDS` | — | Comma-separated command allowlist |
| `AICA_MAX_TOOL_OUTPUT` | `20000` | Max tool output characters |
| `AICA_LOG_LEVEL` | `info` | Log level: `debug`, `info`, `warn`, `error` |

## Tools

The assistant has access to these tools:

| Tool | Description |
|------|-------------|
| `read_file` | Read file contents (10MB limit, path-traversal protected) |
| `write_file` | Create/overwrite files with auto-created directories |
| `list_files` | List directory contents (recursive option) |
| `search_files` | Regex search across files (ignores node_modules, .git, etc.) |
| `run_command` | Execute shell commands (timeout, output limits, allowlist) |

## Development

```bash
# Type check
npm run typecheck

# Build
npm run build

# Run tests (unit + integration)
npm test

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration

# Watch mode
npm run test:watch

# Run in dev mode (no build needed)
npm run dev -- "Hello"
```

## Project Structure

```
ai-coding-assistant/
├── src/
│   ├── index.ts              # CLI entry point
│   ├── types/                # Shared TypeScript types
│   ├── config/               # Configuration loader
│   ├── providers/            # AI providers (OpenAI, Mock)
│   ├── tools/                # Tool system (file, search, shell)
│   ├── engine/               # Agent loop + conversation management
│   ├── cli/                  # CLI runner + rendering
│   └── utils/                # Logger, errors, filesystem helpers
├── tests/
│   ├── unit/                 # Unit tests
│   └── integration/          # Integration tests
├── docs/                     # Documentation
├── .env.example              # Environment template
└── package.json
```

## License

MIT