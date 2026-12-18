import { brotliCompressSync, gzipSync } from "node:zlib";

import type { Page, Request, Response } from "@playwright/test";

import { PayloadCapture } from "../harness/network/payload-capture.ts";
import { waitForQuiet } from "../harness/network/wait-for-quiet.ts";
import type { PayloadRecord } from "../harness/results/records.ts";
import { seedBoard } from "../harness/scenario/seed.ts";
import {
	assertStartingPriority,
	cardSelector,
	openSeededBoard,
	pickTimedTicket,
	priorityLabels,
	seedFromEnvironment,
	toggled,
	waitForLanding,
} from "../harness/timing/timing-helpers.ts";
import { type Device, expect, test } from "../playwright/fixtures.ts";

const quietMs = 500;
const boardSizes = [10, 100, 1_000, 10_000];
const wirePadding = 4_096;
const framingPadding = 1_024;

/** Collects the sync requests and responses a page makes, from now on. */
function watchSync(page: Page) {
	const pushes: Request[] = [];
	const pushResponses: Response[] = [];
	const streams: Response[] = [];

	page.on("request", (request) => {
		if (request.method() === "POST" && new URL(request.url()).pathname === "/sync") pushes.push(request);
	});
	page.on("response", (response) => {
		const request = response.request();

		if (new URL(response.url()).pathname === "/sync") {
			if (request.method() === "POST") pushResponses.push(response);

			if (request.method() === "GET") streams.push(response);
		}
	});

	return { pushes, pushResponses, streams };
}

/** Bounds how long a board of `size` tickets may take to reach both devices. */
function boundMs(size: number): number {
	return 60_000 + size * 20;
}

/** Waits until both proxies are quiet together and no bytes moved while waiting, so neither count changes after it returns. */
async function settle(a: Device, b: Device, size: number): Promise<void> {
	let moving = true;

	while (moving) {
		const before = [a.proxy.bytes(), b.proxy.bytes()];

		await Promise.all([waitForQuiet(a.proxy, quietMs, boundMs(size)), waitForQuiet(b.proxy, quietMs, boundMs(size))]);

		moving = JSON.stringify(before) !== JSON.stringify([a.proxy.bytes(), b.proxy.bytes()]);
	}
}

test.use({
	actionTimeout: 60_000,
	navigationTimeout: 60_000,
	trace: { mode: "retain-on-failure", snapshots: false, screenshots: false, sources: false },
});

