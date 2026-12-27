import { RobotIcon } from "@phosphor-icons/react";
import { Avatar } from "@radix-ui/themes";

import { colorFor } from "@/modules/color/label-color";

import type { AvatarSize } from "./avatar-size";
import { initials } from "./initials";
import { UnassignedAvatar } from "./parts/unassigned-avatar";

/** Person fields an avatar needs. */
export interface Person {
	name: string;
	/** Registered passkeys; an agent has none and gets the robot avatar. */
	passkeys: readonly unknown[];
}

interface PersonAvatarProps {
	user?: Person;
	size?: AvatarSize;
}

/** Renders a person, agent or unassigned avatar, hidden from assistive tech because the name sits beside it. */
export const PersonAvatar = ({ user, size = "1" }: PersonAvatarProps) => {
	if (!user) return <UnassignedAvatar size={size} />;

	if (user.passkeys.length === 0) {
		return (
			<Avatar asChild size={size} variant="solid" fallback={<RobotIcon />}>
				<span aria-hidden />
			</Avatar>
		);
	}

	return (
		<Avatar asChild size={size} variant="soft" color={colorFor(user.name)} fallback={initials(user.name)}>
			<span aria-hidden />
		</Avatar>
	);
};
