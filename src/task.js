import { ValidationError } from './errors.js';

export const PRIORITIES = Object.freeze(['low', 'medium', 'high']);
export const STATUSES = Object.freeze(['todo', 'done']);
export const MAX_TITLE_LENGTH = 200;

const TAG_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const RELATIVE_DAYS_PATTERN = /^\+(\d{1,3})d$/;

export function formatLocalDate(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function isValidCalendarDate(year, month, day) {
  const candidate = new Date(year, month - 1, day);
  return (
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day
  );
}

export function normalizeTitle(title) {
  if (typeof title !== 'string') {
    throw new ValidationError('title', 'must be a string');
  }
  const trimmed = title.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) {
    throw new ValidationError('title', 'must not be empty');
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new ValidationError('title', `must be at most ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

export function normalizePriority(priority = 'medium') {
  const value = String(priority).trim().toLowerCase();
  if (!PRIORITIES.includes(value)) {
    throw new ValidationError('priority', `must be one of ${PRIORITIES.join(', ')}`);
  }
  return value;
}

export function normalizeTags(tags = []) {
  const list = typeof tags === 'string' ? tags.split(',') : tags;
  if (!Array.isArray(list)) {
    throw new ValidationError('tags', 'must be an array or a comma separated string');
  }
  const normalized = new Set();
  for (const tag of list) {
    const value = String(tag).trim().toLowerCase().replace(/^#/, '');
    if (value === '') {
      continue;
    }
    if (!TAG_PATTERN.test(value)) {
      throw new ValidationError('tags', `invalid tag "${tag}"`);
    }
    normalized.add(value);
  }
  return [...normalized].sort();
}

export function parseDueDate(value, now = new Date()) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new ValidationError('due', 'invalid date');
    }
    return formatLocalDate(value);
  }

  const text = String(value).trim().toLowerCase();
  if (text === 'today') {
    return formatLocalDate(now);
  }
  if (text === 'tomorrow') {
    return formatLocalDate(addDays(now, 1));
  }

  const relative = RELATIVE_DAYS_PATTERN.exec(text);
  if (relative) {
    return formatLocalDate(addDays(now, Number(relative[1])));
  }

  const absolute = ISO_DATE_PATTERN.exec(text);
  if (absolute) {
    const [year, month, day] = absolute.slice(1).map(Number);
    if (isValidCalendarDate(year, month, day)) {
      return text;
    }
  }
  throw new ValidationError('due', `invalid date "${value}", expected YYYY-MM-DD, today, tomorrow or +Nd`);
}

function normalizeStatus(status = 'todo') {
  if (!STATUSES.includes(status)) {
    throw new ValidationError('status', `must be one of ${STATUSES.join(', ')}`);
  }
  return status;
}

function normalizeTimestamp(field, value) {
  if (value === null || value === undefined) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(field, 'invalid timestamp');
  }
  return date.toISOString();
}

export class Task {
  constructor({
    id,
    title,
    priority = 'medium',
    tags = [],
    due = null,
    status = 'todo',
    createdAt = new Date(),
    completedAt = null,
  }) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new ValidationError('id', 'must be a positive integer');
    }
    this.id = id;
    this.title = normalizeTitle(title);
    this.priority = normalizePriority(priority);
    this.tags = Object.freeze(normalizeTags(tags));
    this.due = parseDueDate(due);
    this.status = normalizeStatus(status);
    this.createdAt = normalizeTimestamp('createdAt', createdAt);
    this.completedAt = this.status === 'done' ? normalizeTimestamp('completedAt', completedAt ?? createdAt) : null;
    Object.freeze(this);
  }

  get isDone() {
    return this.status === 'done';
  }

  isOverdue(now = new Date()) {
    return !this.isDone && this.due !== null && this.due < formatLocalDate(now);
  }

  isDueToday(now = new Date()) {
    return !this.isDone && this.due === formatLocalDate(now);
  }

  isDueWithin(days, now = new Date()) {
    const last = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days - 1);
    return (
      !this.isDone &&
      this.due !== null &&
      this.due >= formatLocalDate(now) &&
      this.due <= formatLocalDate(last)
    );
  }

  hasTag(tag) {
    return this.tags.includes(String(tag).trim().toLowerCase().replace(/^#/, ''));
  }

  with(changes) {
    return new Task({ ...this.toJSON(), ...changes });
  }

  complete(now = new Date()) {
    return this.isDone ? this : this.with({ status: 'done', completedAt: now });
  }

  reopen() {
    return this.isDone ? this.with({ status: 'todo', completedAt: null }) : this;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      priority: this.priority,
      tags: [...this.tags],
      due: this.due,
      status: this.status,
      createdAt: this.createdAt,
      completedAt: this.completedAt,
    };
  }

  static fromJSON(data) {
    if (data === null || typeof data !== 'object') {
      throw new ValidationError('task', 'must be an object');
    }
    return new Task(data);
  }
}
