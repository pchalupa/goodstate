import { useQuery } from "@goodstate/react";
import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useState } from "react";

import { store } from "@/store";

import { EditTicketDialog } from "./parts/edit-ticket-dialog";
import type { TicketDraft } from "./parts/fields";
import { NewTicketDialog } from "./parts/new-ticket-dialog";

/** Handle that lets a parent open the ticket modal. */
export interface TicketModalHandle {
	/** Opens the modal on a new ticket seeded from the draft. */
	open: (initial?: Partial<TicketDraft>) => void;
}

interface TicketModalProps {
	ref?: Ref<TicketModalHandle>;
	boardId: string;
	/** Id of the ticket to show; an id not on the board shows a new ticket form instead. */
	id?: string;
	/** Called when the modal closes, also when the shown ticket is deleted. */
	onClose?: () => void;
}

/** Shows a board's ticket in a dialog, or a new ticket form once `open` is called through `ref` without an `id`. */
export const TicketModal = ({ ref, boardId, id, onClose }: TicketModalProps) => {
	const [draft, setDraft] = useState<Partial<TicketDraft>>();
	const [seen, setSeen] = useState(false);
	const boardName = useQuery(store, (data) => data.boards.find((board) => board.id === boardId)?.name ?? "");
	const exists = useQuery(
		store,
		(data) => data.boards.find((board) => board.id === boardId)?.tickets.some((ticket) => ticket.id === id) ?? false,
	);
	const deleted = seen && !exists;

	if (exists && !seen) setSeen(true);

	useImperativeHandle(ref, () => ({ open: (initial = {}) => setDraft(initial) }), []);

	const handleClose = () => {
		setDraft(undefined);
		onClose?.();
	};

	const closeDeleted = useEffectEvent(() => onClose?.());

	useEffect(() => {
		if (deleted) closeDeleted();
	}, [deleted]);

	if (deleted) return null;

	if (id !== undefined && exists) {
		return <EditTicketDialog id={id} boardId={boardId} boardName={boardName} onClose={handleClose} />;
	}

	if (id !== undefined) return <NewTicketDialog boardId={boardId} boardName={boardName} onClose={handleClose} />;

	if (draft) {
		return <NewTicketDialog boardId={boardId} boardName={boardName} initial={draft} onClose={handleClose} />;
	}

	return null;
};
