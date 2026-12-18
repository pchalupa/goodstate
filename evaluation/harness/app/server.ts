import type { Remote } from "../../playwright/fixtures.ts";
import { type EncodedTicket, encodedTicket } from "./encoded.ts";

/** Reads the ticket with `id` from the server's encoded state, which keeps fields its schema doesn't declare. */
export function serverTicket(remote: Remote, id: string): EncodedTicket | null {
	return encodedTicket(JSON.parse(JSON.stringify(remote.store.encode())), id);
}
