---
module: bin/
files: 1
source: 9c113301bb0440ab
generated_by: DocNevis (claude-haiku-5-5)
---

# bin/

## Purpose

Thin executable entry point for the taskflow CLI. It forwards command-line arguments to the `run` function in src/cli.js and sets the process exit code from its result.

## Key files

- `bin/taskflow.js`: Node shebang script (`#!/usr/bin/env node`). Imports `run` from ../src/cli.js, calls it with `process.argv.slice(2)`, and assigns the awaited result to `process.exitCode`.

## Public surface

- Executable script bin/taskflow.js, invoked from the shell as a Node program
- Imports `run` from ../src/cli.js (the real command logic lives there)

## How it works

The script is an ES module that top-level-awaits `run(process.argv.slice(2))`, dropping the node binary path and script path from argv. It stores the resolved value in `process.exitCode`, so the process exits with whatever code `run` returns. All parsing, subcommands, and output live in src/cli.js and the modules it imports; this file adds no logic of its own. The shown files do not reveal how the `taskflow` command name is registered for this script.

## Watch out for

- Behavior changes belong in src/cli.js, not here. Keep this file a thin wrapper.
- `run` must resolve to an exit code (number or undefined). Returning something else changes the process exit status in unexpected ways.
- Top-level await requires ESM. Do not convert this file to CommonJS or it will fail to load.
- Argument slicing assumes Node is launched as `node bin/taskflow.js ...`. Changing the argv layout breaks parsing.
- The shebang line must stay first, and the file should remain executable if it is installed as a bin entry.
