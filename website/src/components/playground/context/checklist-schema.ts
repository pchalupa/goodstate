import { array, boolean, object, Schema, string } from "@goodstate/schema";
import type { Store } from "@goodstate/store";

/** Schema every replica in the playground shares. */
export const checklistSchema = new Schema({
	mission: string(),
	items: array(object({ id: string(), title: string(), done: boolean() })),
});

/** A store that holds the playground checklist. */
export type Checklist = Store<typeof checklistSchema>;
