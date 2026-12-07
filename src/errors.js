export class TaskflowError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends TaskflowError {
  constructor(field, message) {
    super(`${field}: ${message}`);
    this.field = field;
  }
}

export class NotFoundError extends TaskflowError {
  constructor(id) {
    super(`no task with id ${id}`);
    this.id = id;
  }
}

export class StorageError extends TaskflowError {}
