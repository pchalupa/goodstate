import { BackupError } from "./backup-error";

/** Raised when a backup was written with a different schema than the store's. */
export class BackupSchemaMismatchError extends BackupError {
	public override readonly name = "BackupSchemaMismatchError";

	constructor(options?: ErrorOptions) {
		super("The backup was written with a different schema.", options);
	}
}
