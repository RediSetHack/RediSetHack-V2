export class DraftNotFoundError extends Error {
  constructor(id: number) {
    super(`Draft ${id} does not exist`);
    this.name = "DraftNotFoundError";
  }
}

export class DraftNotOwnedError extends Error {
  constructor() {
    super("This draft belongs to another contributor");
    this.name = "DraftNotOwnedError";
  }
}

export class DraftSubmittedError extends Error {
  constructor() {
    super("This draft is submitted or has a final decision and can no longer be changed");
    this.name = "DraftSubmittedError";
  }
}

export class DraftRevisionConflictError extends Error {
  constructor() {
    super("The draft changed since you loaded it; reload the latest revision and try again");
    this.name = "DraftRevisionConflictError";
  }
}

export class ParentZoneNotFoundError extends Error {
  constructor(zoneId: number) {
    super(`Zone ${zoneId} does not exist or is archived`);
    this.name = "ParentZoneNotFoundError";
  }
}

export class ActivityNotFoundError extends Error {
  constructor(readonly activityIds: number[]) {
    super(`Exercise activity ${activityIds.join(", ")} does not exist`);
    this.name = "ActivityNotFoundError";
  }
}

export class DraftReviewConflictError extends Error {
  constructor() { super("This review action is no longer available"); this.name = "DraftReviewConflictError"; }
}

export class ApplicationNotFoundError extends Error {
  constructor() {
    super("Contributor application not found");
    this.name = "ApplicationNotFoundError";
  }
}

/** Applying while already a contributor/admin or with one pending, or deciding an already-decided application. */
export class ApplicationConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApplicationConflictError";
  }
}
