/** A network condition applied by the shaping proxy. */
export interface NetworkProfile {
	name: string;
	oneWayDelayMs: number;
	/** Server-to-client bandwidth in Kbps of 1,024 bit/s, or `null` for unlimited. */
	downKbps: number | null;
	/** Client-to-server bandwidth in Kbps of 1,024 bit/s, or `null` for unlimited. */
	upKbps: number | null;
	/** URL that defines the preset the profile copies, or `null` for the harness's own. */
	source: string | null;
	/** Version of `source`, or `null` for the harness's own. */
	version: string | null;
}

const lighthouseSource = "https://raw.githubusercontent.com/GoogleChrome/lighthouse/v12.0.0/core/config/constants.js";
const lighthouseVersion = "v12.0.0";

/** Loopback, then Lighthouse's throttling presets from fast to slow, with half the preset RTT as one-way delay. */
export const profiles: readonly NetworkProfile[] = [
	{ name: "loopback", oneWayDelayMs: 0, downKbps: null, upKbps: null, source: null, version: null },
	{
		name: "dense-4g",
		oneWayDelayMs: 40 / 2,
		downKbps: 10 * 1024,
		upKbps: 10 * 1024,
		source: lighthouseSource,
		version: lighthouseVersion,
	},
	{
		name: "slow-4g",
		oneWayDelayMs: 150 / 2,
		downKbps: 1.6 * 1024,
		upKbps: 750,
		source: lighthouseSource,
		version: lighthouseVersion,
	},
	{
		name: "regular-3g",
		oneWayDelayMs: 300 / 2,
		downKbps: 700,
		upKbps: 700,
		source: lighthouseSource,
		version: lighthouseVersion,
	},
];
