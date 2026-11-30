import { describe, expect, test } from "bun:test";
import { splitPreview } from "./splitPreview";

describe("splitPreview", () => {
	test("splits around the match and drops the indentation", () => {
		expect(
			splitPreview("\t\tconst searchContent = 1;", "searchcontent"),
		).toEqual({
			before: "const ",
			match: "searchContent",
			after: " = 1;",
		});
	});

	test("returns the whole line when the query is absent", () => {
		expect(splitPreview("  const a = 1;", "zzz")).toEqual({
			before: "const a = 1;",
			match: "",
			after: "",
		});
	});

	test("treats a blank query as no match", () => {
		expect(splitPreview("  const a = 1;", "   ")).toEqual({
			before: "const a = 1;",
			match: "",
			after: "",
		});
	});
});
