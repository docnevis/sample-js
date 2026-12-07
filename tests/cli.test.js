import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { EXIT_ERROR, EXIT_OK, EXIT_USAGE, run } from '../src/cli.js';
import { MemoryStorage } from '../src/storage.js';

class Capture {
  constructor() {
    this.text = '';
  }

  write(chunk) {
    this.text += chunk;
    return true;
  }
}

const clock = () => new Date(2026, 9, 28, 9, 30);

describe('cli', () => {
  let storage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  async function invoke(...argv) {
    const stdout = new Capture();
    const stderr = new Capture();
    const code = await run(argv, { stdout, stderr, storage, clock });
    return { code, stdout: stdout.text, stderr: stderr.text };
  }

  it('adds and lists tasks', async () => {
    const added = await invoke('add', 'Water', 'the', 'plants', '-p', 'high', '-t', 'home', '-d', 'yesterday');
    assert.equal(added.code, EXIT_ERROR);
    assert.match(added.stderr, /invalid date/);

    assert.equal((await invoke('add', 'Water the plants', '-p', 'high', '-t', 'home', '-d', '2026-10-01')).code, EXIT_OK);
    assert.equal((await invoke('add', 'Call mum', '--tag', 'family')).stdout, 'Added task #2 (medium): Call mum\n');

    const listed = await invoke('list');
    assert.equal(listed.code, EXIT_OK);
    const lines = listed.stdout.trimEnd().split('\n');
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^ID\s+PRI\s+DUE\s+TITLE\s+TAGS$/);
    assert.match(lines[1], /^ 1 {2}\[ \] {2}high {4}2026-10-01! {2}Water the plants {2}#home$/);
    assert.match(lines[2], /Call mum\s+#family$/);
  });

  it('completes, filters and clears tasks', async () => {
    await invoke('add', 'First');
    await invoke('add', 'Second');

    const done = await invoke('done', '1');
    assert.equal(done.stdout, 'Completed task 1: First\n');

    assert.match((await invoke('list', '--done')).stdout, /\[x\]\s+medium\s+First/);
    assert.doesNotMatch((await invoke('list')).stdout, /First/);

    assert.equal((await invoke('clear')).stdout, 'Removed 1 completed task(s)\n');
    assert.match((await invoke('list', '--all')).stdout, /Second/);
  });

  it('edits tasks', async () => {
    await invoke('add', 'Draft', '-t', 'old');
    const edited = await invoke('edit', '1', '--title', 'Final draft', '--clear-tags', '-d', 'tomorrow');
    assert.equal(edited.stdout, 'Updated task 1: Final draft\n');
    assert.match((await invoke('list')).stdout, /2026-10-29\s+Final draft$/m);

    const nothing = await invoke('edit', '1');
    assert.equal(nothing.code, EXIT_USAGE);
    assert.match(nothing.stderr, /nothing to change/);
  });

  it('searches and prints stats', async () => {
    await invoke('add', 'Book dentist', '-t', 'health');
    await invoke('add', 'Book flights', '-t', 'travel', '-p', 'high');
    await invoke('done', '2');

    assert.match((await invoke('search', 'book')).stdout, /Book dentist/);
    assert.doesNotMatch((await invoke('search', 'book')).stdout, /Book flights/);
    assert.match((await invoke('search', 'book', '-a')).stdout, /Book flights/);

    const stats = await invoke('stats');
    assert.match(stats.stdout, /Tasks: {6}2 total, 1 done, 1 open/);
    assert.match(stats.stdout, /Completion: 50%/);
    assert.match(stats.stdout, /Tags: {7}#health 1/);
  });

  it('shows the next task by priority', async () => {
    assert.match((await invoke('next')).stdout, /Nothing to do/);
    await invoke('add', 'Water plants', '-p', 'low');
    await invoke('add', 'File taxes', '-p', 'high');
    const next = await invoke('next');
    assert.match(next.stdout, /File taxes/);
    assert.doesNotMatch(next.stdout, /Water plants/);
  });

  it('lists the open tasks due today', async () => {
    assert.match((await invoke('today')).stdout, /Nothing due today/);
    await invoke('add', 'Pay rent', '-d', '2026-10-28');
    await invoke('add', 'Plan trip', '-d', '2026-11-02');
    const today = await invoke('today');
    assert.match(today.stdout, /Pay rent/);
    assert.doesNotMatch(today.stdout, /Plan trip/);
  });

  it('lists the open tasks due in the next 7 days', async () => {
    assert.match((await invoke('week')).stdout, /Nothing due in the next 7 days/);
    await invoke('add', 'Pay rent', '-d', '2026-10-28');
    await invoke('add', 'Plan trip', '-d', '2026-11-03');
    await invoke('add', 'Renew passport', '-d', '2026-11-04');
    await invoke('add', 'Old bill', '-d', '2026-10-27');
    const week = (await invoke('week')).stdout;
    assert.match(week, /Pay rent/);
    assert.match(week, /Plan trip/);
    assert.doesNotMatch(week, /Renew passport/);
    assert.doesNotMatch(week, /Old bill/);
  });

  it('lists the tags of open tasks', async () => {
    assert.match((await invoke('tags')).stdout, /No tags on open tasks/);
    await invoke('add', 'Book dentist', '-t', 'health');
    await invoke('add', 'Run', '-t', 'health', '-t', 'sport');
    await invoke('add', 'Pack', '-t', 'travel');
    await invoke('done', '3');
    assert.equal((await invoke('tags')).stdout.trim(), '#health 2\n#sport 1');
  });

  it('prints stats as JSON', async () => {
    await invoke('add', 'Water the plants', '-t', 'home');
    await invoke('add', 'Call mum', '-p', 'high');
    await invoke('done', '2');

    const stats = JSON.parse((await invoke('stats', '--json')).stdout);
    assert.equal(stats.total, 2);
    assert.equal(stats.done, 1);
  });

    it('reports missing tasks without changing anything', async () => {
    await invoke('add', 'Only task');
    const result = await invoke('remove', '1', '9');
    assert.equal(result.code, EXIT_ERROR);
    assert.match(result.stderr, /no task with id 9/);
    assert.match((await invoke('list')).stdout, /Only task/);
  });

  it('handles usage errors', async () => {
    assert.equal((await invoke()).code, EXIT_USAGE);
    assert.equal((await invoke('help')).code, EXIT_OK);

    const unknown = await invoke('fly');
    assert.equal(unknown.code, EXIT_USAGE);
    assert.match(unknown.stderr, /unknown command "fly"/);

    const badOption = await invoke('list', '--colour', 'red');
    assert.equal(badOption.code, EXIT_USAGE);

    const missing = await invoke('done');
    assert.equal(missing.code, EXIT_USAGE);
    assert.match(missing.stderr, /missing task id/);
  });
});
