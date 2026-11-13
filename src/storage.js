import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import { StorageError } from './errors.js';

export const STORAGE_VERSION = 1;
export const DEFAULT_FILENAME = '.taskflow.json';
export const PATH_ENVIRONMENT_VARIABLE = 'TASKFLOW_FILE';

export function emptyState() {
  return { version: STORAGE_VERSION, nextId: 1, tasks: [] };
}

export function defaultStoragePath(environment = process.env) {
  return environment[PATH_ENVIRONMENT_VARIABLE] || path.join(homedir(), DEFAULT_FILENAME);
}

export function validateState(state) {
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    throw new StorageError('stored data must be an object');
  }
  if (state.version !== STORAGE_VERSION) {
    throw new StorageError(`unsupported storage version ${JSON.stringify(state.version)}`);
  }
  if (!Number.isInteger(state.nextId) || state.nextId < 1) {
    throw new StorageError('stored nextId must be a positive integer');
  }
  if (!Array.isArray(state.tasks)) {
    throw new StorageError('stored tasks must be an array');
  }
  return state;
}

export class MemoryStorage {
  #state;

  constructor(initialState = emptyState()) {
    this.#state = structuredClone(validateState(initialState));
  }

  async load() {
    return structuredClone(this.#state);
  }

  async save(state) {
    this.#state = structuredClone(validateState(state));
  }

  snapshot() {
    return structuredClone(this.#state);
  }
}

export class JsonFileStorage {
  constructor(filePath = defaultStoragePath()) {
    this.filePath = path.resolve(filePath);
  }

  async load() {
    let text;
    try {
      text = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') {
        return emptyState();
      }
      throw new StorageError(`cannot read ${this.filePath}: ${error.message}`, { cause: error });
    }

    let state;
    try {
      state = JSON.parse(text);
    } catch (error) {
      throw new StorageError(`${this.filePath} is not valid JSON`, { cause: error });
    }
    return validateState(state);
  }

  async save(state) {
    validateState(state);
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    try {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw new StorageError(`cannot write ${this.filePath}: ${error.message}`, { cause: error });
    }
  }
}
