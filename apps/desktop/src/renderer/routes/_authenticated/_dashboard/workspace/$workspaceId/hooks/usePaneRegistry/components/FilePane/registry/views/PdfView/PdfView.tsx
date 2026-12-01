import { useEffect, useMemo, useRef, useState } from "react";
import { useHotkey } from "renderer/hotkeys/hooks/useHotkey";
import { getBaseName } from "renderer/lib/pathBasename";
import { FindBar, type FindTarget } from "../../../../FindBar";
import type { ViewProps } from "../../types";
import { toFileUrl } from "../utils/toFileUrl";

interface Landing {
	page?: number;
	highlight?: string;
}

export function PdfView({
	document,
	filePath,
	isActive,
	embedded,
	pendingPosition,
	onPositionRevealed,
}: ViewProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [webview, setWebview] = useState<Electron.WebviewTag | null>(null);
	// Consuming a pending position clears it from the pane, so the landing is
	// latched here — reading it live would rebuild the guest without its page
	// the moment it is acknowledged.
	const [landing, setLanding] = useState<Landing>(() => ({
		page: pendingPosition?.page,
		highlight: pendingPosition?.highlight,
	}));
	const [isFindOpen, setIsFindOpen] = useState(
		pendingPosition?.highlight !== undefined,
	);

	// Chromium's PDF viewer only runs in a real frame, and findInPage only
	// reaches a guest — hence a webview over the file rather than a blob in an
	// iframe. Revision changes on save and on an external edit, which is
	// exactly when the rendered PDF is stale.
	const revision =
		document.content.kind === "bytes" ? document.content.revision : null;

	useEffect(() => {
		if (!pendingPosition) return;
		setLanding({
			page: pendingPosition.page,
			highlight: pendingPosition.highlight,
		});
		setIsFindOpen(pendingPosition.highlight !== undefined);
		onPositionRevealed?.();
	}, [pendingPosition, onPositionRevealed]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: revision is the remount trigger
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const webview = window.document.createElement(
			"webview",
		) as Electron.WebviewTag;
		webview.setAttribute("plugins", "");
		webview.setAttribute("partition", "superset-pdf-preview");
		webview.style.width = "100%";
		webview.style.height = "100%";
		// Chromium's viewer reads #page= from the URL, and the guest is a
		// separate process — there is no other way in from out here.
		const url = toFileUrl(filePath);
		webview.src = landing.page ? `${url}#page=${landing.page}` : url;
		webview.title = getBaseName(filePath);
		container.appendChild(webview);
		setWebview(webview);
		return () => {
			setWebview(null);
			webview.remove();
		};
	}, [filePath, revision, landing.page]);

	useHotkey("FIND_IN_FILE_VIEWER", () => setIsFindOpen((open) => !open), {
		enabled: isActive && !embedded,
		preventDefault: true,
	});

	const findTarget = useMemo<FindTarget>(
		() => ({
			findInPage: (text, options) => webview?.findInPage(text, options),
			stopFindInPage: (action) => webview?.stopFindInPage(action),
			onFoundInPage: (listener) => {
				if (!webview) return () => {};
				const handler = (event: Electron.FoundInPageEvent) =>
					listener(event.result);
				webview.addEventListener("found-in-page", handler);
				return () => webview.removeEventListener("found-in-page", handler);
			},
		}),
		[webview],
	);

	return (
		<div className="relative h-full w-full bg-background">
			<div ref={containerRef} className="h-full w-full" />
			{isFindOpen && (
				<FindBar
					// A new landing seeds a new search; FindBar only reads its
					// initial query on mount.
					key={landing.highlight}
					target={findTarget}
					initialQuery={landing.highlight}
					onClose={() => setIsFindOpen(false)}
				/>
			)}
		</div>
	);
}
