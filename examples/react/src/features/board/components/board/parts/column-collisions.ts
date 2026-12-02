import { type CollisionDetection, closestCenter, pointerWithin, rectIntersection } from "@dnd-kit/core";
import { status } from "example-schema";

import type { BoardColumns } from "@/features/board/board-columns";

/** Finds the column under the pointer, or under the dragged card when there is no pointer, then the closest card in it. */
export function columnCollisions(columns: BoardColumns): CollisionDetection {
	return (args) => {
		const columnContainers = args.droppableContainers.filter((container) =>
			status.literals.some((literal) => literal === container.id),
		);
		let hits = pointerWithin({ ...args, droppableContainers: columnContainers });

		if (hits.length === 0) hits = rectIntersection({ ...args, droppableContainers: columnContainers });

		const column = status.literals.find((literal) => literal === hits[0]?.id);

		if (!column) return [];

		const ids = new Set(columns[column]);
		const cards = args.droppableContainers.filter((container) => ids.has(String(container.id)));

		if (cards.length === 0) return hits.slice(0, 1);

		return closestCenter({ ...args, droppableContainers: cards });
	};
}
