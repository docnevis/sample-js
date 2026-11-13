import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';

import { NotFoundError, StorageError, ValidationError } from '../src/errors.js';
import { JsonFileStorage, MemoryStorage } from '../src/storage.js';
import { TaskManager } from '../src/taskManager.js';

const clock = () => new Date(2026, 9, 28, 9, 30);

async function seededManager() {
  const storage = new MemoryStorage();
  const manager = await TaskManager.open(storage, { clock });
  await manager.add({ title: 'Write report', priority: 'high', tags: ['work'], due: '2026-10-30' });
  await manager.add({ title: 'Buy milk', priority: 'low', tags: ['home', 'errand'], due: 'today' });
  await manager.add({ title: 'Renew passport', tags: ['errand'], due: '2026-10-20' });
  await manager.add({ title: 'Plan holiday', priority: 'low' });
  return { storage, manager };
}

describe('TaskManager', () => {
  let storage;
  let manager;

  beforeEach(async () => {
    ({ storage, manager } = await seededManager());
  });

  it('assigns sequential ids and persists every change', () => {
    assert.deepEqual(
      manager.list({ sortBy: 'created' }).map((task) => task.id),
      [1, 2, 3, 4],
    );
    const snapshot = storage.snapshot();
    assert.equal(snapshot.nextId, 5);
    assert.equal(snapshot.tasks.length, 4);
  });

  it('resolves relative due dates with the injected clock', () => {
    assert.equal(manager.get(2).due, '2026-10-28');
  });

  it('sorts by priority, then due date', () => {
    assert.deepEqual(
      manager.list().map((task) => task.title),
      ['Write report', 'Renew passport', 'Buy milk', 'Plan holiday'],
    );
  });

  it('sorts by due date with undated tasks last', () => {
    assert.deepEqual(
      manager.list({ sortBy: 'due' }).map((task) => task.id),
      [3, 2, 1, 4],
    );
  });

  it('filters by tag, priority and overdue', () => {
    assert.deepEqual(manager.list({ tag: 'errand' }).map((task) => task.id), [3, 2]);
    assert.deepEqual(manager.list({ tag: ['errand', 'home'] }).map((task) => task.id), [2]);
    assert.deepEqual(manager.list({ priority: 'LOW' }).map((task) => task.id), [2, 4]);
    assert.deepEqual(manager.list({ overdue: true }).map((task) => task.id), [3]);
  });

  it('rejects unknown sort keys', () => {
    assert.throws(() => manager.list({ sortBy: 'colour' }), ValidationError);
  });

  it('completes and reopens tasks', async () => {
    await manager.complete(1);
    assert.deepEqual(manager.list({ status: 'done' }).map((task) => task.id), [1]);
    assert.equal(manager.list().length, 3);

    await manager.reopen('1');
    assert.equal(manager.get(1).isDone, false);
  });

  it('updates editable fields only', async () => {
    const updated = await manager.update(4, { title: 'Plan summer holiday', due: '+10d', tags: 'travel' });
    assert.equal(updated.title, 'Plan summer holiday');
    assert.equal(updated.due, '2026-11-07');
    assert.deepEqual(updated.tags, ['travel']);

    await assert.rejects(manager.update(4, { status: 'done' }), ValidationError);
  });

  it('removes tasks and reports missing ids', async () => {
    const removed = await manager.remove(2);
    assert.equal(removed.title, 'Buy milk');
    assert.throws(() => manager.get(2), NotFoundError);
    await assert.rejects(manager.remove(2), NotFoundError);
    assert.throws(() => manager.get('abc'), ValidationError);
  });

  it('searches titles and tags', () => {
    assert.deepEqual(manager.search('REPORT').map((task) => task.id), [1]);
    assert.deepEqual(manager.search('#errand').map((task) => task.id), [3, 2]);
    assert.throws(() => manager.search('   '), ValidationError);
  });

  it('computes statistics', async () => {
    await manager.complete(4);
    const stats = manager.stats();
    assert.equal(stats.total, 4);
    assert.equal(stats.done, 1);
    assert.equal(stats.open, 3);
    assert.equal(stats.overdue, 1);
    assert.equal(stats.dueToday, 1);
    assert.equal(stats.completionRate, 0.25);
    assert.deepEqual(stats.byPriority, { low: 1, medium: 1, high: 1 });
    assert.deepEqual(stats.byTag, { work: 1, home: 1, errand: 2 });
  });

  it('clears completed tasks', async () => {
    await manager.complete(1);
    await manager.complete(3);
    const removed = await manager.clearCompleted();
    assert.deepEqual(removed.map((task) => task.id), [1, 3]);
    assert.equal(manager.size, 2);
  });

  it('never reuses ids after a reload', async () => {
    await manager.remove(4);
    const reloaded = await TaskManager.open(storage, { clock });
    const task = await reloaded.add({ title: 'New task' });
    assert.equal(task.id, 5);
  });

  it('rolls back in-memory state when saving fails', async () => {
    const failing = {
      load: async () => storage.snapshot(),
      save: async () => {
        throw new StorageError('disk full');
      },
    };
    const fragile = await TaskManager.open(failing, { clock });
    await assert.rejects(fragile.complete(1), StorageError);
    assert.equal(fragile.get(1).isDone, false);
    await assert.rejects(fragile.remove(1), StorageError);
    assert.equal(fragile.size, 4);
  });

  it('requires load before use', () => {
    const unloaded = new TaskManager(new MemoryStorage());
    assert.throws(() => unloaded.list(), /load\(\)/);
  });
});

describe('JsonFileStorage', () => {
  let directory;

  before(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'taskflow-'));
  });

  after(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('returns an empty state for a missing file', async () => {
    const storage = new JsonFileStorage(path.join(directory, 'missing.json'));
    assert.deepEqual(await storage.load(), { version: 1, nextId: 1, tasks: [] });
  });

  it('persists tasks across managers', async () => {
    const storage = new JsonFileStorage(path.join(directory, 'nested', 'tasks.json'));
    const first = await TaskManager.open(storage, { clock });
    await first.add({ title: 'Persist me', tags: ['io'] });

    const second = await TaskManager.open(storage, { clock });
    assert.equal(second.get(1).title, 'Persist me');
    assert.deepEqual(second.get(1).tags, ['io']);
  });

  it('reports corrupt files', async () => {
    const filePath = path.join(directory, 'corrupt.json');
    await writeFile(filePath, '{ not json', 'utf8');
    await assert.rejects(new JsonFileStorage(filePath).load(), StorageError);

    await writeFile(filePath, JSON.stringify({ version: 7, nextId: 1, tasks: [] }), 'utf8');
    await assert.rejects(new JsonFileStorage(filePath).load(), /unsupported storage version/);
  });
});
