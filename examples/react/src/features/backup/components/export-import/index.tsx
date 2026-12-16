import { Backup } from "@goodstate/backup";
import { BackupMalformedError } from "@goodstate/backup/errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "@goodstate/backup/errors/backup-schema-mismatch-error";
import { DownloadSimpleIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { Button, Flex, Text } from "@radix-ui/themes";
import { type ChangeEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { store } from "@/store";

/** Renders the Export copy and Import copy actions with the outcome of the last import. */
export const ExportImport = () => {
	const { t } = useTranslation();
	const [imported, setImported] = useState<"succeeded" | "mismatched" | "failed">();
	const fileInput = useRef<HTMLInputElement>(null);

	const handleExport = () => {
		const url = URL.createObjectURL(new Blob([Backup.export(store)], { type: "application/json" }));
		const link = document.createElement("a");

		link.href = url;
		link.download = `goodstate-backup-${new Date().toISOString().slice(0, 10)}.json`;
		link.click();
		URL.revokeObjectURL(url);
	};

	const handleChooseFile = () => fileInput.current?.click();

	const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const file = input.files?.[0];

		input.value = "";

		if (file) {
			try {
				Backup.import(store, await file.text());
				setImported("succeeded");
			} catch (error) {
				if (error instanceof BackupSchemaMismatchError) {
					setImported("mismatched");
				} else if (error instanceof BackupMalformedError) {
					setImported("failed");
				} else {
					throw error;
				}
			}
		}
	};

	return (
		<Flex direction="column" gap="1">
			<Flex gap="3" wrap="wrap">
				<Button type="button" size={{ initial: "3", md: "2" }} variant="soft" color="gray" onClick={handleExport}>
					<DownloadSimpleIcon size={16} />
					<Text size="2">{t("exportCopy")}</Text>
				</Button>
				<Button type="button" size={{ initial: "3", md: "2" }} variant="soft" color="gray" onClick={handleChooseFile}>
					<UploadSimpleIcon size={16} />
					<Text size="2">{t("importCopy")}</Text>
				</Button>
				<input
					ref={fileInput}
					type="file"
					accept=".json,application/json"
					hidden
					aria-label={t("importCopy")}
					onChange={handleImport}
				/>
			</Flex>
			{imported === "succeeded" && (
				<Text role="status" size="1" color="green">
					{t("importSucceeded")}
				</Text>
			)}
			{imported === "mismatched" && (
				<Text role="alert" size="1" color="red">
					{t("importMismatched")}
				</Text>
			)}
			{imported === "failed" && (
				<Text role="alert" size="1" color="red">
					{t("importFailed")}
				</Text>
			)}
		</Flex>
	);
};
