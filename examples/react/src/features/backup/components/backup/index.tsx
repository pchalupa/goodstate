import { Flex, Heading, Text } from "@radix-ui/themes";
import { useTranslation } from "react-i18next";

import { ExportImport } from "@/features/backup/components/export-import";
import { StoragePersistence } from "@/features/backup/components/storage-persistence";

/** Renders the Data on this device section: storage persistence and export and import of the local copy. */
export const Backup = () => {
	const { t } = useTranslation();

	return (
		<Flex gridArea="backup" direction="column" gap="4" mt={{ initial: "0", md: "7" }}>
			<Flex direction="column" gap="1">
				<Heading as="h2" size="2">
					{t("backup")}
				</Heading>
				<Text as="p" size="2" color="gray">
					{t("backupBody")}
				</Text>
			</Flex>
			<StoragePersistence />
			<ExportImport />
		</Flex>
	);
};