test.describe("payload of one priority edit", () => {
	for (const size of boardSizes) {
		test(`${size} tickets`, async ({ devices, remote, writer }) => {
			test.setTimeout(600_000 + 3 * boundMs(size));

			const seed = seedFromEnvironment();
			const name = `Payload ${size}`;
			const bound = boundMs(size);
			const a = await devices.open("A");
			const b = await devices.open("B");
			const captures = { A: new PayloadCapture(a.proxy), B: new PayloadCapture(b.proxy) };
			const edit = watchSync(a.page);
			const receive = watchSync(b.page);
			const boardId = seedBoard(remote.store, { name, tickets: size, seed });
			const timed = pickTimedTicket(remote, boardId);

			await openSeededBoard(a, name, size, bound);
			await openSeededBoard(b, name, size, bound);
			await waitForLanding([a, b], timed.id, timed.priority, bound);
			await assertStartingPriority([a, b], timed.id, timed.priority, `${size} tickets`);

			const next = toggled(timed.priority);
			const dialog = a.page.getByRole("dialog");
			const combobox = dialog.getByRole("combobox", { name: "Priority" });

			await a.page.locator(cardSelector(timed.id)).click();
			await expect(combobox).toHaveText(priorityLabels[timed.priority]);
			await settle(a, b, size);
			a.proxy.reset();
			b.proxy.reset();
			captures.A.mark();
			captures.B.mark();
			edit.pushes.length = 0;
			edit.pushResponses.length = 0;

			await combobox.click();
			await a.page.getByRole("option", { name: priorityLabels[next], exact: true }).click();
			await waitForLanding([a, b], timed.id, next, bound);
			await settle(a, b, size);

			const up = captures.A.window();
			const down = captures.B.window();
			const upRaw = Buffer.concat(up.pushBodies);
			const downRaw = Buffer.concat(down.entriesFrames);
			const echoRaw = Buffer.concat(down.pushBodies);
			const posted = await Promise.all(edit.pushes.map((request) => request.postDataBuffer()));
			const postedBytes = posted.reduce((total, body) => total + (body?.length ?? 0), 0);

			expect(edit.pushes, "one POST /sync for one edit").toHaveLength(1);
			expect(up.pushBodies, "the proxy saw one push").toHaveLength(1);
			expect(up.pushWireBodyBytes, "the push body on the wire equals the POST body the browser sent").toStrictEqual([
				postedBytes,
			]);
			expect(down.entriesFrames, "one entries frame reached B").toHaveLength(1);
			expect(up.entriesFrames, "the server doesn't send A's own push back to A").toHaveLength(0);
			expect(up.snapshotFrames + down.snapshotFrames, "no stream reconnected during the edit").toBe(0);

			const proxyUp = a.proxy.bytes().up;
			const proxyADown = a.proxy.bytes().down;
			const proxyDown = b.proxy.bytes().down;
			const proxyBUp = b.proxy.bytes().up;
			const upWire = up.pushRequestWireBytes;
			const downWire = down.entriesWireBytes;
			const upOther = proxyUp - upWire;
			const downOther = proxyDown - downWire;

			expect(down.parsedUpBytes, "every byte B sent is parsed as a request").toBe(proxyBUp);
			expect(up.parsedUpBytes, "every byte A sent is parsed as a request").toBe(proxyUp);
			expect(up.parsedDownBytes, "every byte A received is parsed as a response").toBe(proxyADown);
			expect(down.parsedDownBytes, "every byte B received is parsed as a response").toBe(proxyDown);
			expect(upWire - (up.pushWireBodyBytes[0] ?? 0), "the push adds only a request head").toBeGreaterThan(0);
			expect(upWire - (up.pushWireBodyBytes[0] ?? 0), "the request head is small").toBeLessThan(wirePadding);
			expect(downWire, "the frame took wire bytes").toBeGreaterThan(0);
			expect(down.pushBodies, "B sent exactly one push, the echo").toHaveLength(1);
			expect(echoRaw.length, "the echo carries as many decoded bytes as A's push").toBe(upRaw.length);
			expect(down.pushResponseWireBytes, "B's only push has a response").toBeGreaterThan(0);
			expect(proxyADown, "A's down bytes are its push response and heartbeats").toBe(
				up.pushResponseWireBytes + up.heartbeatWireBytes,
			);
			expect(downOther, "B's other down bytes are its echo's response and heartbeats").toBe(
				down.pushResponseWireBytes + down.heartbeatWireBytes,
			);
			expect(upOther, "A sent nothing but the push").toBe(0);
			expect(downOther, "unrelated down bytes are at most a few heartbeats").toBeLessThan(framingPadding);

			const upEncoding = edit.pushes.at(0)?.headers()["content-encoding"] ?? null;
			const stream = receive.streams.at(-1);
			const downEncoding = stream?.headers()["content-encoding"] ?? null;

			expect(stream, "the browser saw the event stream response").toBeDefined();
			expect(up.pushEncodings, "the proxy saw the push with the browser's encoding").toEqual([upEncoding]);
			expect(down.frameEncodings, "the stream that carried the frame has the browser's encoding").toEqual([
				downEncoding,
			]);

			const header = {
				kind: "payload",
				scenario: "payload",
				profile: "unshaped",
				boardSize: size,
				trial: 0,
				seed,
				at: new Date().toISOString(),
			} satisfies Pick<PayloadRecord, "kind" | "scenario" | "profile" | "boardSize" | "trial" | "seed" | "at">;

			writer.write({
				...header,
				direction: "echo",
				rawBytes: echoRaw.length,
				wireBytes: down.pushRequestWireBytes,
				otherWireBytes: proxyBUp - down.pushRequestWireBytes,
				contentEncoding: down.pushEncodings.at(0) ?? null,
				gzipBytes: gzipSync(echoRaw).length,
				brotliBytes: brotliCompressSync(echoRaw).length,
			});
			writer.write({
				...header,
				direction: "up",
				rawBytes: upRaw.length,
				wireBytes: upWire,
				otherWireBytes: upOther,
				contentEncoding: upEncoding,
				gzipBytes: gzipSync(upRaw).length,
				brotliBytes: brotliCompressSync(upRaw).length,
			});
			writer.write({
				...header,
				direction: "down",
				rawBytes: downRaw.length,
				wireBytes: downWire,
				otherWireBytes: downOther,
				contentEncoding: downEncoding,
				gzipBytes: gzipSync(downRaw).length,
				brotliBytes: brotliCompressSync(downRaw).length,
			});

			captures.A.dispose();
			captures.B.dispose();
		});
	}
});
