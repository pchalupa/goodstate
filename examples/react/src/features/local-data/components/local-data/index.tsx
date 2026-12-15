import { Flex, Heading, Text } from "@radix-ui/themes";
import { useTranslation } from "react-i18next";

import { LocalCopy } from "@/features/local-data/components/local-copy";
import { StoragePersistence } from "@/features/local-data/components/storage-persistence";

/** Renders the Data on this device section: storage persistence and export and import of the local copy. */
export const LocalData = () => {
	const { t } = useTranslation();

	return (
		<Flex gridArea="local-data" direction="column" gap="4" mt={{ initial: "0", md: "7" }}>
			<Flex direction="column" gap="1">
				<Heading as="h2" size="2">
					{t("localData")}
				</Heading>
				<Text as="p" size="2" color="gray">
					{t("localDataBody")}
				</Text>
			</Flex>
			<StoragePersistence />
			<LocalCopy />
		</Flex>
	);
};
