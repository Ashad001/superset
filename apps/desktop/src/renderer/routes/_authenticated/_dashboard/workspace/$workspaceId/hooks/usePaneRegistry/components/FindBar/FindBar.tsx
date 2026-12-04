import { useLingui } from "@lingui/react/macro";
import { cn } from "@superset/ui/utils";
import { ChevronDownIcon, ChevronUpIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * The find-in-page surface, named by its three Electron methods. A webview tag
 * satisfies it directly; the browser pane adapts its runtime registry to it.
 */
export interface FindTarget {
	findInPage(text: string, options?: Electron.FindInPageOptions): void;
	stopFindInPage(
		action: "clearSelection" | "keepSelection" | "activateSelection",
	): void;
	onFoundInPage(
		listener: (result: Electron.FoundInPageResult) => void,
	): () => void;
}

interface FindBarProps {
	target: FindTarget;
	onClose: () => void;
	/** Opens with this term already searched, e.g. the term that located the file. */
	initialQuery?: string;
	docked?: boolean;
}

/**
 * Chrome-style find-in-page bar. `docked` draws it as a row above the content:
 * a browser pane's page is a native view, and host UI drawn over it freezes it.
 */
export function FindBar({
	target,
	onClose,
	initialQuery = "",
	docked = false,
}: FindBarProps) {
	const { t } = useLingui();
	const [query, setQuery] = useState(initialQuery);
	const [match, setMatch] = useState<{ ordinal: number; total: number } | null>(
		null,
	);
	const inputRef = useRef<HTMLInputElement>(null);

	// Seeding belongs to the mount: re-running it when the target is swapped
	// would overwrite whatever the reader has typed since.
	// biome-ignore lint/correctness/useExhaustiveDependencies: mount-only seed
	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
		if (initialQuery) target.findInPage(initialQuery, { findNext: true });
	}, []);

	useEffect(() => {
		return target.onFoundInPage((result) => {
			setMatch({ ordinal: result.activeMatchOrdinal, total: result.matches });
		});
	}, [target]);

	useEffect(() => {
		return () => {
			target.stopFindInPage("clearSelection");
		};
	}, [target]);

	const runSearch = (text: string, forward: boolean, findNext: boolean) => {
		if (!text) {
			setMatch(null);
			target.stopFindInPage("clearSelection");
			return;
		}
		target.findInPage(text, { forward, findNext });
	};

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		setQuery(value);
		// The old query's count no longer describes anything — drop it until
		// the new search reports back (repopulated by the next found-in-page).
		setMatch(null);
		// findNext: true starts a new find session — required here since the
		// search text itself just changed (Electron's naming is backwards from
		// what it sounds like: true = initial/new-term request, false = a
		// follow-up within the same still-active session).
		runSearch(value, true, true);
	};

	const goNext = () => runSearch(query, true, false);
	const goPrev = () => runSearch(query, false, false);

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Escape") {
			e.preventDefault();
			onClose();
		} else if (e.key === "Enter") {
			e.preventDefault();
			if (e.shiftKey) goPrev();
			else goNext();
		}
	};

	return (
		<div
			className={cn(
				"flex items-center gap-1 px-2 py-1 text-xs",
				docked
					? "shrink-0 justify-end border-b border-border bg-background"
					: "pointer-events-auto absolute right-3 top-3 z-30 rounded-md border border-border bg-popover shadow-md",
			)}
		>
			<input
				ref={inputRef}
				value={query}
				onChange={handleChange}
				onKeyDown={handleKeyDown}
				placeholder={t({
					message: "Find in page",
				})}
				className="h-6 w-40 bg-transparent text-foreground outline-none placeholder:text-muted-foreground/50"
				spellCheck={false}
				autoComplete="off"
			/>
			{/* Counts render only once a found-in-page result has arrived —
			    before that (or if the event never fires) "0/0" would falsely
			    claim the page was searched and had no matches. */}
			{query && match && (
				<span className="shrink-0 text-muted-foreground/70 tabular-nums">
					{match.total > 0 ? `${match.ordinal}/${match.total}` : "0/0"}
				</span>
			)}
			<button
				type="button"
				onClick={goPrev}
				disabled={!query}
				aria-label={t({
					message: "Previous match",
				})}
				className="rounded p-0.5 text-muted-foreground/60 transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
			>
				<ChevronUpIcon className="size-3.5" />
			</button>
			<button
				type="button"
				onClick={goNext}
				disabled={!query}
				aria-label={t({
					message: "Next match",
				})}
				className="rounded p-0.5 text-muted-foreground/60 transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
			>
				<ChevronDownIcon className="size-3.5" />
			</button>
			<button
				type="button"
				onClick={onClose}
				aria-label={t({
					message: "Close find bar",
				})}
				className="rounded p-0.5 text-muted-foreground/60 transition-colors hover:text-foreground"
			>
				<XIcon className="size-3.5" />
			</button>
		</div>
	);
}
