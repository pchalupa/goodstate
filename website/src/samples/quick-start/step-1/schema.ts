import { array, boolean, object, Schema, string } from "@goodstate/schema";

export const schema = new Schema({
	todos: array(object({ id: string(), title: string(), done: boolean() })),
});
