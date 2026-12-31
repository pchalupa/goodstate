import {
	type Announcements,
	DndContext,
	type DragEndEvent,
	type DragOverEvent,
	DragOverlay,
	type DragStartEvent,
	KeyboardSensor,
	MouseSensor,
	TouchSensor,
	type UniqueIdentifier,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useQuery } from "@goodstate/react";
import { Grid } from "@radix-ui/themes";
import { status } from "example-schema";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useUser } from "@/features/authentication/authentication";
import {
	type BoardColumns,
	columnOf,
	type DropTarget,
	dropTarget,
	groupByStatus,
	moveInPreview,
	moveTicket,
} from "@/features/board/board-columns";
import { type BoardSearch, matchesBoardSearch } from "@/features/board/board-search";
import { columnCollisions } from "@/features/board/components/board/parts/column-collisions";
import { Column } from "@/features/board/components/column";
import { type CardTicket, TicketCard } from "@/features/board/components/ticket-card";
import { statusLabels } from "@/i18n";
import { store } from "@/store";

interface BoardGridProps {
	boardId: string;
	search: BoardSearch;
}

/** Swallows the click that ends a pointer drag, so dropping a card on itself doesn't open the ticket. */
function suppressNextClick(): void {
	const handleClick = (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
	};

	addEventListener("click", handleClick, { capture: true, once: true });
	setTimeout(() => removeEventListener("click", handleClick, { capture: true }));
}

/** Renders the four status columns and lets cards be dragged within and between them. */
export const BoardGrid = ({ boardId, search }: BoardGridProps) => {
	const { t } = useTranslation();
	const { id: userId } = useUser();
	const tickets = useQuery(
		store,
		(data) =>
			data.boards
				.find((board) => board.id === boardId)
				?.tickets.filter((ticket) => matchesBoardSearch(ticket, search, userId)) ?? [],
	);
	const [preview, setPreview] = useState<BoardColumns>();
	const [activeId, setActiveId] = useState<string>();
	const sensors = useSensors(
		useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
		useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
			keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
		}),
	);
	const ticketsById = new Map(tickets.map((ticket) => [ticket.id, ticket]));
	const columns = preview ?? groupByStatus(tickets);
	let activeTicket: CardTicket | undefined;

	if (activeId !== undefined) activeTicket = ticketsById.get(activeId);

	const titleOf = (id: UniqueIdentifier) => ticketsById.get(String(id))?.title ?? "";

	const positionOf = (id: UniqueIdentifier) => {
		const column = columnOf(columns, String(id));

		if (!column) return undefined;

		const ids = columns[column];

		return {
			column: t(statusLabels[column]),
			position: ids.indexOf(String(id)) + 1,
			count: ids.length,
		};
	};

	const announcements: Announcements = {
		onDragStart: ({ active }) => t("dragStart", { title: titleOf(active.id) }),
		onDragOver: ({ active, over }) => {
			const position = positionOf(active.id);

			if (!over || !position) return t("dragOutside", { title: titleOf(active.id) });

			return t("dragOver", { title: titleOf(active.id), ...position });
		},
		onDragEnd: ({ active, over }) => {
			const position = positionOf(active.id);

			if (!over || !position) return t("dragCancel", { title: titleOf(active.id) });

			return t("dragEnd", { title: titleOf(active.id), ...position });
		},
		onDragCancel: ({ active }) => t("dragCancel", { title: titleOf(active.id) }),
	};

	const reset = () => {
		setPreview(undefined);
		setActiveId(undefined);
	};

	const handleDragStart = ({ active }: DragStartEvent) => {
		setPreview(groupByStatus(tickets));
		setActiveId(String(active.id));
	};

	const handleDragOver = ({ active, over }: DragOverEvent) => {
		if (!preview || !over) return;

		const id = String(active.id);
		const overId = String(over.id);

		if (columnOf(preview, id) === columnOf(preview, overId)) return;

		const translated = active.rect.current.translated;
		const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;

		setPreview(moveInPreview(preview, id, overId, below));
	};

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		const id = String(active.id);
		let target: DropTarget | undefined;

		if (preview && over) target = dropTarget(moveInPreview(preview, id, String(over.id), false), id);

		reset();
		suppressNextClick();

		if (!target) return;

		const start = dropTarget(groupByStatus(tickets), id);

		if (start?.status === target.status && start.before === target.before) return;

		store.mutate((data) => {
			const board = data.boards.find((candidate) => candidate.id === boardId);

			if (board) moveTicket(board.tickets, id, target);
		});
	};

	return (
		<DndContext
			sensors={sensors}
			collisionDetection={columnCollisions(columns)}
			accessibility={{ announcements, screenReaderInstructions: { draggable: t("dragInstructions") } }}
			onDragStart={handleDragStart}
			onDragOver={handleDragOver}
			onDragEnd={handleDragEnd}
			onDragCancel={reset}
		>
			<Grid
				className="board-grid"
				data-dragging={!!activeId}
				columns={{ initial: "repeat(4, 300px)", md: "4" }}
				rows="1"
				gap={{ initial: "3", md: "4" }}
				px={{ initial: "4", md: "0" }}
				overflowX={{ initial: "auto", md: "visible" }}
				flexGrow="1"
				minHeight="0"
			>
				{status.literals.map((literal) => (
					<Column
						key={literal}
						boardId={boardId}
						title={t(statusLabels[literal])}
						status={literal}
						tickets={columns[literal].flatMap((id) => {
							const ticket = ticketsById.get(id);

							if (ticket) return [ticket];

							return [];
						})}
					/>
				))}
			</Grid>
			<DragOverlay>{activeTicket && <TicketCard boardId={boardId} ticket={activeTicket} />}</DragOverlay>
		</DndContext>
	);
};
