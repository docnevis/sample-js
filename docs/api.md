# Library API

Public exports of the taskflow package and the errors it throws.

## Exports

<!-- docnevis:begin id=api-public-export -->
| Name | Kind | Signature | Module |
| --- | --- | --- | --- |
| `DEFAULT_FILENAME` | constant | '.taskflow.json' | src/storage.js |
| `defaultStoragePath` | function | (environment = process.env) | src/storage.js |
| `emptyState` | function | () | src/storage.js |
| `JsonFileStorage` | class | (filePath = defaultStoragePath()) | src/storage.js |
| `MemoryStorage` | class | (initialState = emptyState()) | src/storage.js |
| `NotFoundError` | class | (id) | src/errors.js |
| `parseDueDate` | function | (value, now = new Date()) | src/task.js |
| `parseTaskId` | function | (value) | src/taskManager.js |
| `PATH_ENVIRONMENT_VARIABLE` | constant | 'TASKFLOW_FILE' | src/storage.js |
| `PRIORITIES` | constant | Object.freeze(['low', 'medium', 'high']) | src/task.js |
| `run` | function | (argv, { stdout = process.stdout, stderr = process.stderr, env = process.env, storage, clock = () => new Date() } = {}) | src/cli.js |
| `SORTERS` | constant | { priority, due, created, title } | src/taskManager.js |
| `STATUSES` | constant | ['todo', 'done'] | src/task.js |
| `STORAGE_VERSION` | constant | 1 | src/storage.js |
| `StorageError` | class | (message, options) | src/errors.js |
| `Task` | class | constructor({ id, title, priority = 'medium', tags = [], due = null, status = 'todo', createdAt = new Date(), completedAt = null }) | src/task.js |
| `TaskflowError` | class | (message, options) | src/errors.js |
| `TaskManager` | class | (storage, { clock = () => new Date() } = {}) | src/taskManager.js |
| `validateState` | function | validateState(state) | src/storage.js |
| `ValidationError` | class | (field, message) | src/errors.js |
<!-- docnevis:end -->

## Error handling

Every error that taskflow throws on purpose extends `TaskflowError`, which itself extends the built-in `Error`. The constructor sets each error's `name` to its class name, so a `ValidationError` reports `name === 'ValidationError'`.

- `ValidationError(field, message)` is thrown when input is invalid. Its message is formatted as `${field}: ${message}`, and the `field` property holds the name of the offending field.
- `NotFoundError(id)` is thrown when no task has the given id. Its message is `no task with id ${id}`, and the id is stored on `id`.
- `StorageError` is thrown by the storage backends. This happens when stored data fails `validateState`, when the file contains invalid JSON, or when the file can't be read or written. If an underlying error caused the failure, it is attached as `cause`.

These errors don't have a `code` property. To tell them apart, use `instanceof` or check `name`. Catching `TaskflowError` handles every taskflow error and lets unrelated exceptions pass through:

```js
import { TaskflowError, NotFoundError } from 'taskflow';

try {
  // ... work with a TaskManager
} catch (error) {
  if (error instanceof NotFoundError) {
    // handle a missing task
  } else if (error instanceof TaskflowError) {
    // handle any other taskflow error
  } else {
    throw error;
  }
}
```

## Errors

<!-- docnevis:begin id=api-error-class -->
| Class | Extends | Message |
| --- | --- | --- |
| `NotFoundError` | TaskflowError | no task with id ${id} |
| `StorageError` | TaskflowError | Thrown for storage failures, and it adds no behavior beyond the base TaskflowError class. |
| `TaskflowError` | Error | Base error class for all taskflow errors, which sets the error name to the subclass name and forwards the message and options to Error. |
| `ValidationError` | TaskflowError | ${field}: ${message} |
<!-- docnevis:end -->
