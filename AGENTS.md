# AGENTS.md

Guidance for AI coding agents working in this repository. Sections between `docnevis`
markers are generated from the code by DocNevis and updated when the code changes; edit
the text outside them freely.

## Overview

<!-- docnevis:begin id=agents-overview source=b31328a69a900945 -->
taskflow is a task manager for Node.js 18.18 or newer. You can use it as a command-line tool (`taskflow`) or as an ES module library built around `TaskManager`. Tasks have a title, priority, tags, an optional due date and a status (open or done), and are saved to a JSON file through `JsonFileStorage`. The CLI chooses the file from `-f`/`--file`, then `$TASKFLOW_FILE`, then `~/.taskflow.json`. It exits with `EXIT_OK` (0), `EXIT_ERROR` (1) or `EXIT_USAGE` (2). The code is split into three directories: `bin/` holds the `taskflow` executable, `src/` holds the library and CLI (`cli.js`, `taskManager.js`, `storage.js`, `errors.js`, with `src/index.js` as the entry point), and `tests/` holds tests that run on Node's built-in test runner.
<!-- docnevis:end -->

## Commands

<!-- docnevis:begin id=agents-commands source=b31328a69a900945 -->
- `npm install`: Install dependencies
- `npm start`: Run the CLI from source
- `npm test`: Run tests (node --test)
- `taskflow help`: Print CLI usage
<!-- docnevis:end -->

## Layout

<!-- docnevis:begin id=agents-layout -->
- `./` (2 files, top level): Package manifest for the `taskflow` npm package (version 0.1.0, MIT). ([card](ai-docs/cards/root.md))
- `.github/` (2 files): GitHub Actions workflow that runs the docnevis/docnevis action to check documentation on pull requests and to open or update a documentation-fix pull request... ([card](ai-docs/cards/github.md))
- `bin/` (1 file): Thin executable entry point for the taskflow CLI. ([card](ai-docs/cards/bin.md))
- `src/` (6 files): Taskflow core library and CLI for managing a personal to-do list stored as JSON: task model with validation, a TaskManager that owns the in-memory task set and... ([card](ai-docs/cards/src.md))
- `tests/` (3 files): Test suite for the task manager: CLI behaviour, task model validation and normalization, and TaskManager persistence, sorting, filtering and statistics. ([card](ai-docs/cards/tests.md))
<!-- docnevis:end -->

## What the code defines

<!-- docnevis:begin id=agents-facts -->
- **cli_command** (14): A subcommand the taskflow CLI accepts (e.g. add, list, done), identified from argument parsing or command dispatch logic. Documented in `README.md`, `docs/cli.md`, `docs/data-model.md`.
  `add`, `clear`, `done`, `edit`, `help`, `list`, `next`, `remove`, `search`, `stats`, `tags`, `today`, `undo`, `week`
- **cli_option** (12): A command-line flag or option parsed by the CLI, including its short/long form and default value. Documented in `README.md`, `docs/cli.md`, `docs/data-model.md`.
  `all`, `clear-due`, `clear-tags`, `done`, `due`, `file`, `json`, `overdue`, `priority`, `sort`, `tag`, `title`
- **public_export** (20): A function, class, or constant exported from the package entry point or re-exported modules that forms the public library API. Documented in `README.md`, `docs/api.md`, `docs/data-model.md`.
  `DEFAULT_FILENAME`, `defaultStoragePath`, `emptyState`, `JsonFileStorage`, `MemoryStorage`, `NotFoundError`, `parseDueDate`, `parseTaskId`, `PATH_ENVIRONMENT_VARIABLE`, `PRIORITIES`, `run`, `SORTERS`, `STATUSES`, `STORAGE_VERSION`, `StorageError`, `Task`, `TaskflowError`, `TaskManager`, `validateState`, `ValidationError`
- **task_field** (8): A property of the Task model (constructor fields, defaults, allowed status/priority values) defined in the task module. Documented in `docs/cli.md`, `docs/data-model.md`.
  `completedAt`, `createdAt`, `due`, `id`, `priority`, `status`, `tags`, `title`
- **error_class** (4): A custom error class or error code thrown by the library, along with the condition that triggers it. Documented in `docs/api.md`.
  `NotFoundError`, `StorageError`, `TaskflowError`, `ValidationError`
- **storage_setting** (4): A storage-related configuration value such as the default data file path, file format, or environment variable read by the storage module. Documented in `docs/api.md`, `docs/data-model.md`.
  `DEFAULT_FILENAME`, `defaultStoragePath`, `PATH_ENVIRONMENT_VARIABLE`, `STORAGE_VERSION`
<!-- docnevis:end -->

## Documentation

<!-- docnevis:begin id=agents-docs -->
- [taskflow](README.md)
- [Library API](docs/api.md)
- [Command-line reference](docs/cli.md)
- [Tasks and storage](docs/data-model.md)
<!-- docnevis:end -->

## Working with the docs

<!-- docnevis:begin id=agents-rules -->
- Sections between `docnevis:begin` and `docnevis:end` markers, in these docs and in
  this file, are generated. Change the code or `.docnevis.yml`, not the generated text.
- After changing code, run `docnevis check` to see which docs it made outdated, and
  `docnevis run --mode write` to update them.
- `.docnevis/decisions.json` records parts of the docs reviewed as "no change needed".
<!-- docnevis:end -->
