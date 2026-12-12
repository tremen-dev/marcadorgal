import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// SPEC-115 CA-4 (ADR-045 §4, D-9): the moment of the day is look, never
// data. Neither the model, the engine, the sources nor the ingest import its
// rule (src/design/moment.ts) or its inline script.

const root = path.resolve(__dirname, "../..");
const GUARDED = ["src/decide", "src/model", "src/sources", "src/ingest"];
const MOMENT_MODULES = ["src/design/moment", "src/design/moment-script"];

const stripExtension = (p: string): string => p.replace(/\.(ts|tsx|js)$/, "");

function resolvesToMoment(file: string, specifier: string): boolean {
  let target: string;
  if (specifier.startsWith("@/")) target = `src/${specifier.slice(2)}`;
  else if (specifier.startsWith("."))
    target = path.posix.join(path.posix.dirname(file), specifier);
  else return false;
  return MOMENT_MODULES.includes(stripExtension(target));
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(name) ? [full] : [];
  });
}

describe("SPEC-115 CA-4 nothing of the data side imports the moment", () => {
  it("the check recognises the moment's specifiers", () => {
    expect(resolvesToMoment("src/model/x.ts", "@/design/moment")).toBe(true);
    expect(resolvesToMoment("src/model/x.ts", "../design/moment.ts")).toBe(
      true,
    );
    expect(
      resolvesToMoment("src/ingest/a/b.ts", "../../design/moment-script"),
    ).toBe(true);
    expect(resolvesToMoment("src/model/x.ts", "@/design/tokens")).toBe(false);
    expect(resolvesToMoment("src/model/x.ts", "zod")).toBe(false);
  });

  it.each(GUARDED)(
    "%s imports neither moment.ts nor moment-script.ts",
    (dir) => {
      const files = walk(path.join(root, dir));
      expect(files.length).toBeGreaterThan(0);
      const offenders = files.flatMap((abs) => {
        const file = path.relative(root, abs).split(path.sep).join("/");
        return ts
          .preProcessFile(readFileSync(abs, "utf8"), true, true)
          .importedFiles.filter(({ fileName }) =>
            resolvesToMoment(file, fileName),
          )
          .map(({ fileName }) => `${file} → ${fileName}`);
      });
      expect(offenders).toEqual([]);
    },
  );
});
