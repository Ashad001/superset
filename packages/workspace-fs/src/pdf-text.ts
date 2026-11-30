import fs from "node:fs/promises";

export interface PdfPageText {
	page: number;
	text: string;
}

/**
 * Extraction costs roughly 270ms for a 14-page PDF, and the search palette
 * fires once per typing pause — uncached, every pause would re-parse every PDF
 * in the workspace.
 */
const CACHE_MAX_CHARS = 8_000_000;

interface CacheEntry {
	/** mtime and size of the file the pages were read from. */
	stamp: string;
	pages: PdfPageText[];
	chars: number;
}

// Insertion order is the LRU order: a hit is deleted and re-set to the end.
const cache = new Map<string, CacheEntry>();
let cachedChars = 0;

function evictToBudget(): void {
	for (const [path, entry] of cache) {
		if (cachedChars <= CACHE_MAX_CHARS) return;
		cache.delete(path);
		cachedChars -= entry.chars;
	}
}

function remember(absolutePath: string, stamp: string, pages: PdfPageText[]) {
	const previous = cache.get(absolutePath);
	if (previous) cachedChars -= previous.chars;
	const chars = pages.reduce((total, page) => total + page.text.length, 0);
	cache.set(absolutePath, { stamp, pages, chars });
	cachedChars += chars;
	evictToBudget();
}

/**
 * Page-by-page text of a PDF, cached until the file changes on disk.
 *
 * Throws for an unreadable or encrypted PDF; callers searching a whole tree
 * are expected to skip those rather than fail the search.
 */
export async function extractPdfPages(
	absolutePath: string,
): Promise<PdfPageText[]> {
	const stats = await fs.stat(absolutePath);
	const stamp = `${stats.mtimeMs}\0${stats.size}`;

	const cached = cache.get(absolutePath);
	if (cached?.stamp === stamp) {
		cache.delete(absolutePath);
		cache.set(absolutePath, cached);
		return cached.pages;
	}

	// Loaded on demand: unpdf carries a full pdf.js build, and most sessions
	// never search a PDF.
	const { extractText, getDocumentProxy } = await import("unpdf");
	const document = await getDocumentProxy(
		new Uint8Array(await fs.readFile(absolutePath)),
	);
	const { text } = await extractText(document, { mergePages: false });
	const pages = text.map((pageText, index) => ({
		page: index + 1,
		text: pageText,
	}));

	remember(absolutePath, stamp, pages);
	return pages;
}

/** Test seam — the cache is process-wide and would otherwise leak between tests. */
export function clearPdfTextCache(): void {
	cache.clear();
	cachedChars = 0;
}
