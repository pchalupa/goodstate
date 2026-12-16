import { Button, Flex, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

/** Renders whether the browser keeps this device's data, with the Keep data action while it may clear it. */
export const StoragePersistence = () => {
	const { t } = useTranslation();
	const [persistence, setPersistence] = useState<"persisted" | "best-effort" | "denied">();

	useEffect(() => {
		const read = async () => {
			if (await navigator.storage.persisted()) setPersistence("persisted");
			else setPersistence("best-effort");
		};

		void read();
	}, []);

	const handlePersist = async () => {
		if (await navigator.storage.persist()) setPersistence("persisted");
		else setPersistence("denied");
	};

	return (
		<Flex direction="column" gap="1">
			{persistence === "persisted" && <Text size="2">{t("storagePersisted")}</Text>}
			{(persistence === "best-effort" || persistence === "denied") && (
				<Flex align="center" justify="between" gap="4">
					<Text size="2">{t("storageBestEffort")}</Text>
					<Button type="button" size="2" variant="soft" onClick={handlePersist}>
						<Text size="2">{t("keepData")}</Text>
					</Button>
				</Flex>
			)}
			{persistence === "denied" && (
				<Text role="status" size="1" color="gray">
					{t("persistDenied")}
				</Text>
			)}
		</Flex>
	);
};
