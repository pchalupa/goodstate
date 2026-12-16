import { BackupError } from "./backup-error";

/** Raised when a text isn't a goodstate backup this version can read. */
export class BackupMalformedError extends BackupError {
	public override readonly name = "BackupMalformedError";

	constructor(options?: ErrorOptions) {
		super("The text isn't a goodstate backup this version can read.", options);
	}
}
