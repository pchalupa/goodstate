import type { Delegatable } from "@goodstate/observable";

export interface LocalStorageDelegate {
	/** The key prefix has already been stripped. */
	localStorageDidChange(name: string, entry: unknown): void;
	localStorageDidFail(error: unknown): void;
}

export class LocalStorage implements Delegatable<LocalStorageDelegate> {
	public delegate?: LocalStorageDelegate;

	readonly #prefix: string;

	constructor(name = "goodstate-default") {
		this.#prefix = `${name}:`;
	}

	public get(name: string): unknown {
		const value = localStorage.getItem(this.#prefix + name);

		if (value) return JSON.parse(value);
	}

	public set(name: string, entry: unknown): void {
		localStorage.setItem(this.#prefix + name, JSON.stringify(entry));
	}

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
