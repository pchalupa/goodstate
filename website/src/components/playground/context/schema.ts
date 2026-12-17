import { array, boolean, type Infer, object, Schema, string } from "@goodstate/schema";

const item = object({ id: string(), title: string(), done: boolean() });

/** Schema every replica in the playground shares. */
export const schema = new Schema({
	mission: string(),
	items: array(item),
});

/** One item in the playground checklist. */
export type Item = Infer<typeof item>;
