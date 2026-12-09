# Tasks and storage

The Task model fields and how tasks are persisted to disk.

## Task model

A `Task` is an immutable object. You build it from a plain object of fields. The constructor checks and normalizes every field, then freezes the instance. If a value is invalid, it throws a `ValidationError` that names the field.

- **id** must be a positive integer. The stored state also keeps a `nextId` counter, which starts at 1.
- **title** is required. It is trimmed and runs of whitespace are collapsed to one space. It must not be empty and can be at most `MAX_TITLE_LENGTH` (200) characters.
- **priority** is one of `low`, `medium` or `high` and defaults to `medium`. Input is trimmed and lowercased.
- **status** is either `todo` or `done` and defaults to `todo`.
- **tags** can be an array or a comma-separated string. Each tag is trimmed, lowercased and has any leading `#` removed. Empty entries are skipped. Each tag must match `^[a-z0-9][a-z0-9_-]*$`. Duplicates are removed and the result is sorted.
- **due** is stored as a `YYYY-MM-DD` string, or `null`. `parseDueDate` accepts these forms:
  - a valid calendar date written as `YYYY-MM-DD`
  - `today`
  - `tomorrow`
  - `+Nd`, meaning N days from now, with up to three digits
  - a `Date` object

  Relative values are worked out in local time.
- **createdAt** defaults to the current time. **completedAt** is set only when the status is `done`, and falls back to `createdAt` if you don't give it. Both are stored as ISO timestamps.

Tasks never change in place. `with(changes)`, `complete()` and `reopen()` each return a new `Task`. `toJSON()` and `Task.fromJSON()` convert a task to and from its plain stored form.

## Task fields

<!-- docnevis:begin id=data-model-task-field -->
| Field | Type | Default | Allowed values | Required |
| --- | --- | --- | --- | --- |
| `completedAt` | string (ISO timestamp) or null | null | any value that parses as a date, stored as an ISO timestamp; only kept when status is done | no |
| `createdAt` | string (ISO timestamp) | new Date() | any value that parses as a date, stored as an ISO timestamp | no |
| `due` | string or null | null | YYYY-MM-DD, today, tomorrow, +Nd, a Date, or empty for none | no |
| `id` | integer | none | positive integers | yes |
| `priority` | string | medium | low, medium, high | no |
| `status` | string | todo | todo, done | no |
| `tags` | array of strings | [] | lowercase tags matching letters, digits, underscore or hyphen, optionally prefixed with #; or a comma separated string | no |
| `title` | string | none | non-empty string up to 200 characters after trimming and collapsing whitespace | yes |
<!-- docnevis:end -->

## Storage

All state is stored as one JSON object with this shape: `{ version, nextId, tasks }`. `emptyState()` returns a fresh state: `STORAGE_VERSION` (currently 1), `nextId` set to 1, and no tasks.

`JsonFileStorage` reads and writes this object in a file. If you don't give it a path, it uses `defaultStoragePath()`. That function returns the value of the `TASKFLOW_FILE` environment variable if it is set. Otherwise it returns `.taskflow.json` in your home directory. The path is always resolved to an absolute path.

- **Loading:** a missing file counts as an empty state. A file that can't be read, isn't valid JSON or fails validation raises a `StorageError`.
- **Saving:** `save` validates the state and creates the parent directory if needed. It writes pretty-printed JSON to a temporary file next to the target, then renames that file into place. If anything fails, the temporary file is deleted and a `StorageError` is raised.

`validateState` runs on every load and save. It requires the state to be a non-array object. Its `version` must equal `STORAGE_VERSION`, so files with any other version are rejected. Its `nextId` must be a positive integer and its `tasks` must be an array.

`MemoryStorage` has the same `load`/`save` interface but keeps a validated deep copy of the state in memory. `snapshot()` returns a copy of that state.

## Storage settings

<!-- docnevis:begin id=data-model-storage-setting -->
| Setting | Default | Environment variable | Description |
| --- | --- | --- | --- |
| `DEFAULT_FILENAME` | .taskflow.json | none | Name of the default data file created in the user's home directory. |
| `defaultStoragePath` | path.join(homedir(), DEFAULT_FILENAME) | TASKFLOW_FILE | Returns the storage file path from the environment override or the default file in the home directory. |
| `PATH_ENVIRONMENT_VARIABLE` | TASKFLOW_FILE | TASKFLOW_FILE | Names the environment variable that can override the default storage file path. |
| `STORAGE_VERSION` | 1 | none | Version number stamped into stored task data and required when loading it. |
<!-- docnevis:end -->
