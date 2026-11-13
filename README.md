# taskflow

Project overview, installation, quick start and the list of CLI commands.

## Overview

taskflow is a task manager for Node.js 18.18 or newer. You can use it in two ways: as a command-line tool (`taskflow`) or as an ES module library built around `TaskManager`.

Tasks are saved in a JSON file through `JsonFileStorage`. Each task has a title, a priority, tags and an optional due date, and can be open or done. The CLI picks the task file in this order:

1. the `-f`/`--file` option, if given
2. the `$TASKFLOW_FILE` environment variable, if set
3. `~/.taskflow.json` otherwise

The CLI exits with `EXIT_OK` (0) on success, `EXIT_ERROR` (1) when taskflow reports an error, and `EXIT_USAGE` (2) on bad usage. Bad usage includes an unknown command, missing arguments, invalid options, or running `taskflow` with no command.

## Installation

taskflow needs Node.js 18.18 or later.

- **CLI:** install the package globally with npm. This puts the `taskflow` command on your PATH.
- **Library:** install it as a local dependency of your project and import it as an ES module.
- **From source:** in a checkout of the repository, install dependencies with npm install, then start the CLI with npm start.

## Quick start

A short CLI session:

```sh
taskflow add Buy milk -t home     # Added task #1 (medium): Buy milk
taskflow list                     # shows open tasks, sorted by priority
taskflow done 1                   # Completed task 1: Buy milk
taskflow undo 1                   # Reopened task 1: Buy milk
taskflow list -a                  # shows open and completed tasks
```

To use a different task file for a single run, add `-f <path>`. Run `taskflow help` to print the usage text.

To use taskflow as a library:

1. Create a storage backend with `new JsonFileStorage(path)`.
2. Open a manager with `await TaskManager.open(storage, { clock })`.
3. Call its methods. `add({ title, priority, tags, due })` creates a task and returns it. `list({ status, tag, priority, overdue, sortBy })` returns the matching tasks. `complete(id)` and `reopen(id)` change a task's status.

The CLI's `run` function works the same way and returns its exit code.

For details, see docs/cli.md (commands and options), docs/api.md (the library API) and docs/data-model.md (the task format).

## Commands

<!-- docnevis:begin id=readme-cli-command -->
- `add`
- `clear`
- `done`
- `edit`
- `help`
- `list`
- `next`
- `remove`
- `search`
- `stats`
- `tags`
- `today`
- `undo`
<!-- docnevis:end -->

## Contributing

The repository has three top-level directories:

- **bin/** holds the `taskflow` executable.
- **src/** holds the library and the CLI, for example `cli.js`, `taskManager.js`, `storage.js` and `errors.js`.
- **tests/** holds the tests.

Run the tests with npm test, which uses Node's built-in test runner (node --test). A workflow in .github/workflows builds the documentation. taskflow is released under the MIT license.
