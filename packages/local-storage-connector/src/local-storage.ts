import type { Delegatable } from "@goodstate/observable";

/** Receiver of what other tabs write under a {@link LocalStorage}'s name. */
export interface LocalStorageDelegate {
	/** Reports an entry another tab wrote, with `name` stripped of the prefix. */
	localStorageDidChange(name: string, entry: unknown): void;
	/** Reports a value another tab wrote that isn't JSON. */
	localStorageDidFail(error: unknown): void;
}

/** JSON entries stored under one name in `localStorage`. */
export class LocalStorage implements Delegatable<LocalStorageDelegate> {
	public delegate?: LocalStorageDelegate;

	readonly #prefix: string;

	constructor(name = "goodstate-default") {
		this.#prefix = `${name}:`;
	}

	/** Reads the entry saved under `name`, or `undefined` when there is none, and throws when it isn't JSON. */
	public get(name: string): unknown {
		const value = localStorage.getItem(this.#prefix + name);

		if (value) return JSON.parse(value);
	}

	public set(name: string, entry: unknown): void {
		localStorage.setItem(this.#prefix + name, JSON.stringify(entry));
	}

	/** Tells the delegate about entries other tabs write until `signal` aborts. */
	public listen(signal: AbortSignal): void {
		addEventListener(
			"storage",
			({ key, newValue: value, storageArea }) => {
				if (storageArea === localStorage && key && value && key.startsWith(this.#prefix)) {
					try {
						const entry: unknown = JSON.parse(value);

						this.delegate?.localStorageDidChange(key.slice(this.#prefix.length), entry);
					} catch (error) {
						this.delegate?.localStorageDidFail(error);

						return;
					}
				}
			},
			{ signal },
		);
	}
}
