import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { describe, expect, it } from "vitest";

import { EntityDelegate } from "./entity-delegate";

describe("EntityDelegate", () => {
	const plant = () => {
		const name = new LWWRegister("Ann", "name");
		const title = new LWWRegister("First", "title");
		const assignee = new GMap({ name }, "assignee");
		const ticket = new GMap<Record<string, Entity>>({ title, assignee }, "ticket");
		const tickets = new RGA<Entity>([ticket], "tickets");
		const settings = new GMap<Record<string, Entity>>({ theme: new LWWRegister("dark", "theme") }, "settings");
		const language = new LWWRegister("en", "language");
		const root = new GMap<Record<string, Entity>>({ tickets, settings, language }, "state");
		const reports: Array<{ entity: Entity; delegate: EntityDelegate }> = [];

		EntityDelegate.attach(root, { report: (entity, delegate) => reports.push({ entity, delegate }) });

		return { root, tickets, ticket, title, assignee, name, settings, language, reports };
	};

	/** Returns the delegates from `delegate` up to the root's */
	const climb = (delegate: EntityDelegate) => {
		const delegates: EntityDelegate[] = [];

		for (let next: EntityDelegate | undefined = delegate; next; next = next.parent) delegates.push(next);

		return delegates;
	};

	it("reports a register's change with the delegate of the container it's in", () => {
		const { assignee, name, reports } = plant();

		name.current = "Bob";

		expect(reports).toHaveLength(1);
		expect(reports[0].entity).toBe(name);
		expect(reports[0].delegate).toBe(assignee.delegate);
		expect(reports[0].delegate.entity).toBe(assignee);
	});

	it("reports a register directly in the root with the root's delegate", () => {
		const { root, language, reports } = plant();

		language.current = "cs";

		expect(reports).toHaveLength(1);
		expect(reports[0].entity).toBe(language);
		expect(reports[0].delegate).toBe(root.delegate);
	});

	it("reports a container's own change with its own delegate", () => {
		const { tickets, reports } = plant();

		tickets.current = [];

		expect(reports).toHaveLength(1);
		expect(reports[0].entity).toBe(tickets);
		expect(reports[0].delegate).toBe(tickets.delegate);
	});

	it("knows the delegates above it, up to the root's", () => {
		const { root, tickets, ticket, assignee, name, reports } = plant();

		name.current = "Bob";

		expect(climb(reports[0].delegate).map((delegate) => delegate.entity)).toStrictEqual([
			assignee,
			ticket,
			tickets,
			root,
		]);
	});

	it("knows the top-level field it is or sits under, which the root has none of", () => {
		const { tickets, name, reports } = plant();

		name.current = "Bob";

		expect(climb(reports[0].delegate).map((delegate) => delegate.field)).toStrictEqual([
			tickets,
			tickets,
			tickets,
			undefined,
		]);
	});

	it("becomes the delegate of a row the list adopts by assignment or by merge", () => {
		const { tickets, reports } = plant();
		const assignedTitle = new LWWRegister("Second", "title");
		const mergedTitle = new LWWRegister("Third", "title");
		const assigned = new GMap({ title: assignedTitle }, "assigned");
		const merged = new GMap({ title: mergedTitle }, "merged");

		tickets.current = [...tickets.current, assigned];
		tickets.merge(new RGA<Entity>([merged], "tickets"));
		reports.length = 0;

		assignedTitle.current = "Changed";
		mergedTitle.current = "Changed";

		expect(
			reports.map(({ entity, delegate }) => [entity, delegate.entity, delegate.parent, delegate.field]),
		).toStrictEqual([
			[assignedTitle, assigned, tickets.delegate, tickets],
			[mergedTitle, merged, tickets.delegate, tickets],
		]);
	});

	it("becomes the delegate of a field a map adopts", () => {
		const { settings, reports } = plant();
		const size = new LWWRegister(12, "size");
		const font = new GMap({ size }, "font");

		settings.merge(new GMap({ font }, "settings"));
		reports.length = 0;

		size.current = 14;

		expect(
			reports.map(({ entity, delegate }) => [entity, delegate.entity, delegate.parent, delegate.field]),
		).toStrictEqual([[size, font, settings.delegate, settings]]);
	});

	it("keeps the delegate of a row when the list around it changes", () => {
		const { tickets, ticket } = plant();
		const delegate = ticket.delegate;

		tickets.current = [new GMap({ title: new LWWRegister("Second", "title") }, "second"), ticket];

		expect(ticket.delegate).toBe(delegate);
	});
});
