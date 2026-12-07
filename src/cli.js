import { parseArgs } from 'node:util';

import { TaskflowError } from './errors.js';
import { JsonFileStorage, defaultStoragePath } from './storage.js';
import { TaskManager } from './taskManager.js';

export const EXIT_OK = 0;
export const EXIT_ERROR = 1;
export const EXIT_USAGE = 2;

const COMMON_OPTIONS = {
  file: { type: 'string', short: 'f' },
};

const USAGE = `usage: taskflow <command> [options]

commands:
  add <title...>   [-p priority] [-t tag]... [-d due]
  list             [-a | --done] [-t tag]... [-p priority] [--overdue] [-s priority|due|created|title]
  done <id...>
  undo <id...>
  edit <id>        [--title text] [-p priority] [-t tag]... [--clear-tags] [-d due] [--clear-due]
  remove <id...>
  search <query>   [-a]
  stats            [--json]
  tags
  today
  week
  next
  clear
  help

global options:
  -f, --file <path>   task file (default: $TASKFLOW_FILE or ~/.taskflow.json)`;

class UsageError extends Error {}

function requirePositionals(positionals, minimum, label) {
  if (positionals.length < minimum) {
    throw new UsageError(`missing ${label}`);
  }
  return positionals;
}

function formatTable(headers, rows, rightAligned = new Set()) {
  const widths = headers.map((header, column) =>
    Math.max(header.length, ...rows.map((row) => row[column].length)),
  );
  const render = (cells) =>
    cells
      .map((cell, column) => (rightAligned.has(column) ? cell.padStart(widths[column]) : cell.padEnd(widths[column])))
      .join('  ')
      .trimEnd();
  return [render(headers), ...rows.map(render)].join('\n');
}

function formatTasks(tasks, now) {
  if (tasks.length === 0) {
    return 'No tasks.';
  }
  const rows = tasks.map((task) => [
    String(task.id),
    task.isDone ? '[x]' : '[ ]',
    task.priority,
    task.due === null ? '' : `${task.due}${task.isOverdue(now) ? '!' : ''}`,
    task.title,
    task.tags.map((tag) => `#${tag}`).join(' '),
  ]);
  return formatTable(['ID', '', 'PRI', 'DUE', 'TITLE', 'TAGS'], rows, new Set([0]));
}

function formatCounts(counts, prefix = '') {
  const entries = Object.entries(counts).filter(([, count]) => count > 0);
  return entries.length === 0 ? '-' : entries.map(([name, count]) => `${prefix}${name} ${count}`).join(', ');
}

function formatStats(stats) {
  return [
    `Tasks:      ${stats.total} total, ${stats.done} done, ${stats.open} open`,
    `Overdue:    ${stats.overdue}`,
    `Due today:  ${stats.dueToday}`,
    `Completion: ${Math.round(stats.completionRate * 100)}%`,
    `Priority:   ${formatCounts(stats.byPriority)}`,
    `Tags:       ${formatCounts(stats.byTag, '#')}`,
  ].join('\n');
}

