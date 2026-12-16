import { BackupError } from "./backup-error";

/** Raised when a backup was written with a schema the store's schema can't hold. */
export class BackupSchemaMismatchError extends BackupError {
	public override readonly name = "BackupSchemaMismatchError";

	constructor(options?: ErrorOptions) {
		super("The backup was written with a schema the store can't hold.", options);
	}
}
