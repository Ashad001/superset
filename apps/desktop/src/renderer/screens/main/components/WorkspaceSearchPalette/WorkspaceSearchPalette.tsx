import { msg } from "@lingui/core/macro";
import { useLingui as useTranslation } from "@lingui/react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CommandPrimitive } from "@superset/ui/command";
import { SearchIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "renderer/hooks/useDebouncedValue";
import type { FilePosition } from "renderer/routes/_authenticated/_dashboard/v2-workspace/$workspaceId/types";
import { ContentMatchItem } from "./components/ContentMatchItem";
import { useContentSearch } from "./hooks/useContentSearch";

// 48px input + 10 * 40px items
const MAX_DIALOG_HEIGHT = 448;
// Every keystroke spawns a ripgrep process; this is the gap that keeps a
// fast typist to one search instead of one per letter.
const SEARCH_DEBOUNCE_MS = 150;

export interface WorkspaceSearchPaletteProps {
	workspaceId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSelectMatch: (filePath: string, position: FilePosition) => void;
}

function getFileName(relativePath: string): string {
	const segments = relativePath.split("/");
	return segments[segments.length - 1] ?? relativePath;
}

export function WorkspaceSearchPalette({
	workspaceId,
	open,
	onOpenChange,
	onSelectMatch,
}: WorkspaceSearchPaletteProps) {
	const { _: translate } = useTranslation();
	const [query, setQuery] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
	const { matches } = useContentSearch(
		open ? workspaceId : undefined,
		debouncedQuery,
	);

	const handleOpenChange = useCallback(
		(nextOpen: boolean) => {
			onOpenChange(nextOpen);
			if (!nextOpen) setQuery("");
		},
		[onOpenChange],
	);

	const handleSelect = useCallback(
		(filePath: string, position: FilePosition) => {
			onSelectMatch(filePath, position);
			handleOpenChange(false);
		},
		[onSelectMatch, handleOpenChange],
	);

	useEffect(() => {
		if (open) requestAnimationFrame(() => inputRef.current?.focus());
	}, [open]);

	return (
		<DialogPrimitive.Root open={open} onOpenChange={handleOpenChange} modal>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-50" />
				<DialogPrimitive.Content
					className="fixed left-[50%] z-50 w-full max-w-[672px] translate-x-[-50%] overflow-hidden rounded-lg border shadow-lg"
					style={{ top: `calc(50% - ${MAX_DIALOG_HEIGHT / 2}px)` }}
				>
					<DialogPrimitive.Title className="sr-only">
						{translate(msg({ message: "Search in Workspace" }))}
					</DialogPrimitive.Title>
					<DialogPrimitive.Description className="sr-only">
						{translate(
							msg({ message: "Search file contents across the workspace" }),
						)}
					</DialogPrimitive.Description>

					<CommandPrimitive
						shouldFilter={false}
						className="bg-popover text-popover-foreground flex h-full w-full flex-col overflow-hidden rounded-md"
					>
						<div className="flex h-12 items-center gap-2 border-b px-3">
							<SearchIcon className="size-5 shrink-0 opacity-50" />
							<CommandPrimitive.Input
								ref={inputRef}
								placeholder={translate(msg({ message: "Search in files..." }))}
								value={query}
								onValueChange={setQuery}
								className="flex h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
							/>
						</div>

						<CommandPrimitive.List className="max-h-[400px] overflow-x-hidden overflow-y-auto scroll-py-1 p-1">
							{debouncedQuery.trim().length > 0 && matches.length === 0 && (
								<CommandPrimitive.Empty className="py-6 text-center text-sm text-muted-foreground">
									{translate(msg({ message: "No matches found." }))}
								</CommandPrimitive.Empty>
							)}

							{matches.map((match) => (
								<ContentMatchItem
									key={`${match.absolutePath}:${match.line}:${match.column}`}
									value={`${match.absolutePath}:${match.line}:${match.column}`}
									fileName={getFileName(match.relativePath)}
									relativePath={match.relativePath}
									line={match.line}
									page={match.page}
									preview={match.preview}
									query={debouncedQuery}
									onSelect={() =>
										handleSelect(match.absolutePath, {
											line: match.line,
											column: match.column,
											page: match.page,
											// A PDF opens in its own viewer, which can only
											// highlight by re-running the search in the guest.
											highlight:
												match.page === undefined
													? undefined
													: debouncedQuery.trim(),
										})
									}
								/>
							))}
						</CommandPrimitive.List>
					</CommandPrimitive>
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
