---
module: ./
files: 2
source: 89ac434958b819c2
generated_by: DocNevis (claude-haiku-5-5)
---

# ./

## Purpose

Package manifest for the `taskflow` npm package (version 0.1.0, MIT). It defines the package entry point, the `taskflow` CLI binary, the npm scripts, and the git ignore rules. The module's own code lives in `bin/` and `src/`, which are not included in this context.

## Key files

- `package.json`: Declares ESM ("type": "module"), the main and exports entry ("." -> ./src/index.js), the bin entry (taskflow -> ./bin/taskflow.js), the published files list (bin, src), scripts (start, test), and engines (node >=18.18).
- `.gitignore`: Ignores node_modules/, coverage/, *.log, and .docnevis/cache/ (AI answer cache). The rest of .docnevis/ is committed.

## Public surface

- Package import "." resolves to ./src/index.js (the only exported entry point)
- CLI command `taskflow` runs ./bin/taskflow.js
- npm script `start`: node bin/taskflow.js
- npm script `test`: node --test

## How it works

The package is ESM because of `\"type\": \"module\"`, so files under src/ and bin/ must use import/export syntax. The `exports` map only exposes the root entry, so consumers import the package name and get ./src/index.js; other paths are not exposed through this map. The `bin` field installs `taskflow` as a command pointing to ./bin/taskflow.js, and `npm start` runs the same file. Only the `bin` and `src` directories are included in the published package, as set by `files`. Tests run through `node --test` with its default file discovery.

## Watch out for

- Only `bin/` and `src/` are published (`files`). Any new top-level directory needed at runtime will be missing from the npm package unless added to `files`.
- The `exports` map only defines ".". Adding a new public module requires a new `exports` entry, or consumers cannot import it by subpath.
- `type: module` means CommonJS `require` and `module.exports` will not work in the source files.
- `engines` requires Node >=18.18. Do not use APIs or syntax newer than that without updating it.
- `.docnevis/cache/` is git-ignored, but the other `.docnevis/` files are committed. Do not add them to `.gitignore`.
- `npm test` runs `node --test` with no arguments, so test files must match Node's default discovery patterns to be picked up.