const COMMANDS = {
  // Creates a task; prints its id and priority.
  add: {
    options: {
      priority: { type: 'string', short: 'p' },
      tag: { type: 'string', short: 't', multiple: true },
      due: { type: 'string', short: 'd' },
    },
    async run(manager, { values, positionals }, output) {
      const title = requirePositionals(positionals, 1, 'task title').join(' ');
      const task = await manager.add({
        title,
        priority: values.priority,
        tags: values.tag ?? [],
        due: values.due ?? null,
      });
      output(`Added task #${task.id} (${task.priority}): ${task.title}`);
    },
  },

  list: {
    options: {
      all: { type: 'boolean', short: 'a' },
      done: { type: 'boolean' },
      tag: { type: 'string', short: 't', multiple: true },
      priority: { type: 'string', short: 'p' },
      overdue: { type: 'boolean' },
      sort: { type: 'string', short: 's' },
    },
    async run(manager, { values }, output, now) {
      const tasks = manager.list({
        status: values.all ? 'all' : values.done ? 'done' : 'todo',
        tag: values.tag,
        priority: values.priority,
        overdue: values.overdue ?? false,
        sortBy: values.sort ?? 'priority',
      });
      output(formatTasks(tasks, now));
    },
  },

  done: {
    async run(manager, { positionals }, output) {
      const tasks = requirePositionals(positionals, 1, 'task id').map((id) => manager.get(id));
      for (const task of tasks) {
        const completed = await manager.complete(task.id);
        output(`Completed task ${completed.id}: ${completed.title}`);
      }
    },
  },

  undo: {
    async run(manager, { positionals }, output) {
      const tasks = requirePositionals(positionals, 1, 'task id').map((id) => manager.get(id));
      for (const task of tasks) {
        const reopened = await manager.reopen(task.id);
        output(`Reopened task ${reopened.id}: ${reopened.title}`);
      }
    },
  },

  edit: {
    options: {
      title: { type: 'string' },
      priority: { type: 'string', short: 'p' },
      tag: { type: 'string', short: 't', multiple: true },
      'clear-tags': { type: 'boolean' },
      due: { type: 'string', short: 'd' },
      'clear-due': { type: 'boolean' },
    },
    async run(manager, { values, positionals }, output) {
      const [id] = requirePositionals(positionals, 1, 'task id');
      const changes = {};
      if (values.title !== undefined) changes.title = values.title;
      if (values.priority !== undefined) changes.priority = values.priority;
      if (values.tag !== undefined) changes.tags = values.tag;
      if (values['clear-tags']) changes.tags = [];
      if (values.due !== undefined) changes.due = values.due;
      if (values['clear-due']) changes.due = null;
      if (Object.keys(changes).length === 0) {
        throw new UsageError('nothing to change');
      }
      const task = await manager.update(id, changes);
      output(`Updated task ${task.id}: ${task.title}`);
    },
  },

  remove: {
    async run(manager, { positionals }, output) {
      const tasks = requirePositionals(positionals, 1, 'task id').map((id) => manager.get(id));
      for (const task of tasks) {
        await manager.remove(task.id);
        output(`Removed task ${task.id}: ${task.title}`);
      }
    },
  },

  search: {
    options: {
      all: { type: 'boolean', short: 'a' },
    },
    async run(manager, { values, positionals }, output, now) {
      const query = requirePositionals(positionals, 1, 'search query').join(' ');
      output(formatTasks(manager.search(query, { includeDone: values.all ?? false }), now));
    },
  },

  stats: {
    options: {
      json: { type: 'boolean' },
    },
    async run(manager, { values }, output) {
      const stats = manager.stats();
      output(values.json ? JSON.stringify(stats, null, 2) : formatStats(stats));
    },
  },

  tags: {
    async run(manager, _parsed, output) {
      const byTag = Object.entries(manager.stats().byTag);
      if (byTag.length === 0) {
        output('No tags on open tasks');
        return;
      }
      byTag.sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b));
      output(byTag.map(([tag, count]) => `#${tag} ${count}`).join('\n'));
    },
  },

  today: {
    async run(manager, _parsed, output, now) {
      const due = manager.list({ status: 'todo' }).filter((task) => task.isDueToday(now));
      output(due.length === 0 ? 'Nothing due today' : formatTasks(due, now));
    },
  },

  week: {
    async run(manager, _parsed, output, now) {
      const due = manager.list({ status: 'todo' }).filter((task) => task.isDueWithin(7, now));
      output(due.length === 0 ? 'Nothing due in the next 7 days' : formatTasks(due, now));
    },
  },

  next: {
    async run(manager, _parsed, output, now) {
      const [first] = manager.list({ status: 'todo' });
      output(first === undefined ? 'Nothing to do' : formatTasks([first], now));
    },
  },

  clear: {
    async run(manager, _parsed, output) {
      const removed = await manager.clearCompleted();
      output(`Removed ${removed.length} completed task(s)`);
    },
  },
};

function parseCommandArguments(command, args) {
  try {
    return parseArgs({
      args,
      options: { ...COMMON_OPTIONS, ...(command.options ?? {}) },
      allowPositionals: true,
      strict: true,
    });
  } catch (error) {
    if (typeof error.code === 'string' && error.code.startsWith('ERR_PARSE_ARGS')) {
      throw new UsageError(error.message);
    }
    throw error;
  }
}

export async function run(
  argv,
  { stdout = process.stdout, stderr = process.stderr, env = process.env, storage, clock = () => new Date() } = {},
) {
  const output = (text) => stdout.write(`${text}\n`);
  const fail = (text) => stderr.write(`taskflow: ${text}\n`);
  const [commandName, ...rest] = argv;

  if (commandName === undefined || ['help', '-h', '--help'].includes(commandName)) {
    output(USAGE);
    return commandName === undefined ? EXIT_USAGE : EXIT_OK;
  }

  const command = Object.hasOwn(COMMANDS, commandName) ? COMMANDS[commandName] : undefined;
  if (!command) {
    fail(`unknown command "${commandName}"`);
    stderr.write(`${USAGE}\n`);
    return EXIT_USAGE;
  }

  try {
    const parsed = parseCommandArguments(command, rest);
    const backend = storage ?? new JsonFileStorage(parsed.values.file ?? defaultStoragePath(env));
    const manager = await TaskManager.open(backend, { clock });
    await command.run(manager, parsed, output, clock());
    return EXIT_OK;
  } catch (error) {
    if (error instanceof UsageError) {
      fail(`${commandName}: ${error.message}`);
      return EXIT_USAGE;
    }
    if (error instanceof TaskflowError) {
      fail(error.message);
      return EXIT_ERROR;
    }
    throw error;
  }
}
