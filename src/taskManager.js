import { NotFoundError, ValidationError } from './errors.js';
import { STORAGE_VERSION } from './storage.js';
import { PRIORITIES, Task, normalizePriority, normalizeTags, parseDueDate } from './task.js';

const PRIORITY_RANK = Object.freeze({ high: 0, medium: 1, low: 2 });
const EDITABLE_FIELDS = Object.freeze(['title', 'priority', 'tags', 'due']);

function compareDue(left, right) {
  if (left.due === right.due) {
    return 0;
  }
  if (left.due === null) {
    return 1;
  }
  if (right.due === null) {
    return -1;
  }
  return left.due < right.due ? -1 : 1;
}

export const SORTERS = Object.freeze({
  priority: (left, right) =>
    PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] || compareDue(left, right) || left.id - right.id,
  due: (left, right) => compareDue(left, right) || PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] || left.id - right.id,
  created: (left, right) => left.id - right.id,
  title: (left, right) => left.title.localeCompare(right.title) || left.id - right.id,
});

export function parseTaskId(value) {
  const id = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError('id', `invalid task id "${value}"`);
  }
  return id;
}

export class TaskManager {
  #storage;
  #clock;
  #tasks = new Map();
  #nextId = 1;
  #loaded = false;

  constructor(storage, { clock = () => new Date() } = {}) {
    if (!storage || typeof storage.load !== 'function' || typeof storage.save !== 'function') {
      throw new TypeError('storage must implement load() and save()');
    }
    this.#storage = storage;
    this.#clock = clock;
  }

  static async open(storage, options) {
    const manager = new TaskManager(storage, options);
    await manager.load();
    return manager;
  }

  get size() {
    return this.#tasks.size;
  }

  async load() {
    const state = await this.#storage.load();
    const tasks = new Map();
    for (const data of state.tasks) {
      const task = Task.fromJSON(data);
      tasks.set(task.id, task);
    }
    this.#tasks = tasks;
    this.#nextId = Math.max(state.nextId, ...[...tasks.keys()].map((id) => id + 1));
    this.#loaded = true;
  }

  #assertLoaded() {
    if (!this.#loaded) {
      throw new Error('TaskManager.load() must be called before use');
    }
  }

  async #persist() {
    await this.#storage.save({
      version: STORAGE_VERSION,
      nextId: this.#nextId,
      tasks: [...this.#tasks.values()].map((task) => task.toJSON()),
    });
  }

  async #commit(task) {
    const previous = this.#tasks.get(task.id);
    this.#tasks.set(task.id, task);
    try {
      await this.#persist();
    } catch (error) {
      if (previous) {
        this.#tasks.set(task.id, previous);
      } else {
        this.#tasks.delete(task.id);
      }
      throw error;
    }
    return task;
  }

  async add({ title, priority = 'medium', tags = [], due = null }) {
    this.#assertLoaded();
    const now = this.#clock();
    const task = new Task({
      id: this.#nextId,
      title,
      priority,
      tags,
      due: parseDueDate(due, now),
      createdAt: now,
    });
    this.#nextId += 1;
    return this.#commit(task);
  }

  get(id) {
    this.#assertLoaded();
    const taskId = parseTaskId(id);
    const task = this.#tasks.get(taskId);
    if (!task) {
      throw new NotFoundError(taskId);
    }
    return task;
  }

  async update(id, changes = {}) {
    const task = this.get(id);
    const unknown = Object.keys(changes).filter((field) => !EDITABLE_FIELDS.includes(field));
    if (unknown.length > 0) {
      throw new ValidationError(unknown[0], 'field cannot be edited');
    }
    const resolved = { ...changes };
    if ('due' in resolved) {
      resolved.due = parseDueDate(resolved.due, this.#clock());
    }
    return this.#commit(task.with(resolved));
  }

  async complete(id) {
    const task = this.get(id);
    return task.isDone ? task : this.#commit(task.complete(this.#clock()));
  }

  async reopen(id) {
    const task = this.get(id);
    return task.isDone ? this.#commit(task.reopen()) : task;
  }

  async remove(id) {
    const task = this.get(id);
    this.#tasks.delete(task.id);
    try {
      await this.#persist();
    } catch (error) {
      this.#tasks.set(task.id, task);
      throw error;
    }
    return task;
  }

  async clearCompleted() {
    this.#assertLoaded();
    const completed = [...this.#tasks.values()].filter((task) => task.isDone);
    if (completed.length === 0) {
      return [];
    }
    for (const task of completed) {
      this.#tasks.delete(task.id);
    }
    try {
      await this.#persist();
    } catch (error) {
      for (const task of completed) {
        this.#tasks.set(task.id, task);
      }
      throw error;
    }
    return completed;
  }

  list({ status = 'todo', tag, priority, overdue = false, sortBy = 'priority' } = {}) {
    this.#assertLoaded();
    const sorter = SORTERS[sortBy];
    if (!sorter) {
      throw new ValidationError('sortBy', `must be one of ${Object.keys(SORTERS).join(', ')}`);
    }
    const wantedPriority = priority === undefined ? undefined : normalizePriority(priority);
    const wantedTags = tag === undefined ? [] : normalizeTags(tag);
    const now = this.#clock();

    return [...this.#tasks.values()]
      .filter((task) => status === 'all' || task.status === status)
      .filter((task) => wantedPriority === undefined || task.priority === wantedPriority)
      .filter((task) => wantedTags.every((wanted) => task.hasTag(wanted)))
      .filter((task) => !overdue || task.isOverdue(now))
      .sort(sorter);
  }

  search(query, { includeDone = false } = {}) {
    this.#assertLoaded();
    const terms = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) {
      throw new ValidationError('query', 'must not be empty');
    }
    return [...this.#tasks.values()]
      .filter((task) => includeDone || !task.isDone)
      .filter((task) => {
        const haystack = `${task.title.toLowerCase()} ${task.tags.map((tag) => `#${tag}`).join(' ')}`;
        return terms.every((term) => haystack.includes(term));
      })
      .sort(SORTERS.priority);
  }

  stats() {
    this.#assertLoaded();
    const now = this.#clock();
    const tasks = [...this.#tasks.values()];
    const done = tasks.filter((task) => task.isDone).length;
    const byPriority = Object.fromEntries(PRIORITIES.map((priority) => [priority, 0]));
    const byTag = {};

    for (const task of tasks) {
      if (task.isDone) {
        continue;
      }
      byPriority[task.priority] += 1;
      for (const tag of task.tags) {
        byTag[tag] = (byTag[tag] ?? 0) + 1;
      }
    }

    return {
      total: tasks.length,
      done,
      open: tasks.length - done,
      overdue: tasks.filter((task) => task.isOverdue(now)).length,
      dueToday: tasks.filter((task) => task.isDueToday(now)).length,
      completionRate: tasks.length === 0 ? 0 : done / tasks.length,
      byPriority,
      byTag,
    };
  }
}
