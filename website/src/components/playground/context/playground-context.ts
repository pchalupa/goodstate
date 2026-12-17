import { LinkConnector } from "./link-connector";
import { PlaygroundReplica } from "./playground-replica";
import { RelayReplica } from "./relay-replica";

/** Replica a panel can show. */
export type ReplicaId = "a" | "b";

/** Checks that `value` names a replica. */
export function isReplicaId(value: unknown): value is ReplicaId {
	return value === "a" || value === "b";
}

/** Engine a status chip can show: a replica's, or the relay's storage. */
export type EngineId = ReplicaId | "relay";

/** One run of the playground: a relay, its storage and two replicas, until stopped. */
export class PlaygroundContext {
	public readonly relayReplica = new RelayReplica();
	public readonly playgroundReplicas: Readonly<Record<ReplicaId, PlaygroundReplica>> = {
		a: new PlaygroundReplica("Replica A", new LinkConnector(this.relayReplica.store)),
		b: new PlaygroundReplica("Replica B", new LinkConnector(this.relayReplica.store)),
	};

	/** Connects storage, merges the seed checklist into the relay and connects the replicas. */
	public async start(): Promise<void> {
		this.relayReplica.storage.connect();

		try {
			await this.relayReplica.storage.ready();
		} catch (error) {
			console.error("Failed to initialize playground storage", error);
		}

		for (const replica of Object.values(this.playgroundReplicas)) {
			replica.engine.connect();
		}
	}

	/** Disconnects every engine for good. */
	public stop(): void {
		this.relayReplica.storage.dispose();

		for (const replica of Object.values(this.playgroundReplicas)) {
			replica.engine.dispose();
		}
	}
}
