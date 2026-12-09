---
module: tests/
files: 3
source: ac99ed84df766b9a
generated_by: DocNevis (claude-haiku-5-5)
---

# tests/

## Purpose

Test suite for the task manager: CLI behaviour, task model validation and normalization, and TaskManager persistence, sorting, filtering and statistics. It exercises src/cli.js, src/task.js, src/taskManager.js, src/storage.js and src/errors.js through their public APIs.

## Key files

- `tests/cli.test.js`: End-to-end tests of run(argv, { stdout, stderr, storage, clock }) using MemoryStorage and a fixed clock; checks exit codes (EXIT_OK, EXIT_ERROR, EXIT_USAGE), printed table layout, and command behaviour for add, list (including --done and --all), done, edit, search, stats (including stats --json), tags, next, today, remove, clear and help, plus usage error handling for unknown commands, bad options and missing ids.
- `tests/task.test.js`: Unit tests for normalizeTitle, normalizeTags, parseDueDate and the Task class: defaults, immutability, overdue and due-today logic, complete and reopen, and JSON round trip via toJSON and fromJSON.
- `tests/taskManager.test.js`: Unit tests for TaskManager against MemoryStorage and JsonFileStorage: id assignment, persistence, sorting, filtering, update, remove, search, stats, clearCompleted, rollback on save failure, and corrupt or unsupported storage files. Also checks that JsonFileStorage creates missing parent directories.

## Public surface

- Test files import from src/cli.js: EXIT_ERROR, EXIT_OK, EXIT_USAGE, run
- CLI commands exercised through run(): add, list (with --done and --all), done, edit, search, stats (with --json), tags, next, today, remove, clear, help
- Test files import from src/storage.js: MemoryStorage, JsonFileStorage
- Test files import from src/errors.js: NotFoundError, StorageError, ValidationError
- Test files import from src/task.js: Task, normalizeTags, normalizeTitle, parseDueDate
- Task members exercised: isDone, isOverdue(now), isDueToday(now), complete(now), reopen(), toJSON(), Task.fromJSON(); constructor rejects invalid id and priority
- Test files import from src/taskManager.js: TaskManager with open, add, get, list (options: sortBy, tag, priority, overdue, status), update, complete, reopen, remove, search, stats, clearCompleted, size, load; new TaskManager(storage) without load() throws on use
- MemoryStorage.snapshot() is used by tests to read persisted state

## How it works

Each test file is a node:test suite using node:assert/strict. The CLI tests build a fresh MemoryStorage in beforeEach and call run() with capture objects for stdout and stderr, asserting on returned exit codes and printed text. The task tests construct Task instances directly with a fixed NOW date. The TaskManager tests seed a manager with four tasks through a helper, then check ordering, filtering and stats against that fixed dataset. JsonFileStorage tests use a temporary directory that is created before all tests and removed after, and write into a nested path to confirm directory creation.

## Watch out for

- Tests depend on a fixed clock of 2026-10-28 09:30 local time; relative dates such as 'today', 'tomorrow' and '+5d' resolve against it, and the today and next commands depend on it too, so changing the clock or date logic changes expected values.
- The priority-then-due sort order and the expected id arrays (for example [3, 2, 1, 4] for due sort) are tied to the seeded data in seededManager; altering the seed data breaks many assertions.
- Rollback behaviour is tested by passing a fake storage object whose save() throws; in-memory state must be restored after a failed complete() or remove().
- CLI tests match exact whitespace in the table output with regexes; column spacing changes will break them.
- The tags command test expects the message 'No tags on open tasks' when there are none, and counts only open tasks, so changes to tags output or done-task filtering break it.
- The test named 'reports missing tasks without changing anything' in cli.test.js checks that removing a nonexistent id (9) fails with 'no task with id 9' and leaves other tasks intact. Its it() call has an extra leading space of indentation, which is inconsistent with the rest of the file.
- The first CLI test expects 'add' with an invalid date to return EXIT_ERROR and print 'invalid date', but the add command is passed a title made of several words plus options; argument parsing is part of what is being tested.
