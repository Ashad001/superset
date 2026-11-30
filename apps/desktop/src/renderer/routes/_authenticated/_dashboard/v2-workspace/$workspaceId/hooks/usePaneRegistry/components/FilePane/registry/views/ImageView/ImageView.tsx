import { useLingui } from "@lingui/react/macro";
import { type CSSProperties, useEffect, useState } from "react";
import { getBaseName } from "renderer/lib/pathBasename";
import { getImageMimeType } from "shared/file-types";
import type { ViewProps } from "../../types";
import { usePanZoom } from "./hooks/usePanZoom";

// Fixed mid-greys, not theme colours: transparent artwork can be any colour,
// and an SVG using currentColor renders black inside an <img> whatever the
// app theme is. Only a neutral field shows both black and white artwork.
const CHECKERBOARD =
	"conic-gradient(#8f8f8f 25%, #b8b8b8 0 50%, #8f8f8f 0 75%, #b8b8b8 0)";

export function ImageView({ document, filePath, embedded }: ViewProps) {
	const { t } = useLingui();
	const [objectUrl, setObjectUrl] = useState<string | null>(null);
	const {
		containerRef,
		transform,
		isDragging,
		isTransformed,
		reset,
		handlers,
	} = usePanZoom();

	useEffect(() => {
		reset();
		if (document.content.kind !== "bytes") {
			setObjectUrl(null);
			return;
		}
		const mimeType = getImageMimeType(filePath) ?? "image/png";
		const url = URL.createObjectURL(
			new Blob([document.content.value as BlobPart], { type: mimeType }),
		);
		setObjectUrl(url);
		return () => URL.revokeObjectURL(url);
	}, [document.content, filePath, reset]);

	if (embedded) {
		return (
			<div className="flex h-full items-center justify-center bg-background p-4">
				{objectUrl && <CheckerboardImage src={objectUrl} filePath={filePath} />}
			</div>
		);
	}

	return (
		<div
			ref={containerRef}
			role="application"
			aria-label={t({
				message: `Image preview of ${getBaseName(filePath)}. Zoom with plus and minus, pan with arrow keys, press 0 to reset.`,
			})}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: focus is required for the keyboard pan/zoom handlers
			tabIndex={0}
			className={`relative flex h-full touch-none items-center justify-center overflow-hidden bg-background p-4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
				isDragging ? "cursor-grabbing" : "cursor-grab"
			}`}
			{...handlers}
		>
			{objectUrl && (
				<CheckerboardImage
					src={objectUrl}
					filePath={filePath}
					style={{
						transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
					}}
				/>
			)}
			{isTransformed && (
				<button
					type="button"
					className="absolute right-2 bottom-2 rounded-md border border-border bg-background/80 px-2 py-0.5 font-mono text-muted-foreground text-xs backdrop-blur hover:text-foreground"
					onPointerDown={(event) => event.stopPropagation()}
					onClick={reset}
					title={t({
						message: "Reset zoom",
					})}
				>
					{Math.round(transform.scale * 100)}%
				</button>
			)}
		</div>
	);
}

function CheckerboardImage({
	src,
	filePath,
	style,
}: {
	src: string;
	filePath: string;
	style?: CSSProperties;
}) {
	return (
		<div
			className="inline-block max-h-full max-w-full"
			style={{
				...style,
				backgroundImage: CHECKERBOARD,
				backgroundSize: "16px 16px",
			}}
		>
			<img
				src={src}
				alt={getBaseName(filePath)}
				className="block max-h-full max-w-full select-none object-contain"
				draggable={false}
			/>
		</div>
	);
}
