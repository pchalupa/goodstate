import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/delegatable.ts",
	"notification-queue": "src/notification-queue.ts",
	observable: "src/observable.ts",
});

export default config;
