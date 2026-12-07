---
module: src/
files: 6
source: b56c5cfa1cde28a3
generated_by: DocNevis (claude-haiku-5-5)
---

# src/

## Purpose

Taskflow core library and CLI for managing a personal to-do list stored as JSON: task model with validation, a TaskManager that owns the in-memory task set and persistence, pluggable storage backends, and the command-line interface.

## Key files

- `src/index.js`: Public entry point re-exporting errors, storage, task, task manager, and the run function from cli.js.
- `src/task.js`: Task class plus normalizers and parsers for title, priority, tags, due dates (YYYY-MM-DD, today, tomorrow, +Nd) and timestamps; Task instances are frozen and immutable, changes produce new Task objects via with().
- `src/taskManager.js`: Holds tasks in a Map, assigns ids from nextId, implements add/get/update/complete/reopen/remove/clearCompleted/list/search/stats, persists via the storage object after each mutation and rolls back in-memory state on save failure; defines SORTERS and parseTaskId.
- `src/storage.js`: Storage backends: JsonFileStorage (atomic write via temp file and rename, missing file yields empty state) and MemoryStorage; validateState checks version, nextId and tasks shape; defaultStoragePath honors TASKFLOW_FILE.
- `src/cli.js`: Command parser and dispatcher built on node:util parseArgs; defines each command's options, output formatting, and exit codes (0 ok, 1 taskflow error, 2 usage error).
- `src/errors.js`: Error hierarchy rooted at TaskflowError: ValidationError (with field), NotFoundError (with id), StorageError.

## Public surface

- run(argv, { stdout, stderr, env, storage, clock })
- TaskManager (open, add, get, update, complete, reopen, remove, clearCompleted, list, search, stats, size, load)
- Task (constructor, fromJSON, toJSON, with, complete, reopen, isOverdue, isDueToday, hasTag, isDone; fields id, title, priority, tags, due, status, createdAt, completedAt)
- JsonFileStorage(filePath), MemoryStorage(initialState), defaultStoragePath(env), emptyState()
- parseDueDate(value, now), parseTaskId(value), SORTERS, PRIORITIES, STATUSES
- validateState(state), STORAGE_VERSION, DEFAULT_FILENAME, PATH_ENVIRONMENT_VARIABLE
- TaskflowError, ValidationError, NotFoundError, StorageError
- CLI commands: add, list, done, undo, edit, remove, search, stats, tags, today, week, next, clear, help; options -f/--file, -p, -t/--tag, -d, -a/--all, --done, --overdue, -s, --title, --clear-tags, --clear-due, --json

## How it works

The CLI parses arguments per command, opens a TaskManager over a storage backend (JsonFileStorage at the -f path or the default path), and calls the command handler, which writes lines through the injected output function. TaskManager.open loads the stored state, builds Task objects (validating each), and sets nextId to at least one past the highest existing id. Mutating methods build new Task objects, update the Map, and call save with the full state; on failure the in-memory change is reverted and the error rethrown. Errors that extend TaskflowError are printed to stderr with exit code 1, while UsageError from the CLI yields exit code 2. An unknown command or missing argument prints usage and returns 2, while help prints usage to stdout and returns 0.

## Watch out for

- Due dates are resolved against the injected clock in TaskManager.add and update (through parseDueDate with clock time), but the Task constructor calls parseDueDate without a reference date and createdAt defaults to new Date(), so the real current time is used there. Keep manager-side resolution intact when changing today/tomorrow/+Nd semantics.
- Task instances are frozen; mutation must go through with(), complete() or reopen(), which return new objects and must be stored back into the Map.
- Persistence rewrites the whole state on every change; there is no partial write.
- Priority sort uses PRIORITY_RANK then due date then id; the 'due' sorter orders null due dates last. search always uses the priority sorter.
- Tags are normalized to lowercase, strip a leading #, must match ^[a-z0-9][a-z0-9_-]*$, and are deduplicated and sorted.
- Titles are whitespace-collapsed and capped at 200 characters; the ValidationError field name appears in the message as 'field: message'.
- Storage files with an unexpected version number are rejected, so changing STORAGE_VERSION breaks existing user files without migration code.
- Temporary file names use process.pid, so concurrent writers in one process could collide on the temp path.
- done, undo and remove look up every id before changing anything, but each change is persisted separately, so a save failure partway through a list leaves earlier items already changed.
- In edit, --clear-tags and --clear-due are applied after -t and -d and so override them when both are given.
- MAX_TITLE_LENGTH, EXIT_* constants, formatLocalDate, UsageError and the normalizers (normalizeTitle, normalizePriority, normalizeTags) are not exported from index.js; cli.js exports EXIT_OK/EXIT_ERROR/EXIT_USAGE but index.js does not re-export cli.js constants.
