/// <reference types="vite/client" />

interface ImportMetaEnv {
	/** URL of the sync server, absolute or relative to the page's origin. */
	readonly VITE_REMOTE_URL: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
