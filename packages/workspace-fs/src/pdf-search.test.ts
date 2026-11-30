import { afterEach, describe, expect, it } from "bun:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { clearPdfTextCache, extractPdfPages } from "./pdf-text";
import { invalidateAllSearchIndexes, searchContent } from "./search";

const tempRoots: string[] = [];

afterEach(async () => {
	invalidateAllSearchIndexes();
	clearPdfTextCache();
	await Promise.all(
		tempRoots.splice(0, tempRoots.length).map(async (rootPath) => {
			await fs.rm(rootPath, { recursive: true, force: true });
		}),
	);
});

async function createTempRoot(): Promise<string> {
	const rootPath = await fs.mkdtemp(
		path.join(os.tmpdir(), "workspace-fs-pdf-"),
	);
	tempRoots.push(rootPath);
	return rootPath;
}

/** Minimal one-page PDF rendering `line` as uncompressed Helvetica text. */
function buildPdf(line: string): Buffer {
	const content = Buffer.from(`BT /F1 24 Tf 72 700 Td (${line}) Tj ET`);
	const objects = [
		Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
		Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
		Buffer.from(
			"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
		),
		Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),
		Buffer.concat([
			Buffer.from(`<< /Length ${content.length} >>\nstream\n`),
			content,
			Buffer.from("\nendstream"),
		]),
	];

	const header = Buffer.from("%PDF-1.4\n");
	const chunks: Buffer[] = [header];
	const offsets: number[] = [];
	let position = header.length;

	objects.forEach((object, index) => {
		offsets.push(position);
		const chunk = Buffer.concat([
			Buffer.from(`${index + 1} 0 obj\n`),
			object,
			Buffer.from("\nendobj\n"),
		]);
		chunks.push(chunk);
		position += chunk.length;
	});

	const xref = position;
	const table = [`xref\n0 ${objects.length + 1}\n`, "0000000000 65535 f \n"];
	for (const offset of offsets) {
		table.push(`${String(offset).padStart(10, "0")} 00000 n \n`);
	}
	chunks.push(Buffer.from(table.join("")));
	chunks.push(
		Buffer.from(
			`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
		),
	);

	return Buffer.concat(chunks);
}

describe("searchContent over PDFs", () => {
	it("finds text inside a PDF and reports its page", async () => {
		const rootPath = await createTempRoot();
		await fs.writeFile(
			path.join(rootPath, "notes.pdf"),
			buildPdf("Zebra marmalade 12345"),
		);

		const matches = await searchContent({ rootPath, query: "marmalade" });

		expect(matches).toHaveLength(1);
		expect(matches[0]?.relativePath).toBe("notes.pdf");
		expect(matches[0]?.page).toBe(1);
		expect(matches[0]?.preview).toContain("marmalade");
	});

	it("leaves page unset for a plain text match", async () => {
		const rootPath = await createTempRoot();
		await fs.writeFile(path.join(rootPath, "notes.txt"), "Zebra marmalade\n");

		const matches = await searchContent({ rootPath, query: "marmalade" });

		expect(matches).toHaveLength(1);
		expect(matches[0]?.page).toBeUndefined();
	});

	it("re-extracts after the file changes on disk", async () => {
		const rootPath = await createTempRoot();
		const pdfPath = path.join(rootPath, "notes.pdf");
		await fs.writeFile(pdfPath, buildPdf("first revision"));

		expect((await extractPdfPages(pdfPath))[0]?.text).toContain("first");

		// A same-second rewrite must still invalidate, so the stamp carries
		// size alongside mtime.
		await fs.writeFile(pdfPath, buildPdf("second revision text"));

		expect((await extractPdfPages(pdfPath))[0]?.text).toContain("second");
	});
});
