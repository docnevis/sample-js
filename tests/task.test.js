import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ValidationError } from '../src/errors.js';
import { Task, normalizeTags, normalizeTitle, parseDueDate } from '../src/task.js';

const NOW = new Date(2026, 9, 28, 9, 30);

describe('normalizeTitle', () => {
  it('trims and collapses whitespace', () => {
    assert.equal(normalizeTitle('  Write    the   report '), 'Write the report');
  });

  it('rejects empty and overly long titles', () => {
    assert.throws(() => normalizeTitle('   '), ValidationError);
    assert.throws(() => normalizeTitle('x'.repeat(201)), ValidationError);
  });
});

describe('normalizeTags', () => {
  it('lowercases, deduplicates, strips hashes and sorts', () => {
    assert.deepEqual(normalizeTags(['Work', '#home', 'work', ' ']), ['home', 'work']);
  });

  it('accepts comma separated strings', () => {
    assert.deepEqual(normalizeTags('b,a'), ['a', 'b']);
  });

  it('rejects invalid tags', () => {
    assert.throws(() => normalizeTags(['two words']), ValidationError);
  });
});

describe('parseDueDate', () => {
  it('resolves keywords relative to now', () => {
    assert.equal(parseDueDate('today', NOW), '2026-10-28');
    assert.equal(parseDueDate('tomorrow', NOW), '2026-10-29');
    assert.equal(parseDueDate('+5d', NOW), '2026-11-02');
  });

  it('accepts ISO dates and empty values', () => {
    assert.equal(parseDueDate('2027-01-15', NOW), '2027-01-15');
    assert.equal(parseDueDate(null), null);
    assert.equal(parseDueDate(''), null);
  });

  it('rejects impossible dates and unknown formats', () => {
    assert.throws(() => parseDueDate('2026-02-30', NOW), ValidationError);
    assert.throws(() => parseDueDate('next week', NOW), ValidationError);
  });
});

describe('Task', () => {
  const base = { id: 1, title: 'Pay rent', createdAt: NOW };

  it('applies defaults', () => {
    const task = new Task(base);
    assert.equal(task.priority, 'medium');
    assert.equal(task.status, 'todo');
    assert.deepEqual(task.tags, []);
    assert.equal(task.due, null);
    assert.equal(task.completedAt, null);
  });

  it('is immutable', () => {
    const task = new Task(base);
    assert.throws(() => {
      task.title = 'changed';
    }, TypeError);
  });

  it('rejects invalid ids and priorities', () => {
    assert.throws(() => new Task({ ...base, id: 0 }), ValidationError);
    assert.throws(() => new Task({ ...base, priority: 'urgent' }), ValidationError);
  });

  it('detects overdue and due today', () => {
    assert.equal(new Task({ ...base, due: '2026-10-27' }).isOverdue(NOW), true);
    assert.equal(new Task({ ...base, due: '2026-10-28' }).isOverdue(NOW), false);
    assert.equal(new Task({ ...base, due: '2026-10-28' }).isDueToday(NOW), true);
  });

  it('completes and reopens without mutating the original', () => {
    const task = new Task({ ...base, due: '2026-10-01' });
    const done = task.complete(NOW);

    assert.equal(task.isDone, false);
    assert.equal(done.isDone, true);
    assert.equal(done.completedAt, NOW.toISOString());
    assert.equal(done.isOverdue(NOW), false);

    const reopened = done.reopen();
    assert.equal(reopened.isDone, false);
    assert.equal(reopened.completedAt, null);
  });

  it('round trips through JSON', () => {
    const task = new Task({ ...base, tags: ['home'], due: '2026-11-01', priority: 'high' });
    const copy = Task.fromJSON(JSON.parse(JSON.stringify(task)));
    assert.deepEqual(copy.toJSON(), task.toJSON());
  });
});
