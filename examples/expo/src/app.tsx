import { ContentUnavailableView, Host, List, Section, Text, Toggle } from "@expo/ui/swift-ui";
import { useQuery } from "@goodstate/react";

import { store } from "./store";

/** Lists the synced boards with a done toggle on each ticket. */
export function App() {
	const boards = useQuery(store, (state) => state.boards);

	const setDone = (boardId: string, ticketId: string, done: boolean) =>
		store.mutate((draft) => {
			const ticket = draft.boards.find((board) => board.id === boardId)?.tickets.find((entry) => entry.id === ticketId);

			if (ticket) {
				if (done) ticket.status = "done";
				else ticket.status = "todo";
			}
		});

	return (
		<Host style={{ flex: 1 }}>
			<List>
				{!boards.length && (
					<ContentUnavailableView
						title="No boards"
						systemImage="tray"
						description="Start example-server and add a board from example-react."
					/>
				)}
				{boards.map((board) => (
					<Section key={board.id} title={board.name}>
						{board.tickets.length === 0 && <Text>No tickets</Text>}
						{board.tickets.map((ticket) => (
							<Toggle
								key={ticket.id}
								label={ticket.title}
								isOn={ticket.status === "done"}
								onIsOnChange={(isOn) => setDone(board.id, ticket.id, isOn)}
							/>
						))}
					</Section>
				))}
			</List>
		</Host>
	);
}
