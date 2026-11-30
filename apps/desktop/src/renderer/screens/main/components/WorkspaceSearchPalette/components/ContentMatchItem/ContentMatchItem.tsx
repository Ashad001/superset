import { CommandPrimitive } from "@superset/ui/command";
import { FileIcon } from "renderer/lib/fileIcons";
import { splitPreview } from "../../utils/splitPreview";

interface ContentMatchItemProps {
	value: string;
	fileName: string;
	relativePath: string;
	line: number;
	/** Present for a PDF match, where a page locates it and a line does not. */
	page?: number;
	preview: string;
	query: string;
	onSelect: () => void;
}

export function ContentMatchItem({
	value,
	fileName,
	relativePath,
	line,
	page,
	preview,
	query,
	onSelect,
}: ContentMatchItemProps) {
	const { before, match, after } = splitPreview(preview, query);

	return (
		<CommandPrimitive.Item
			value={value}
			onSelect={onSelect}
			className="group data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg:not([class*='text-'])]:text-muted-foreground relative flex cursor-default flex-col gap-0.5 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
		>
			<div className="flex w-full items-center gap-2">
				<FileIcon fileName={fileName} className="size-3.5 shrink-0" />
				<span className="max-w-[252px] truncate font-medium">{fileName}</span>
				<span className="truncate text-muted-foreground text-xs">
					{relativePath}
					{page === undefined ? `:${line}` : ` · p.${page}`}
				</span>
				<kbd className="ml-auto hidden shrink-0 text-xs text-muted-foreground group-data-[selected=true]:block">
					↵
				</kbd>
			</div>
			<code className="w-full truncate pl-[22px] font-mono text-muted-foreground text-xs">
				{before}
				<mark className="bg-transparent font-semibold text-foreground">
					{match}
				</mark>
				{after}
			</code>
		</CommandPrimitive.Item>
	);
}
