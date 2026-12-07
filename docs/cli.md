# Command-line reference

Every taskflow subcommand and option, with its arguments and defaults.

## Commands

<!-- docnevis:begin id=cli-cli-command -->
| Command | Arguments | Description | Handler |
| --- | --- | --- | --- |
| `add` | <title...> | Creates a task and prints its id and priority. | run |
| `clear` | none | Removes all completed tasks and reports how many were removed. | run |
| `done` | <id...> | Marks one or more tasks as completed. | run |
| `edit` | <id> | Changes the title, priority, tags, or due date of an existing task. | run |
| `help` | none | Prints the usage summary listing commands and global options. | run |
| `list` | none | Lists tasks, filtered by status, tag, priority, or overdue state and sorted by a chosen field. | run |
| `next` | none | Shows the first open task in the default ordering. | run |
| `remove` | <id...> | Removes one or more tasks. | run |
| `search` | <query> | Lists tasks whose content matches the given query, optionally including completed tasks. | run |
| `stats` | none | Shows summary statistics about tasks, optionally as JSON. | run |
| `tags` | none | Lists tags on open tasks with their counts, sorted by count. | run |
| `today` | none | Shows open tasks that are due today. | run |
| `undo` | <id...> | Reopens one or more completed tasks. | run |
| `week` | none | Lists open tasks due within the next 7 days. | run |
<!-- docnevis:end -->

## Options

<!-- docnevis:begin id=cli-cli-option -->
| Option | Alias | Type | Default | Applies to | Description |
| --- | --- | --- | --- | --- | --- |
| `all` | a | boolean | none | list, search | Includes both open and completed tasks in the results. |
| `clear-due` | none | boolean | none | edit | Removes the due date from the task. |
| `clear-tags` | none | boolean | none | edit | Removes all tags from the task. |
| `done` | none | boolean | none | list | Shows only completed tasks. |
| `due` | d | string | none | add, edit | Sets the due date of a task. |
| `file` | f | string | $TASKFLOW_FILE or ~/.taskflow.json | add, list, done, undo, edit, remove, search, stats, clear | Sets the path of the task file to use. |
| `json` | none | boolean | none | stats | Prints the statistics as JSON instead of formatted text. |
| `overdue` | none | boolean | none | list | Shows only tasks that are past their due date. |
| `priority` | p | string | none | add, list, edit | Sets or filters the task priority. |
| `sort` | s | string | priority | list | Sets the field used to order the listed tasks: priority, due, created, or title. |
| `tag` | t | string | none | add, list, edit | Adds a tag to a task or filters by tag; may be repeated. |
| `title` | none | string | none | edit | Replaces the title of the task. |
<!-- docnevis:end -->

## Examples

In these examples, `<priority>` and `<due>` stand for values accepted by the task manager. Their format is not defined in the CLI code.

Add a task with a priority, two tags and a due date:

```
taskflow add Write quarterly report -p <priority> -t work -t writing -d <due>
```

List open tasks with a given tag, list only overdue tasks, or list everything sorted by due date:

```
taskflow list -t work
taskflow list --overdue
taskflow list -a -s due
```

The sort key can be `priority`, `due`, `created` or `title`.

Change a task's due date, replace its tags, or remove both:

```
taskflow edit 3 -d <due>
taskflow edit 3 -t home -t errands
taskflow edit 3 --clear-tags --clear-due
```

Rename a task:

```
taskflow edit 3 --title "Write Q3 report"
```

Complete, reopen or remove several tasks at once:

```
taskflow done 1 2 5
taskflow undo 2
taskflow remove 4 6
```

Search open tasks, or include completed ones with `-a`:

```
taskflow search report
taskflow search quarterly report -a
```

Show statistics. The output includes totals, overdue tasks, tasks due today, the completion percentage, and counts by priority and by tag:

```
taskflow stats
```

Delete all completed tasks:

```
taskflow clear
```

Use a different task file for a project:

```
taskflow list -f ./project-tasks.json
```
